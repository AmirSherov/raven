"""Homework analytics: who must do what, recorded attempts, per-assignment reports and the class gradebook."""
from datetime import datetime, timezone
from statistics import median

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import utcnow
from ..models import Assignment, AssignmentProgress, Group, GroupMember, HomeworkAttempt, Question, TestSession, User
from ..schemas.base import ms
from .grading import is_correct


# ---------- who must do it ----------
def assigned_to(a: Assignment, uid: int) -> bool:
    return not a.assignee_ids or uid in a.assignee_ids


def assignees(a: Assignment, member_ids: list[int]) -> list[int]:
    return [u for u in member_ids if assigned_to(a, u)]


def member_ids(db: Session, gid: int) -> list[int]:
    return [u for (u,) in db.execute(select(GroupMember.user_id).where(GroupMember.group_id == gid))]


def attempts_allowed(a: Assignment, p: AssignmentProgress | None) -> int | None:
    if not a.max_attempts:
        return None
    return a.max_attempts + int((p.extra_attempts if p else 0) or 0)


def reveal_answers(a: Assignment, now: datetime | None = None) -> bool:
    """May students see correct answers / explanations of this practice set yet?"""
    mode = a.show_answers or "submit"
    if mode == "never":
        return False
    if mode == "due":
        return bool(a.due_at) and (now or datetime.now(timezone.utc)) >= a.due_at
    return True


def status_of(a: Assignment, p: AssignmentProgress | None, now: datetime | None = None) -> str:
    """todo | overdue | done | late | reviewed (done and the teacher answered)."""
    now = now or datetime.now(timezone.utc)
    if not p or not p.done_at:
        return "overdue" if a.due_at and a.due_at < now else "todo"
    if p.feedback or p.grade:
        return "reviewed"
    return "late" if a.due_at and p.done_at > a.due_at else "done"


def pct(correct, count) -> int | None:
    return round(100 * (correct or 0) / count) if count else None


# ---------- recording a finished practice set ----------
def record_attempt(db: Session, user: User, s: TestSession) -> None:
    """A finished practice set that came from homework: store every answer, mark the homework done, keep the best score."""
    aid = s.config.get("assignmentId") if isinstance(s.config, dict) else None
    if not isinstance(aid, int) or not s.score:
        return
    a = db.get(Assignment, aid)
    if not a or not a.practice:
        return
    g = db.get(Group, a.group_id)
    member = db.scalar(select(GroupMember.user_id).where(GroupMember.group_id == a.group_id, GroupMember.user_id == user.id))
    if not g or g.is_archived or member is None or not assigned_to(a, user.id):
        return
    if db.scalar(select(HomeworkAttempt.id).where(HomeworkAttempt.session_id == s.id)):
        return  # already recorded (finish is idempotent)
    p = db.get(AssignmentProgress, (a.id, user.id))
    if not p:
        p = AssignmentProgress(assignment_id=a.id, user_id=user.id, comment="")
        db.add(p)
        db.flush()
    n_before = len(db.scalars(select(HomeworkAttempt.id).where(HomeworkAttempt.assignment_id == a.id, HomeworkAttempt.user_id == user.id)).all())
    limit = attempts_allowed(a, p)
    if limit is not None and n_before >= limit:
        return  # out of tries: the run stays in the student's own history but does not count
    qs = {q.id: q for q in db.scalars(select(Question).where(Question.id.in_([i.question_id for i in s.items])))}
    answers = []
    for i in s.items:
        q = qs.get(i.question_id)
        if not q:
            continue
        answers.append({"q": q.id, "a": i.answer, "ok": is_correct(q, i.answer), "t": i.time_spent, "f": bool(i.flagged)})
    now = s.finished_at or utcnow()
    late = bool(a.due_at and now > a.due_at)
    att = HomeworkAttempt(
        assignment_id=a.id, user_id=user.id, session_id=s.id, started_at=s.started_at, finished_at=now, elapsed=s.elapsed or 0,
        correct=sum(1 for x in answers if x["ok"]), count=len(answers),
        score={k: s.score.get(k) for k in ("rw", "math", "total")}, answers=answers, late=late,
    )
    db.add(att)
    db.flush()
    prev = p.score or {}
    sc = {k: s.score.get(k) for k in ("correct", "count", "total", "rw", "math")}
    sc.update(sessionId=s.id, attemptId=att.id, elapsed=att.elapsed, attempts=n_before + 1, late=late)
    # Keep the best attempt so a retry never lowers the result the teacher sees.
    if n_before and prev and (prev.get("correct") or 0) > (sc.get("correct") or 0):
        sc = {**prev, "attempts": n_before + 1}
    p.score = sc
    if not p.done_at:
        p.done_at = now


# ---------- serialising attempts ----------
def attempt_out(att: HomeworkAttempt, reveal: bool = True) -> dict:
    answers = att.answers or []
    if not reveal:
        answers = [{"q": x["q"], "a": x.get("a"), "t": x.get("t"), "f": x.get("f", False)} for x in answers]
    return {
        "id": att.id, "sessionId": att.session_id, "startedAt": ms(att.started_at), "finishedAt": ms(att.finished_at), "elapsed": att.elapsed,
        "correct": att.correct if reveal else None, "count": att.count, "pct": pct(att.correct, att.count) if reveal else None,
        "score": att.score if reveal else None, "late": att.late, "answers": answers,
    }


def attempts_of(db: Session, aid: int, uid: int) -> list[HomeworkAttempt]:
    return list(db.scalars(select(HomeworkAttempt).where(HomeworkAttempt.assignment_id == aid, HomeworkAttempt.user_id == uid).order_by(HomeworkAttempt.finished_at)))


def _pick(atts: list[HomeworkAttempt], basis: str) -> HomeworkAttempt | None:
    if not atts:
        return None
    if basis == "first":
        return atts[0]
    if basis == "last":
        return atts[-1]
    return max(atts, key=lambda x: (x.correct, -x.id))  # best; earliest wins a tie


# ---------- one assignment, in full detail ----------
def assignment_report(db: Session, g: Group, a: Assignment, basis: str = "best") -> dict:
    now = datetime.now(timezone.utc)
    rows = db.execute(
        select(User).join(GroupMember, GroupMember.user_id == User.id).where(GroupMember.group_id == g.id)
    ).scalars().unique().all()
    people = sorted([u for u in rows if assigned_to(a, u.id)], key=lambda u: u.name.lower())
    uids = [u.id for u in people]
    progress = {p.user_id: p for p in db.scalars(select(AssignmentProgress).where(AssignmentProgress.assignment_id == a.id, AssignmentProgress.user_id.in_(uids or [-1])))}
    all_atts: dict[int, list[HomeworkAttempt]] = {}
    for att in db.scalars(select(HomeworkAttempt).where(HomeworkAttempt.assignment_id == a.id, HomeworkAttempt.user_id.in_(uids or [-1])).order_by(HomeworkAttempt.finished_at)):
        all_atts.setdefault(att.user_id, []).append(att)

    qids = (a.practice or {}).get("qids") or []
    qmeta = {q.id: q for q in db.scalars(select(Question).where(Question.id.in_(qids)))} if qids else {}
    per_q = {
        qid: {"qid": qid, "position": i + 1, "n": 0, "correct": 0, "omitted": 0, "times": [], "choices": {}, "wrong": [], "right": []}
        for i, qid in enumerate(qids)
    }
    skills: dict[str, dict] = {}
    students, pcts, times = [], [], []
    for u in people:
        p = progress.get(u.id)
        atts = all_atts.get(u.id, [])
        chosen = _pick(atts, basis)
        st = status_of(a, p, now)
        row = {
            "id": u.id, "name": u.name, "email": u.email, "avatarUrl": f"/media/avatars/{u.avatar}" if u.avatar else None,
            "status": st, "done": bool(p and p.done_at), "doneAt": ms(p.done_at) if p else None,
            "late": bool(p and p.done_at and a.due_at and p.done_at > a.due_at),
            "comment": p.comment if p else "", "feedback": p.feedback if p else "", "grade": p.grade if p else None,
            "attempts": len(atts), "attemptsAllowed": attempts_allowed(a, p),
            "correct": None, "count": None, "pct": None, "elapsed": None, "wrong": [], "omitted": 0, "attemptId": None,
        }
        if chosen:
            row.update(correct=chosen.correct, count=chosen.count, pct=pct(chosen.correct, chosen.count), elapsed=chosen.elapsed, attemptId=chosen.id)
            pcts.append(row["pct"])
            times.append(chosen.elapsed)
            for x in chosen.answers or []:
                qid = x["q"]
                blank = x.get("a") in (None, "")
                if not x.get("ok"):
                    row["wrong"].append(qid)
                    if blank:
                        row["omitted"] += 1
                pq = per_q.get(qid)
                if pq is not None:
                    pq["n"] += 1
                    if x.get("ok"):
                        pq["correct"] += 1
                        pq["right"].append(u.id)
                    else:
                        pq["wrong"].append({"id": u.id, "answer": x.get("a")})
                    if blank:
                        pq["omitted"] += 1
                    else:
                        key = str(x.get("a"))
                        pq["choices"][key] = pq["choices"].get(key, 0) + 1
                    if x.get("t"):
                        pq["times"].append(int(x["t"]))
                q = qmeta.get(qid)
                if q:
                    sk = skills.setdefault(q.skill_id, {"skill": q.skill_id, "n": 0, "correct": 0, "students": set()})
                    sk["n"] += 1
                    sk["correct"] += 1 if x.get("ok") else 0
                    sk["students"].add(u.id)
        students.append(row)

    questions = []
    for qid in qids:
        pq = per_q[qid]
        t = pq.pop("times")
        q = qmeta.get(qid)
        common_wrong = None
        if q is not None:
            pq["correctChoices"] = ([k for k in pq["choices"] if is_correct(q, k)]
                                    if q.type == "spr" else [str(q.answer)])
            wrong_counts = {k: v for k, v in pq["choices"].items() if k not in pq["correctChoices"]}
            if wrong_counts:
                k = max(wrong_counts, key=wrong_counts.get)
                common_wrong = {"answer": k, "count": wrong_counts[k]}
        questions.append({
            **pq, "pct": pct(pq["correct"], pq["n"]), "avgTime": round(sum(t) / len(t)) if t else None, "commonWrong": common_wrong,
            "skill": q.skill_id if q else None, "difficulty": q.difficulty if q else None,
        })

    dist = [0] * 5  # 0-39, 40-59, 60-74, 75-89, 90-100
    for v in pcts:
        dist[0 if v < 40 else 1 if v < 60 else 2 if v < 75 else 3 if v < 90 else 4] += 1
    done = [s for s in students if s["done"]]
    return {
        "basis": basis,
        "revealAnswers": reveal_answers(a, now),
        "summary": {
            "assigned": len(students), "done": len(done), "notDone": len(students) - len(done),
            "late": sum(1 for s in students if s["late"]), "overdue": sum(1 for s in students if s["status"] == "overdue"),
            "toReview": sum(1 for s in done if not s["feedback"] and not s["grade"]),
            "avgPct": round(sum(pcts) / len(pcts)) if pcts else None, "medianPct": round(median(pcts)) if pcts else None,
            "maxPct": max(pcts) if pcts else None, "minPct": min(pcts) if pcts else None,
            "avgTime": round(sum(times) / len(times)) if times else None, "submitted": len(pcts),
        },
        "distribution": dist,
        "students": students,
        "questions": questions,
        "skills": sorted(
            [{"skill": k, "n": v["n"], "correct": v["correct"], "pct": pct(v["correct"], v["n"]), "students": len(v["students"])} for k, v in skills.items()],
            key=lambda x: (x["pct"] if x["pct"] is not None else 101),
        ),
    }


# ---------- the whole class at a glance ----------
def gradebook(db: Session, g: Group) -> dict:
    now = datetime.now(timezone.utc)
    people = db.execute(
        select(User).join(GroupMember, GroupMember.user_id == User.id).where(GroupMember.group_id == g.id)
    ).scalars().unique().all()
    people = sorted(people, key=lambda u: u.name.lower())
    uids = [u.id for u in people]
    assignments = list(db.scalars(select(Assignment).where(Assignment.group_id == g.id).order_by(Assignment.due_at.is_(None), Assignment.due_at, Assignment.created_at)))
    progress = {(p.assignment_id, p.user_id): p for p in db.scalars(
        select(AssignmentProgress).where(AssignmentProgress.assignment_id.in_([a.id for a in assignments] or [-1]), AssignmentProgress.user_id.in_(uids or [-1])))}
    cols = []
    col_pcts: dict[int, list[int]] = {}
    rows = []
    for u in people:
        cells, pcts, done, total = {}, [], 0, 0
        for a in assignments:
            if not assigned_to(a, u.id):
                continue
            total += 1
            p = progress.get((a.id, u.id))
            st = status_of(a, p, now)
            sc = p.score if p else None
            v = pct(sc.get("correct"), sc.get("count")) if sc else None
            if p and p.done_at:
                done += 1
            if v is not None:
                pcts.append(v)
                col_pcts.setdefault(a.id, []).append(v)
            cells[a.id] = {"status": st, "pct": v, "grade": p.grade if p else None, "attempts": (sc or {}).get("attempts") or 0}
        rows.append({
            "id": u.id, "name": u.name, "email": u.email, "avatarUrl": f"/media/avatars/{u.avatar}" if u.avatar else None,
            "cells": cells, "avgPct": round(sum(pcts) / len(pcts)) if pcts else None, "done": done, "total": total,
            "overdue": sum(1 for c in cells.values() if c["status"] == "overdue"),
        })
    for a in assignments:
        n = len(assignees(a, uids))
        done = sum(1 for u in uids if assigned_to(a, u) and (p := progress.get((a.id, u))) and p.done_at)
        v = col_pcts.get(a.id, [])
        cols.append({
            "id": a.id, "title": a.title, "dueAt": ms(a.due_at), "createdAt": ms(a.created_at), "practice": bool(a.practice),
            "assigned": n, "done": done, "avgPct": round(sum(v) / len(v)) if v else None, "targeted": bool(a.assignee_ids),
        })
    return {"assignments": cols, "students": rows}
