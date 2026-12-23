import io

from PIL import Image

from .conftest import auth, register


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_auth_flow(client):
    t = register(client, "Anna@Example.com")
    assert t["user"]["email"] == "anna@example.com" and t["user"]["role"] == "student"
    assert client.post("/api/auth/register", json={"email": "anna@example.com", "name": "A", "password": "password123"}).status_code == 409
    assert client.post("/api/auth/register", json={"email": "x@example.com", "name": "A", "password": "short"}).status_code == 422
    assert client.get("/api/me").status_code == 401
    assert client.get("/api/me", headers=auth(t)).json()["name"] == "Student One"

    assert client.post("/api/auth/login", json={"email": "anna@example.com", "password": "wrong"}).status_code == 401
    t2 = client.post("/api/auth/login", json={"email": "ANNA@example.com", "password": "password123"}).json()

    # refresh rotates the token; the old one stops working
    r = client.post("/api/auth/refresh", json={"refreshToken": t2["refreshToken"]})
    assert r.status_code == 200
    t3 = r.json()
    assert t3["refreshToken"] != t2["refreshToken"]
    assert client.post("/api/auth/refresh", json={"refreshToken": t2["refreshToken"]}).status_code == 401
    assert client.post("/api/auth/logout", json={"refreshToken": t3["refreshToken"]}).status_code == 204
    assert client.post("/api/auth/refresh", json={"refreshToken": t3["refreshToken"]}).status_code == 401


def test_profile_and_password(client):
    t = register(client, "profile@example.com")
    h = auth(t)
    r = client.patch("/api/me", headers=h, json={"name": "  Pro   File ", "goal": 1450, "examDate": "2027-03-14", "lang": "ru", "theme": "dark", "region": "Asia"})
    assert r.status_code == 200, r.text
    p = r.json()
    assert p["name"] == "Pro File" and p["profile"] == {"goal": 1450, "examDate": "2027-03-14", "region": "Asia", "lang": "ru", "theme": "dark", "dailyGoal": 20, "onboarded": False, "scoreCollapsed": False, "tutorContext": False, "tutorMode": "explain", "tutorProvider": None, "onboardingDraft": None}
    assert client.patch("/api/me", headers=h, json={"goal": 5000}).status_code == 422
    assert client.patch("/api/me", headers=h, json={"theme": None}).json()["profile"]["theme"] is None

    assert client.post("/api/auth/change-password", headers=h, json={"currentPassword": "nope", "newPassword": "newpassword1"}).status_code == 400
    new = client.post("/api/auth/change-password", headers=h, json={"currentPassword": "password123", "newPassword": "newpassword1"})
    assert new.status_code == 200
    assert client.post("/api/auth/refresh", json={"refreshToken": t["refreshToken"]}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "profile@example.com", "password": "newpassword1"}).status_code == 200


def test_avatar(client):
    t = register(client, "avatar@example.com")
    h = auth(t)
    buf = io.BytesIO()
    Image.new("RGB", (600, 300), (200, 30, 30)).save(buf, "PNG")
    r = client.post("/api/me/avatar", headers=h, files={"file": ("a.png", buf.getvalue(), "image/png")})
    assert r.status_code == 200, r.text
    url = r.json()["avatarUrl"]
    img = client.get(url)
    assert img.status_code == 200 and Image.open(io.BytesIO(img.content)).size == (320, 320)
    assert client.post("/api/me/avatar", headers=h, files={"file": ("a.png", b"not an image", "image/png")}).status_code == 400
    assert client.delete("/api/me/avatar", headers=h).json()["avatarUrl"] is None
    assert client.get(url).status_code == 404


def test_bank_and_progress(client):
    t = register(client, "bank@example.com")
    h = auth(t)
    assert client.get("/api/questions").status_code == 401
    r = client.get("/api/questions", headers=h)
    qs = r.json()["questions"]
    assert len(qs) == 3120
    etag = r.headers["etag"]
    assert client.get("/api/questions", headers={**h, "If-None-Match": etag}).status_code == 304

    mcq = next(q for q in qs if q["type"] == "mcq")
    spr = next(q for q in qs if q["type"] == "spr")
    assert isinstance(mcq["answer"], int)
    wrong = (mcq["answer"] + 1) % 4
    assert client.post("/api/progress/answer", headers=h, json={"questionId": mcq["id"], "response": wrong}).json() == {"correct": False}
    st = client.get("/api/me/state", headers=h).json()
    assert st["mistakes"][mcq["id"]]["response"] == str(wrong)
    assert st["attempts"][mcq["id"]]["count"] == 1 and len(st["activity"]) == 1
    assert client.post("/api/progress/answer", headers=h, json={"questionId": mcq["id"], "response": mcq["answer"]}).json() == {"correct": True}
    st = client.get("/api/me/state", headers=h).json()
    assert mcq["id"] not in st["mistakes"] and st["attempts"][mcq["id"]] == {**st["attempts"][mcq["id"]], "count": 2, "correctCount": 1, "last": True}
    assert client.post("/api/progress/answer", headers=h, json={"questionId": spr["id"], "response": spr["answer"]}).json()["correct"] is True
    assert client.post("/api/progress/answer", headers=h, json={"questionId": "nope", "response": 1}).status_code == 404


def test_session_lifecycle(client):
    t = register(client, "sess@example.com")
    h = auth(t)
    qs = client.get("/api/questions", headers=h).json()["questions"]
    pick = [q for q in qs if q["section"] == "math"][:5] + [q for q in qs if q["section"] == "rw"][:5]
    qids = [q["id"] for q in pick]
    s = client.post("/api/sessions", headers=h, json={"config": {"title": "Test", "minutes": None}, "qids": qids}).json()
    sid = s["id"]
    assert s["qids"] == qids and s["status"] == "in_progress"

    for q in pick[:6]:  # answer first six correctly
        r = client.put(f"/api/sessions/{sid}/questions/{q['id']}", headers=h, json={"answer": q["answer"]})
        assert r.status_code == 200
    client.put(f"/api/sessions/{sid}/questions/{qids[6]}", headers=h, json={"flagged": True, "eliminated": [0, 2]})
    client.put(f"/api/sessions/{sid}/questions/{qids[7]}", headers=h, json={"answer": 99})  # invalid → ignored
    assert client.patch(f"/api/sessions/{sid}", headers=h, json={"current": 3, "elapsed": 120}).status_code == 200

    got = client.get(f"/api/sessions/{sid}", headers=h).json()
    assert len(got["answers"]) == 6 and got["flagged"] == [qids[6]] and got["eliminated"] == {qids[6]: [0, 2]}
    assert got["current"] == 3 and got["elapsed"] == 120

    done = client.post(f"/api/sessions/{sid}/finish", headers=h, json={"elapsed": 130}).json()
    assert done["status"] == "done" and done["score"]["correct"] == 6 and done["score"]["count"] == 10
    assert 400 <= done["score"]["total"] <= 1600 and done["finishedAt"]
    assert client.put(f"/api/sessions/{sid}/questions/{qids[0]}", headers=h, json={"answer": 1}).status_code == 409
    assert client.post(f"/api/sessions/{sid}/finish", headers=h).json()["score"] == done["score"]  # idempotent

    st = client.get("/api/me/state", headers=h).json()
    assert len(st["attempts"]) == 10 and len(st["mistakes"]) == 4  # unanswered count as mistakes
    other = register(client, "other@example.com")
    assert client.get(f"/api/sessions/{sid}", headers=auth(other)).status_code == 404

    # mistake review ("retry") sessions update the ledger but get no score
    mist = list(st["mistakes"])
    rs = client.post("/api/sessions", headers=h, json={"config": {"mode": "retry", "title": "Retry", "prev": {}}, "qids": mist}).json()
    by_id = {q["id"]: q for q in qs}
    for qid in mist:
        client.put(f"/api/sessions/{rs['id']}/questions/{qid}", headers=h, json={"answer": by_id[qid]["answer"]})
    fin = client.post(f"/api/sessions/{rs['id']}/finish", headers=h, json={"stage": "checked"}).json()
    assert fin["score"] is None and fin["stage"] == "checked"
    assert client.get("/api/me/state", headers=h).json()["mistakes"] == {}

    assert client.delete(f"/api/sessions/{sid}", headers=h).status_code == 204
    assert client.get(f"/api/sessions/{sid}", headers=h).status_code == 404


def test_reset_and_delete_account(client):
    t = register(client, "gone@example.com")
    h = auth(t)
    client.post("/api/progress/answer", headers=h, json={"questionId": "central-001", "response": 0})
    assert client.delete("/api/me/progress", headers=h).status_code == 204
    st = client.get("/api/me/state", headers=h).json()
    assert st["attempts"] == {} and st["activity"] == []
    assert client.post("/api/me/delete", headers=h, json={"password": "bad"}).status_code == 400
    assert client.post("/api/me/delete", headers=h, json={"password": "password123"}).status_code == 204
    assert client.get("/api/me", headers=h).status_code == 401


def test_legacy_import(client):
    t = register(client, "legacy@example.com")
    h = auth(t)
    body = {
        "profile": {"goal": 1400, "lang": "ru"},
        "attempts": {"central-001": {"count": 2, "correctCount": 1, "last": False, "lastAt": 1700000000000}, "bogus": {}},
        "mistakes": {"central-001": {"response": 1, "at": 1700000000000}},
        "activity": ["2025-01-01", "2025-01-02", "garbage"],
        "sessions": [{"config": {"title": "Old"}, "qids": ["central-001", "central-002"], "answers": {"central-001": 1}, "flagged": ["central-002"], "status": "done", "score": {"total": 1100}, "startedAt": 1700000000000, "finishedAt": 1700000100000}],
    }
    r = client.post("/api/me/import", headers=h, json=body)
    assert r.status_code == 200 and r.json() == {"attempts": 1, "sessions": 1}
    st = client.get("/api/me/state", headers=h).json()
    assert st["user"]["profile"]["goal"] == 1400 and st["activity"] == ["2025-01-01", "2025-01-02"]
    assert st["sessions"][0]["score"]["count"] == 2 and st["sessions"][0]["score"]["total"] != 1100  # rescored here
    assert st["sessions"][0]["flagged"] == ["central-002"]
    assert client.post("/api/me/import", headers=h, json=body).status_code == 409


def test_tutor_without_provider(client):
    t = register(client, "tutor@example.com")
    h = auth(t)
    assert client.get("/api/tutor/providers", headers=h).json() == {"providers": []}
    cid = client.post("/api/tutor/chats", headers=h, json={}).json()["id"]
    r = client.post(f"/api/tutor/chats/{cid}/messages", headers=h, json={"text": "help"})
    assert r.status_code == 503 and r.json()["detail"] == "NO_PROVIDER"
    assert client.delete("/api/tutor/history", headers=h).status_code == 204

def test_admin(client, admin):
    ah = auth(admin)
    student = register(client, "victim@example.com")
    sh = auth(student)
    assert client.get("/api/admin/stats", headers=sh).status_code == 403
    assert client.get("/api/admin/stats").status_code == 401

    st = client.get("/api/admin/stats", headers=ah).json()
    assert st["users"]["total"] >= 2 and st["questions"]["active"] == 4140 and len(st["signups"]) == 14

    users = client.get("/api/admin/users?q=victim", headers=ah).json()
    assert users["total"] == 1
    uid = users["items"][0]["id"]
    assert client.get(f"/api/admin/users/{uid}", headers=ah).json()["progress"]["answers"] == 0

    assert client.patch(f"/api/admin/users/{uid}", headers=ah, json={"isActive": False}).json()["isActive"] is False
    assert client.get("/api/me", headers=sh).status_code == 401
    assert client.post("/api/auth/login", json={"email": "victim@example.com", "password": "password123"}).status_code == 403
    client.patch(f"/api/admin/users/{uid}", headers=ah, json={"isActive": True})
    assert client.post(f"/api/admin/users/{uid}/reset-password", headers=ah, json={"newPassword": "brandnew123"}).status_code == 204
    assert client.get("/api/me", headers=sh).status_code == 401
    login = client.post("/api/auth/login", json={"email": "victim@example.com", "password": "brandnew123"})
    assert login.status_code == 200
    sh = auth(login.json())

    # the last admin cannot be demoted, disabled, or deleted
    me_id = admin["user"]["id"]
    assert client.patch(f"/api/admin/users/{me_id}", headers=ah, json={"role": "student"}).status_code == 400
    assert client.delete(f"/api/admin/users/{me_id}", headers=ah).status_code == 400

    # question management
    new_q = {"skill": "central", "difficulty": "hard", "prompt": "What?", "choices": ["a", "b", "c", "d"], "answer": 2, "explanation": "because"}
    assert client.post("/api/admin/questions", headers=ah, json={**new_q, "choices": ["a"]}).status_code == 422
    created = client.post("/api/admin/questions", headers=ah, json=new_q)
    assert created.status_code == 201, created.text
    q = created.json()
    assert q["section"] == "rw" and q["domain"] == "info" and q["answer"] == "2"
    bank = client.get("/api/questions", headers=sh).json()["questions"]
    assert len(bank) == 3121 and next(x for x in bank if x["id"] == q["id"])["answer"] == 2
    assert client.put(f"/api/admin/questions/{q['id']}", headers=ah, json={**new_q, "isActive": False}).json()["isActive"] is False
    assert len(client.get("/api/questions", headers=sh).json()["questions"]) == 3120
    assert client.get("/api/admin/questions?section=rw&q=what", headers=ah).json()["total"] >= 1
    assert client.delete(f"/api/admin/questions/{q['id']}", headers=ah).status_code == 204
    # answered questions can't be hard-deleted
    client.post("/api/progress/answer", headers=sh, json={"questionId": "central-005", "response": 0})
    assert client.delete("/api/admin/questions/central-005", headers=ah).status_code == 409

    assert client.get("/api/admin/backup", headers=ah).content.startswith(b"SQLite format 3")
    assert client.delete(f"/api/admin/users/{uid}", headers=ah).status_code == 204


def test_spa_fallback(client):
    assert client.get("/api/nope").status_code == 404
    assert client.get("/some/page").status_code in (200, 404)


def test_public_stats_and_waitlist(client, admin):
    s = client.get("/api/public/stats").json()
    assert s == {"questions": 4140, "skills": 26, "domains": 8}

    assert client.post("/api/waitlist", json={"email": "Teacher@School.org", "lang": "ru"}).status_code == 204
    assert client.post("/api/waitlist", json={"email": "teacher@school.org"}).status_code == 204  # idempotent
    assert client.post("/api/waitlist", json={"email": "not-an-email"}).status_code == 422

    student = register(client, "wl-student@example.com")
    assert client.get("/api/admin/waitlist", headers=auth(student)).status_code == 403
    data = client.get("/api/admin/waitlist", headers=auth(admin)).json()
    assert data["total"] == 1 and data["items"][0]["email"] == "teacher@school.org" and data["items"][0]["lang"] == "ru"
    assert client.get("/api/admin/stats", headers=auth(admin)).json()["waitlist"] == 1
    wid = data["items"][0]["id"]
    assert client.delete(f"/api/admin/waitlist/{wid}", headers=auth(admin)).status_code == 204
    assert client.get("/api/admin/waitlist", headers=auth(admin)).json()["total"] == 0


def test_cookie_sessions(client):
    web = {"X-Raven-Session": "cookie", "Sec-Fetch-Site": "same-origin"}
    credentials = {"email": "browser@example.com", "password": "password123"}
    other = register(client, credentials["email"])
    r = client.post("/api/auth/login", headers=web, json=credentials)
    assert r.json()["refreshToken"] is None
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie
    assert client.post("/api/auth/refresh", json={}).status_code == 401
    assert client.post("/api/auth/refresh", headers={**web, "Sec-Fetch-Site": "cross-site"}, json={}).status_code == 403
    rotated = client.post("/api/auth/refresh", headers=web, json={})
    assert rotated.status_code == 200 and rotated.json()["refreshToken"] is None
    assert client.get("/api/me", headers=auth(r.json())).status_code == 200
    assert client.post("/api/auth/logout", headers=web, json={}).status_code == 204
    for token in [r.json(), rotated.json()]:
        assert client.get("/api/me", headers=auth(token)).status_code == 401
    assert client.get("/api/me", headers=auth(other)).status_code == 200
    second = client.post("/api/auth/login", json=credentials).json()
    assert client.post("/api/auth/logout-all", headers=auth(other)).status_code == 204
    assert client.get("/api/me", headers=auth(second)).status_code == 401


def test_study_state_round_trip(client):
    h = auth(register(client, "sync@example.com"))
    draft = {"step": 1, "goal": 1400, "exam": "", "plan": {"days": [2]}}
    prefs = {"tutorMode": "hint", "tutorProvider": "gemini", "onboardingDraft": draft}
    assert client.patch("/api/me", headers=h, json=prefs).status_code == 200
    qid = "central-005"
    session = client.post("/api/sessions", headers=h, json={"config": {}, "qids": [qid]}).json()
    path = "/api/sessions/" + session["id"]
    patch = {"moduleState": {"m": 0, "el": 19, "review": True}, "highlights": {qid: [[0, 9]]}}
    assert client.patch(path, headers=h, json=patch).status_code == 200
    assert client.patch(path, headers=h, json={"highlights": {qid: [[3, 1]]}}).status_code == 422
    state = client.get("/api/me/state", headers=h).json()
    for key, value in patch.items():
        assert state["sessions"][0][key] == value
    profile = state["user"]["profile"]
    assert profile["tutorMode"] == "hint" and profile["onboardingDraft"]["plan"]["days"] == [2]
    assert client.patch("/api/me", headers=h, json={"onboarded": True}).json()["profile"]["onboardingDraft"] is None


def test_server_answer_ledger(client):
    h = auth(register(client, "ledger@example.com"))
    qid = "central-005"
    response = client.post("/api/progress/answer?ledger=true", headers=h, json={"questionId": qid, "response": None})
    assert response.status_code == 200
    result = response.json()
    state = client.get("/api/me/state", headers=h).json()
    assert result["correct"] is False
    assert result["attempt"] == state["attempts"][qid]
    assert result["mistake"] == state["mistakes"][qid]
