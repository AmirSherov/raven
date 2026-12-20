import io
import uuid

from .conftest import auth, register




def test_group_lifecycle(client, admin):
    teacher = admin
    s_email = f"s-{uuid.uuid4().hex[:6]}@example.com"
    student = register(client, s_email)
    other = register(client, f"o-{uuid.uuid4().hex[:6]}@example.com")

    # students cannot manage groups
    assert client.get("/api/groups", headers=auth(student)).status_code == 403

    g = client.post("/api/groups", headers=auth(teacher), json={
        "name": "SAT Math A", "color": "blue", "timezone": "Asia/Tashkent", "meetingUrl": "https://meet.example.com/x",
        "schedule": [{"day": 0, "start": "18:00", "duration": 90}, {"day": 3, "start": "18:00", "duration": 90}],
    })
    assert g.status_code == 201, g.text
    gid, code = g.json()["id"], g.json()["joinCode"]

    # lessons were generated from the weekly timetable
    d = client.get(f"/api/groups/{gid}", headers=auth(teacher)).json()
    assert len(d["lessons"]) >= 7
    assert client.post(f"/api/groups/{gid}/lessons/generate", headers=auth(teacher), json={"weeks": 4}).json()["created"] == 0  # idempotent

    # bad input
    assert client.post("/api/groups", headers=auth(teacher), json={"name": "x", "timezone": "Mars/Base"}).status_code == 422
    assert client.post("/api/groups", headers=auth(teacher), json={"name": "x", "meetingUrl": "javascript:alert(1)"}).status_code == 422

    # add by email, duplicate, search
    assert client.post(f"/api/groups/{gid}/members", headers=auth(teacher), json={"email": s_email}).status_code == 201
    assert client.post(f"/api/groups/{gid}/members", headers=auth(teacher), json={"email": s_email}).status_code == 409
    # join by code
    assert client.post("/api/classes/join", headers=auth(other), json={"code": "ZZZZZZ"}).status_code == 404
    assert client.post("/api/classes/join", headers=auth(other), json={"code": code.lower()}).status_code == 200
    # create a new student straight into the group
    n = client.post(f"/api/groups/{gid}/members/new", headers=auth(teacher), json={"name": "New Kid", "email": f"k-{uuid.uuid4().hex[:6]}@example.com", "password": "password123"})
    assert n.status_code == 201

    # homework with a link and a file
    a = client.post(f"/api/groups/{gid}/assignments", headers=auth(teacher), json={
        "title": "Lesson 1 homework", "body": "Do problems 1-10", "links": [{"title": "Khan", "url": "https://khanacademy.org"}], "dueAt": "2030-01-01T10:00:00Z",
    })
    assert a.status_code == 201, a.text
    aid = a.json()["id"]
    assert client.post(f"/api/groups/{gid}/assignments", headers=auth(teacher), json={"title": "bad", "links": [{"url": "javascript:x"}]}).status_code == 422
    f = client.post(f"/api/groups/{gid}/assignments/{aid}/files", headers=auth(teacher), files={"file": ("sheet.pdf", io.BytesIO(b"%PDF-1.4 hi"), "application/pdf")})
    assert f.status_code == 201, f.text
    fid = f.json()["id"]
    assert client.post(f"/api/groups/{gid}/assignments/{aid}/files", headers=auth(teacher), files={"file": ("x.html", io.BytesIO(b"<script>"), "text/html")}).status_code == 400

    # student view
    cls = client.get("/api/classes", headers=auth(student)).json()
    assert [c["id"] for c in cls] == [gid] and cls[0]["openHomework"] == 1
    det = client.get(f"/api/classes/{gid}", headers=auth(student)).json()
    assert det["assignments"][0]["files"][0]["name"] == "sheet.pdf" and "joinCode" not in det
    assert client.get(f"/api/files/{fid}", headers=auth(student)).content.startswith(b"%PDF")
    ov = client.get("/api/classes/overview", headers=auth(student)).json()
    assert ov["openHomework"] == 1 and ov["lessons"]

    # outsiders get nothing
    outsider = register(client, f"x-{uuid.uuid4().hex[:6]}@example.com")
    assert client.get(f"/api/classes/{gid}", headers=auth(outsider)).status_code == 404
    assert client.get(f"/api/files/{fid}", headers=auth(outsider)).status_code == 404
    assert client.get(f"/api/groups/{gid}", headers=auth(outsider)).status_code == 403

    # student marks it done, teacher reviews
    p = client.put(f"/api/classes/{gid}/assignments/{aid}/progress", headers=auth(student), json={"done": True, "comment": "finished"})
    assert p.json()["done"] is True
    assert client.get("/api/classes", headers=auth(student)).json()[0]["openHomework"] == 0
    assert next(g for g in client.get("/api/groups", headers=auth(teacher)).json() if g["id"] == gid)["toReview"] == 1
    prog = client.get(f"/api/groups/{gid}/assignments/{aid}/progress", headers=auth(teacher)).json()
    assert sum(1 for x in prog if x["done"]) == 1
    uid = next(x["id"] for x in prog if x["done"])
    fb = client.put(f"/api/groups/{gid}/assignments/{aid}/progress/{uid}", headers=auth(teacher), json={"feedback": "Great", "grade": "10/10"})
    assert fb.json()["feedback"] == "Great"
    assert client.get(f"/api/classes/{gid}", headers=auth(student)).json()["assignments"][0]["mine"]["grade"] == "10/10"

    # remove member, leave, archive, delete
    assert client.delete(f"/api/groups/{gid}/members/{uid}", headers=auth(teacher)).status_code == 204
    assert client.get(f"/api/classes/{gid}", headers=auth(student)).status_code == 404
    assert client.patch(f"/api/groups/{gid}", headers=auth(teacher), json={"name": "Renamed", "isArchived": True}).json()["name"] == "Renamed"
    assert all(g["id"] != gid for g in client.get("/api/groups", headers=auth(teacher)).json())
    assert client.delete(f"/api/groups/{gid}", headers=auth(teacher)).status_code == 204
    assert client.get(f"/api/files/{fid}", headers=auth(admin)).status_code == 404

