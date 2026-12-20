"""Run a disposable local single-worker exam. Never touches the configured database."""

import argparse
import asyncio
import json
import os
import random
import secrets
import socket
import tempfile
import time
from contextlib import AsyncExitStack
from pathlib import Path
from statistics import median

import httpx
import uvicorn
import websockets


async def exercise(port, count, rounds):
    from app.database import SessionLocal
    from app.models import Group, GroupMember, StudentProfile, User
    from app.security import create_access_token

    with SessionLocal() as db:
        users = [
            User(
                name=f"Load {i}",
                email=f"load{i}@example.com",
                password_hash="disabled",
                role="student" if i else "admin",
                profile=StudentProfile(),
            )
            for i in range(count + 1)
        ]
        db.add_all(users)
        db.flush()
        g = Group(name="Load test", teacher_id=users[0].id, join_code="LOAD01")
        db.add(g)
        db.flush()
        db.add_all(GroupMember(group_id=g.id, user_id=u.id) for u in users[1:])
        db.commit()
        staff, *students = [{"Authorization": "Bearer " + create_access_token(u.id)[0]} for u in users]
    url = f"127.0.0.1:{port}"
    async with (
        httpx.AsyncClient(base_url=f"http://{url}/api/", timeout=35, trust_env=False) as client,
        AsyncExitStack() as stack,
    ):

        async def post(path, h=staff, data=None):
            res = await client.post(path, headers=h, json=data or {})
            res.raise_for_status()
            return res.json()

        eid = (await post(f"groups/{g.id}/exams", data={"title": "Load", "format": "full"}))["id"]
        path = f"exams/{eid}/"
        await post(path + "open")

        async def connect(h):
            await post(path + "ready", h)
            token = (await post(path + "ticket", h))["ticket"]
            ws = await stack.enter_async_context(
                websockets.connect(f"ws://{url}/api/ws/{path[:-1]}?ticket={token}", proxy=None)
            )
            assert json.loads(await ws.recv())["type"] == "exam.state"
            return ws

        sockets = await asyncio.gather(*(connect(h) for h in students))

        async def ping(ws):
            while True:
                await ws.send(
                    json.dumps(
                        dict(
                            type="ping",
                            kind="ping",
                            focus=True,
                            visible=True,
                            fullscreen=True,
                            devtoolsSignals=[],
                            route=f"#/exam/{eid}",
                        )
                    )
                )
                await asyncio.sleep(5)

        jobs = [asyncio.create_task(ping(ws)) for ws in sockets]

        async def until(ws, predicate):
            while True:
                msg = json.loads(await asyncio.wait_for(ws.recv(), timeout=20))
                if predicate(msg):
                    return time.time() * 1000

        try:
            state = await post(path + "start")
            starts = await asyncio.gather(
                *(until(ws, lambda m: m.get("me", {}).get("status") == "in_progress") for ws in sockets)
            )
            delays = sorted(x - state["startsAt"] for x in starts)
            print(f"Start ({count} students): median {median(delays):.0f}, max {max(delays):.0f} ms", flush=True)

            async def answer(h):
                paper = await client.get(path + "paper", headers=h)
                paper.raise_for_status()
                for i in range(rounds):
                    if i:
                        await asyncio.sleep(random.uniform(30, 60))
                    r = await client.put(path + "paper/" + str(i % 27), headers=h, json={"answer": "0"})
                    r.raise_for_status()

            await asyncio.gather(*(answer(h) for h in students))
            sent = time.time() * 1000
            await post(path + "message", data={"text": "Test"})
            delays = sorted(
                x - sent
                for x in await asyncio.gather(
                    *(
                        until(ws, lambda m: any(v["kind"] == "message" for v in m.get("events", [])))
                        for ws in sockets
                    )
                )
            )
            print(f"Announcement: median {median(delays):.0f}, max {max(delays):.0f} ms", flush=True)
            report = await post(path + "finish")
            assert all(x["score"] and x["answered"] == rounds for x in report["people"])
            print(f"Graded {count} papers, {rounds * count} saved answers")
        finally:
            for job in jobs:
                job.cancel()
            await asyncio.gather(*jobs, return_exceptions=True)


async def main(args):
    with tempfile.TemporaryDirectory() as tmp, socket.socket() as sock:
        root = Path(__file__).resolve().parents[1]
        password = secrets.token_urlsafe(24)
        os.environ.update(
            DATA_DIR=tmp,
            DATABASE_URL="",
            ENV="test",
            ADMIN_EMAIL="teacher@example.com" if args.browser else "",
            ADMIN_PASSWORD=password if args.browser else "",
            ALLOW_REGISTRATION="true",
            STATIC_DIR=str(root / "dist"),
            SECRET_KEY="local-load-test-only-0000000000000000000",
        )
        from app.database import engine
        from app.main import app

        sock.bind(("127.0.0.1", 0))
        server = uvicorn.Server(uvicorn.Config(app, log_level="error", access_log=False))
        task = asyncio.create_task(server.serve(sockets=[sock]))
        try:
            while not server.started:
                if task.done():
                    return await task
                await asyncio.sleep(0.05)
            port = sock.getsockname()[1]
            if args.browser:
                proc = await asyncio.create_subprocess_exec(
                    "node",
                    str(root / "scripts" / "exam-smoke.cjs"),
                    args.browser,
                    env={**os.environ, "EXAM_SMOKE_PORT": str(port), "EXAM_SMOKE_PASSWORD": password},
                )
                if await proc.wait():
                    raise RuntimeError("Browser exam failed")
            else:
                await exercise(port, args.students, args.rounds)
        finally:
            server.should_exit = True
            await task
            engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser", choices=("chromium", "firefox", "webkit"))
    parser.add_argument("--students", type=int, default=40)
    parser.add_argument("--rounds", type=int, default=2, choices=range(1, 28))
    asyncio.run(main(parser.parse_args()))
