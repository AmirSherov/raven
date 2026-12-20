"""Single-worker transport. Only invalidations cross threads, never private papers."""

import asyncio
from secrets import token_urlsafe
from threading import RLock
from time import monotonic

from sqlalchemy import event
from sqlalchemy.orm import Session


class ExamBus:
    def __init__(self):
        self.lock = RLock()
        self.clients = {}
        self.tickets = {}

    def ticket(self, eid, uid):
        with self.lock:
            now = monotonic()
            self.tickets = {k: v for k, v in self.tickets.items() if v[2] > now}
            token = token_urlsafe(32)
            self.tickets[token] = eid, uid, now + 60
            return token

    def consume(self, eid, token):
        with self.lock:
            entry = self.tickets.pop(token, None)
            if entry and entry[0] == eid and entry[2] > monotonic():
                return entry[1]

    def subscribe(self, eid, uid, staff, exclusive=True):
        with self.lock:
            if exclusive and eid and not staff and self.connected(eid, uid):
                return None
            queue = asyncio.Queue(maxsize=32)
            self.clients[queue] = (eid, uid, staff, asyncio.get_running_loop())
            return queue

    def connected(self, eid, uid):
        with self.lock:
            return any(key[:2] == (eid, uid) for key in self.clients.values())

    def unsubscribe(self, queue):
        with self.lock:
            self.clients.pop(queue, None)

    def publish(self, eid, kind, target=None):
        def push(queue):
            if queue.full():
                queue.get_nowait()
            queue.put_nowait(kind)

        with self.lock:
            for queue, (room, uid, staff, loop) in self.clients.items():
                if room == eid and (staff or target is None or target == uid) and not loop.is_closed():
                    loop.call_soon_threadsafe(push, queue)


bus = ExamBus()


def notify(db, eid, kind, target=None):
    db.info.setdefault("exam_changes", set()).add((eid, kind, target))


@event.listens_for(Session, "after_commit")
def dispatch(db):
    for change in db.info.pop("exam_changes", ()):
        bus.publish(*change)


@event.listens_for(Session, "after_rollback")
def discard(db):
    db.info.pop("exam_changes", None)
