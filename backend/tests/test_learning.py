from .conftest import auth, register


def test_practice_selection_and_grading(client):
    h = auth(register(client, "learner@example.com"))
    state = client.get("/api/me/state", headers=h).json()
    assert state["learning"]["recommendation"]["kind"] == "diagnostic"
    assert state["learning"]["formCount"] == 12

    def create(**selection):
        r = client.post("/api/sessions", headers=h, json={"config": {"mode": selection["kind"]},
                                                          "selection": selection, "autoMinutes": True})
        assert r.status_code == 201, r.text
        return r.json()

    diag = create(kind="diagnostic")
    assert len(set(diag["qids"])) == 20
    assert [m["section"] for m in diag["modules"]] == ["rw", "math"]
    assert len(set(create(kind="form", number=1)["qids"])) == 98
    assert len(set(create(kind="smart", filters={"section": "math"})["qids"])) == 10
    session = create(kind="filtered", filters={"skill": "central"}, count=5)
    assert session["config"]["minutes"] == 6
    ids = session["qids"]
    assert len(ids) == 5
    related = create(kind="similar", questionId=ids[0], exclude=ids)["qids"]
    assert len(related) == 3 and set(ids).isdisjoint(related)
    questions = client.post("/api/questions/batch", headers=h, json=ids).json()["questions"]
    path = "/api/sessions/" + session["id"]
    for q in questions:
        assert q["skill"] == "central"
        assert client.put(path + "/questions/" + q["id"], headers=h,
                          json={"answer": q["answer"], "timeSpent": 90}).status_code == 200
    done = client.post(path + "/finish", headers=h).json()
    assert done["grades"] == dict.fromkeys(ids, True)
    assert done["pace"]["groups"]["rw"]["slow"] == 5
    report = client.get("/api/me/state", headers={**h, "X-Timezone": "Asia/Tashkent"}).json()["learning"]
    assert report["total"] == report["today"] == 5
    assert report["xp"]["xp"] == 100 and report["accuracy"] == 100
    assert report["estimate"]["rw"] == 800 and report["estimate"]["math"] is None
    assert report["periods"]["7"]["subjects"]["reading"]["pct"] == 100
    assert report["periods"]["0"]["strong"] == ["central"]
    assert report["periods"]["30"]["pace"]["groups"]["rw"]["average"] == 90


def test_catalog_pagination_and_isolation(client):
    h = auth(register(client, "pages@example.com"))
    other = auth(register(client, "different@example.com"))
    url = "/api/questions/page"
    assert client.post(url, json={}).status_code == 401
    first, second = [client.post(url + f"?page={i}", headers=h, json={"section": "math"}).json() for i in (0, 1)]
    assert len(first["questions"]) == 30
    assert first["nextId"] == second["questions"][0]["id"]
    assert not {q["id"] for q in first["questions"]} & {q["id"] for q in second["questions"]}
    qid = first["questions"][0]["id"]
    search = client.post(url + "?size=25", headers=h, json={"q": qid}).json()
    assert search["questions"][0]["id"] == qid
    assert len(client.post(url + "?size=25", headers=h, json={}).json()["questions"]) == 25
    assert client.post("/api/progress/answer", headers=h, json={"questionId": qid}).status_code == 200
    assert client.post(url, headers=h, json={"status": "incorrect"}).json()["total"] == 1
    assert client.post(url, headers=other, json={"status": "incorrect"}).json()["total"] == 0
    assert client.post("/api/questions/batch", headers=h, json=["central-100"]).json()["questions"] == []
    assert client.post("/api/sessions", headers=h, json={"config": {}, "selection": {"kind": "smart", "count": 500}}).status_code == 422


def test_reminder_claim_and_plan_summary(client):
    h = auth(register(client, "weekly@example.com"))
    data = client.put("/api/plan", headers=h, json={"days": list(range(7)), "reminderTime": "00:00"}).json()
    summary = data["summary"]
    assert summary["focus"] and summary["weeks"][0]["minutes"] > 0
    assert client.post("/api/plan/reminder", headers=h).json()["send"]
    assert not client.post("/api/plan/reminder", headers=h).json()["send"]
