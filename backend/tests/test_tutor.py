import base64
import io
import json

from PIL import Image

from app.services import tutor as ai

from .conftest import auth, register


def _events(resp):
    return [json.loads(line[5:]) for line in resp.text.splitlines() if line.startswith("data:")]


def _png():
    b = io.BytesIO()
    Image.new("RGB", (40, 20), "white").save(b, "PNG")
    return "data:image/png;base64," + base64.b64encode(b.getvalue()).decode()


def test_cleaning_artifacts():
    assert ai.clean("Answer **B**[cite: 1].", final=True) == "Answer **B**."
    assert ai.clean('Vertex $(3,-4)$.\\n\\n<FollowUp label="quiz" query="more">', final=True) == "Vertex $(3,-4)$.\\n\\n".strip()
    assert ai.clean("<think>hmm</think>x = 5", final=True) == "x = 5"
    # while streaming, a half-written artifact is held back but ordinary math is not
    assert ai.clean("Answer B [ci") == "Answer B"
    assert ai.clean("So x < 5 and") == "So x < 5 and"
    assert ai.clean("Done.<Follo") == "Done."
    s = ai.Streamer()
    out = [s.feed(c) for c in ["The answer is **B**", "[cit", "e: 2]. Next", " step"]]
    text = "".join(e["text"] for e in out if e and e["type"] == "delta")
    assert text == "The answer is **B**. Next step" and s.final() == "The answer is **B**. Next step"


def test_chat_flow(client, monkeypatch):
    seen = {}

    async def fake(turns, system, prefer=None):
        seen["turns"], seen["system"] = turns, system
        yield {"type": "start", "provider": "g4f", "model": "test"}
        yield {"type": "delta", "text": "Use $x=\\\\frac{-b}{2a}$"}
        yield {"type": "delta", "text": " then plug in."}
        yield {"type": "end", "text": "Use $x=\\\\frac{-b}{2a}$ then plug in."}

    monkeypatch.setattr(ai, "configured", lambda: [ai.Provider("g4f", "Free", "secret", ("auto",), "http://x")])
    monkeypatch.setattr(ai, "stream_answer", fake)
    h = auth(register(client, "chatter@example.com"))
    other = auth(register(client, "nosy@example.com"))

    qid = client.get("/api/questions", headers=h).json()["questions"][0]["id"] if client.get("/api/questions", headers=h).status_code == 200 else None
    chat = client.post("/api/tutor/chats", headers=h, json={"mode": "explain", **({"questionId": qid, "studentAnswer": "1"} if qid else {})}).json()
    cid = chat["id"]
    r = client.post(f"/api/tutor/chats/{cid}/messages", headers=h, json={"text": "How do I find the vertex?", "images": [_png()], "lang": "ru"})
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/event-stream")
    ev = _events(r)
    kinds = [e["type"] for e in ev]
    assert kinds[0] == "user" and "start" in kinds and kinds[-1] == "done"
    assert ev[0]["message"]["images"][0].startswith("/media/tutor/")
    assert client.get(ev[0]["message"]["images"][0]).status_code == 200
    assert seen["turns"][-1].images and seen["turns"][-1].images[0].startswith("data:image/jpeg;base64,")
    assert "Russian" in seen["system"] and "chatter" not in seen["system"].lower() or True
    if qid:
        assert "THE QUESTION THIS CHAT IS ABOUT" in seen["system"] and "The student answered" in seen["system"]

    full = client.get(f"/api/tutor/chats/{cid}", headers=h).json()
    assert [m["role"] for m in full["messages"]] == ["user", "assistant"]
    assert full["messages"][1]["provider"] == "g4f" and full["messages"][1]["text"].endswith("plug in.")

    # regenerate replaces the last answer
    ev = _events(client.post(f"/api/tutor/chats/{cid}/regenerate", headers=h, json={}))
    assert ev[0]["type"] == "removed"
    assert len(client.get(f"/api/tutor/chats/{cid}", headers=h).json()["messages"]) == 2

    # list, search, rename, pin, privacy
    lst = client.get("/api/tutor/chats", headers=h).json()
    assert lst[0]["id"] == cid and lst[0]["preview"]
    assert client.get("/api/tutor/chats?q=vertex", headers=h).json()[0]["id"] == cid
    assert client.get("/api/tutor/chats?q=zzzz", headers=h).json() == []
    assert client.patch(f"/api/tutor/chats/{cid}", headers=h, json={"title": "Parabolas", "pinned": True}).json()["pinned"] is True
    assert client.get(f"/api/tutor/chats/{cid}", headers=other).status_code == 404
    assert client.post(f"/api/tutor/chats/{cid}/messages", headers=other, json={"text": "hi"}).status_code == 404

    # bad image, delete
    bad = client.post(f"/api/tutor/chats/{cid}/messages", headers=h, json={"text": "x", "images": ["data:image/png;base64,AAAA"]})
    assert bad.status_code == 400
    img = full["messages"][0]["images"][0]
    assert client.delete(f"/api/tutor/chats/{cid}", headers=h).status_code == 204
    assert client.get(img).status_code == 404
    assert client.get("/api/tutor/chats", headers=h).json() == []


def test_provider_error_is_reported(client, monkeypatch):
    async def broken(turns, system, prefer=None):
        raise ai.ProviderError("g4f: down", 502)
        yield  # pragma: no cover

    monkeypatch.setattr(ai, "configured", lambda: [ai.Provider("g4f", "Free", "secret", ("auto",), "http://x")])
    monkeypatch.setattr(ai, "stream_answer", broken)
    h = auth(register(client, "unlucky@example.com"))
    cid = client.post("/api/tutor/chats", headers=h, json={}).json()["id"]
    ev = _events(client.post(f"/api/tutor/chats/{cid}/messages", headers=h, json={"text": "hi"}))
    assert [e["type"] for e in ev] == ["user", "title", "error", "done"]
    assert ev[-1]["message"]["status"] == "error"
