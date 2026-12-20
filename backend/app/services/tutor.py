"""AI tutor engine: streams an answer from the first provider that works, falling back to the next one.

Providers (any subset can be configured; they are tried in this order):
  g4f         gpt4free gateway (free models, no key; runs as its own container)
  gemini      Google AI Studio key
  groq, openrouter, nvidia   OpenAI-compatible APIs with free tiers
A provider is abandoned only before it has produced any text; after that, failures end the answer.
"""
import asyncio
import json
import re
import time
from collections.abc import AsyncIterator
from dataclasses import dataclass, field
from pathlib import Path

import httpx

from ..config import get_settings

PROMPTS = json.loads((Path(__file__).parent / "tutor_prompts.json").read_text(encoding="utf-8"))
TOTAL_BUDGET_S = 90.0
RATE_RETRIES, RATE_BACKOFF_S = 2, 1.5
RATE_COOLDOWN_S = 120.0  # a model still rate-limited after retries is tried last for this long
INLINE_SYSTEM = {"Yqcloud"}  # g4f providers that drop the system role: the instructions go into the first user turn
_cooldown: dict[str, float] = {}
FIRST_TOKEN_TIMEOUT_S = 20.0  # reasoning models stream thoughts within ~1-2 s, so silence this long means a stuck backend

ENDPOINTS = {
    "groq": "https://api.groq.com/openai/v1/chat/completions",
    "openrouter": "https://openrouter.ai/api/v1/chat/completions",
    "nvidia": "https://integrate.api.nvidia.com/v1/chat/completions",
}
NAMES = {"g4f": "Raven Free (gpt4free)", "gemini": "Google Gemini", "groq": "Groq", "openrouter": "OpenRouter", "nvidia": "NVIDIA NIM"}

# Answers some free backends return instead of a real reply.
JUNK = re.compile(r"(sign up and repeat your request|зарегистрируйтесь и повторите|<audio\b|rate limit exceeded|you have reached your|"
                  r"please log ?in|captcha|<\|tool_call|the agent stopped after \d+ step)", re.I)


class ProviderError(Exception):
    def __init__(self, message: str, status: int | None = None):
        super().__init__(message)
        self.status = status


@dataclass(frozen=True)
class Provider:
    id: str
    name: str
    key: str
    models: tuple[str, ...]
    base: str = ""


@dataclass
class Turn:
    role: str  # user | assistant
    text: str = ""
    images: list[str] = field(default_factory=list)  # data URLs


def configured() -> list[Provider]:
    s = get_settings()
    split = lambda v: tuple(m.strip() for m in (v or "").split(",") if m.strip())  # noqa: E731
    out = []
    if s.g4f_base_url:
        out.append(Provider("g4f", NAMES["g4f"], s.g4f_api_key or "secret", split(s.g4f_models) or ("auto",), s.g4f_base_url.rstrip("/")))
    for pid, key, models in (
        ("gemini", s.gemini_api_key, s.gemini_model), ("groq", s.groq_api_key, s.groq_model),
        ("openrouter", s.openrouter_api_key, s.openrouter_model), ("nvidia", s.nvidia_api_key, f"{s.nvidia_model},{s.nvidia_text_model}"),
    ):
        if key:
            out.append(Provider(pid, NAMES[pid], key, split(models)))
    return out


def build_system(mode: str, lang: str, extra: list[str] | None = None) -> str:
    parts = [PROMPTS["base"], PROMPTS["format"], PROMPTS["modes"].get(mode, PROMPTS["modes"]["explain"]), PROMPTS["lang"].get(lang, PROMPTS["lang"]["en"])]
    return "\n\n".join(parts + [x for x in (extra or []) if x])


# ---------------------------------------------------------------- output cleaning
_TAGS = ("think", "FollowUp", "Followup", "Suggestion", "Suggestions")
_COMPLETE = [
    re.compile(r"<think>[\s\S]*?</think>\s*"),
    re.compile(r"<(FollowUp|Followup|Suggestions?)\b[^>]*/>"),
    re.compile(r"<(FollowUp|Followup|Suggestions?)\b[^>]*>[\s\S]*?</\1>"),
    re.compile(r"\s?\[cite(?:[:\s][^\]]*)?\]"),
]
_FINAL = [re.compile(r"<(FollowUp|Followup|Suggestions?)\b[\s\S]*$"), re.compile(r"</?(FollowUp|Followup|Suggestions?)\b[^>]*>"), re.compile(r"<think>[\s\S]*$")]


def clean(text: str, final: bool = False) -> str:
    for rx in _COMPLETE:
        text = rx.sub("", text)
    if final:
        for rx in _FINAL:
            text = rx.sub("", text)
        return text.strip()
    # While streaming, hold back anything that might be the start of an artifact.
    if "<think>" in text:
        text = text[: text.index("<think>")]
    m = re.search(r"<(/?)([A-Za-z]*)([^<>]*)$", text)
    if m and any(t.startswith(m.group(2)) if not m.group(3) else m.group(2) == t for t in _TAGS):
        text = text[: m.start()]
    m = re.search(r"\s?\[(?:c(?:i(?:t(?:e[^\]]*)?)?)?)?$", text)
    if m:
        text = text[: m.start()]
    return text


class Streamer:
    """Turns raw model chunks into clean deltas for the browser."""

    def __init__(self):
        self.raw = ""
        self.sent = ""

    def feed(self, chunk: str) -> dict | None:
        self.raw += chunk
        cleaned = clean(self.raw).lstrip()
        if cleaned == self.sent:
            return None
        if cleaned.startswith(self.sent):
            delta, self.sent = cleaned[len(self.sent):], cleaned
            return {"type": "delta", "text": delta}
        if len(cleaned) < len(self.sent):  # held back for now
            return None
        self.sent = cleaned
        return {"type": "replace", "text": cleaned}

    def final(self) -> str:
        return clean(self.raw, final=True)


# ---------------------------------------------------------------- request builders
def _openai_messages(system: str, turns: list[Turn], inline_images: bool) -> list[dict]:
    chat: list[dict] = [{"role": "system", "content": system}]
    for t in turns:
        if t.role == "assistant":
            chat.append({"role": "assistant", "content": t.text})
        elif t.images and inline_images:
            parts: list[dict] = [{"type": "text", "text": t.text or "Please help with this SAT question."}]
            parts += [{"type": "image_url", "image_url": {"url": u}} for u in t.images]
            chat.append({"role": "user", "content": parts})
        else:
            chat.append({"role": "user", "content": t.text or "Please help with the SAT question in the attached screenshot."})
    return chat


async def _sse_lines(resp: httpx.Response) -> AsyncIterator[dict]:
    async for line in resp.aiter_lines():
        if not line.startswith("data:"):
            continue
        payload = line[5:].strip()
        if not payload or payload == "[DONE]":
            continue
        try:
            yield json.loads(payload)
        except ValueError:
            continue


async def _error_of(resp: httpx.Response, name: str) -> ProviderError:
    body = (await resp.aread()).decode("utf-8", "replace")[:400]
    try:
        err = json.loads(body).get("error")
        msg = err.get("message") if isinstance(err, dict) else err
    except (ValueError, AttributeError):
        msg = None
    return ProviderError(f"{name}: {msg or f'HTTP {resp.status_code}'}", resp.status_code)


async def _stream_openai(client: httpx.AsyncClient, p: Provider, model: str, system: str, turns: list[Turn]) -> AsyncIterator[str]:
    headers = {"Authorization": f"Bearer {p.key}"}
    body: dict = {"model": model, "temperature": 0.4, "max_tokens": 3000, "stream": True}
    if p.id == "g4f":
        # "model@Provider" pins a g4f provider. Without a pin g4f may pick providers that drive a visible
        # browser (e.g. DeepInfra opens Chrome on the host to pass a Turnstile check), which is slow and intrusive.
        name, _, pinned = model.partition("@")
        body["model"] = name
        if pinned:
            body["provider"] = pinned
        # gpt4free takes images as a separate list of [data_url, file_name]; send those of the latest turn that has any.
        body["messages"] = _openai_messages(system, turns, inline_images=False)
        if pinned in INLINE_SYSTEM:
            chat = body["messages"]
            first = next((i for i, m in enumerate(chat) if m["role"] == "user"), None)
            if first is not None:
                chat[first] = {"role": "user", "content": f"INSTRUCTIONS:\n{system}\n\nSTUDENT MESSAGE:\n{chat[first]['content']}"}
                body["messages"] = [m for m in chat if m["role"] != "system"]
        latest = next((t.images for t in reversed(turns) if t.role == "user" and t.images), [])
        if latest:
            body["images"] = [[u, f"image{i + 1}.jpg"] for i, u in enumerate(latest)]
        url = f"{p.base}/chat/completions"
    else:
        body["messages"] = _openai_messages(system, turns, inline_images=True)
        url = ENDPOINTS[p.id]
        if p.id == "openrouter":
            headers.update({"HTTP-Referer": "https://raven-sat.app", "X-Title": "Raven SAT"})
    async with client.stream("POST", url, headers=headers, json=body) as resp:
        if resp.status_code >= 400:
            raise await _error_of(resp, p.name)
        async for d in _sse_lines(resp):
            if d.get("error"):
                e = d["error"]
                raise ProviderError(f"{p.name}: {e.get('message') if isinstance(e, dict) else e}")
            delta = ((d.get("choices") or [{}])[0].get("delta") or {}).get("content")
            if delta:
                yield delta


async def _stream_gemini(client: httpx.AsyncClient, p: Provider, model: str, system: str, turns: list[Turn]) -> AsyncIterator[str]:
    contents = []
    for t in turns:
        parts: list[dict] = []
        for u in t.images:
            m = re.match(r"data:([^;]+);base64,(.*)", u, re.S)
            if m:
                parts.append({"inline_data": {"mime_type": m.group(1), "data": m.group(2)}})
        parts.append({"text": t.text or "Please help with the SAT question in the attached screenshot."})
        contents.append({"role": "model" if t.role == "assistant" else "user", "parts": parts})
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent?alt=sse"
    body = {"systemInstruction": {"parts": [{"text": system}]}, "contents": contents, "generationConfig": {"temperature": 0.4, "maxOutputTokens": 3000}}
    async with client.stream("POST", url, headers={"x-goog-api-key": p.key}, json=body) as resp:
        if resp.status_code >= 400:
            raise await _error_of(resp, p.name)
        async for d in _sse_lines(resp):
            for part in (((d.get("candidates") or [{}])[0].get("content") or {}).get("parts")) or []:
                if part.get("text") and not part.get("thought"):
                    yield part["text"]


def normalize(turns: list[Turn]) -> list[Turn]:
    """Most models need alternating turns that start with the user."""
    out: list[Turn] = []
    for t in turns:
        if not (t.text.strip() or t.images):
            continue
        if out and out[-1].role == t.role:
            prev = out[-1]
            out[-1] = Turn(t.role, "\n\n".join(x for x in (prev.text, t.text) if x), prev.images + t.images)
        else:
            out.append(Turn(t.role, t.text, list(t.images)))
    while out and out[0].role == "assistant":
        out.pop(0)
    return out


async def stream_answer(turns: list[Turn], system: str, prefer: str | None = None) -> AsyncIterator[dict]:
    """Yields {"type": "start", provider, model}, then {"type": "delta"/"replace", text}..., and finally {"type": "end", text}."""
    providers = configured()
    if not providers:
        raise ProviderError("NO_PROVIDER", 503)
    turns = normalize(turns)
    if not turns:
        raise ProviderError("Empty message.", 400)
    has_images = any(t.images for t in turns)
    order = [p for p in providers if p.id == prefer] + [p for p in providers if p.id != prefer]
    deadline = time.monotonic() + TOTAL_BUDGET_S
    errors: list[str] = []
    timeout = httpx.Timeout(connect=10.0, read=FIRST_TOKEN_TIMEOUT_S, write=30.0, pool=10.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        now = time.monotonic()
        for p in order:
            # Models that are cooling down after rate limits go last, so a throttled favourite costs no time.
            queue = sorted(p.models, key=lambda m: _cooldown.get(f"{p.id}:{m}", 0) > now)
            retries = 0
            queue_head = queue[0] if queue else None
            while queue:
                model = queue.pop(0)
                if deadline - time.monotonic() < 5:
                    errors.append(f"{p.name}: skipped (out of time)")
                    break
                if p.id == "nvidia" and has_images and model == p.models[-1] and len(p.models) > 1:
                    continue  # the last NVIDIA model is the text-only backup
                gen = (_stream_gemini if p.id == "gemini" else _stream_openai)(client, p, model, system, turns)
                out = Streamer()
                started = False
                buffered = ""
                try:
                    async for chunk in gen:
                        if not started:
                            # Look at the first words before committing to this provider.
                            buffered += chunk
                            if len(buffered) < 60:
                                continue
                            if JUNK.search(buffered):
                                raise ProviderError(f"{p.name} ({model}): unusable answer")
                            started = True
                            yield {"type": "start", "provider": p.id, "model": model.split("@")[0]}
                            chunk, buffered = buffered, ""
                        ev = out.feed(chunk)
                        if ev:
                            yield ev
                    if not started:
                        if not buffered.strip() or JUNK.search(buffered):
                            raise ProviderError(f"{p.name} ({model}): empty answer")
                        started = True
                        yield {"type": "start", "provider": p.id, "model": model.split("@")[0]}
                        ev = out.feed(buffered)
                        if ev:
                            yield ev
                    text = out.final()
                    if text:
                        yield {"type": "end", "text": text}
                        return
                    errors.append(f"{p.name} ({model}): empty answer")
                except (ProviderError, httpx.HTTPError) as e:
                    if started:  # part of the answer is already on screen: keep it, report the break
                        yield {"type": "end", "text": out.final(), "interrupted": True}
                        return
                    msg = str(e) or e.__class__.__name__
                    errors.append(msg if msg.startswith(p.name) else f"{p.name} ({model}): {msg}")
                    if isinstance(e, ProviderError) and e.status in (401, 402, 403):
                        # g4f routes models to independent upstreams with different access rules.
                        if p.id == "g4f":
                            continue
                        break  # other providers share one API key across models
                    primary = p is order[0] and model == queue_head and _cooldown.get(f"{p.id}:{model}", 0) <= time.monotonic()
                    if (isinstance(e, ProviderError) and e.status == 429 and primary and retries < RATE_RETRIES
                            and deadline - time.monotonic() > 15):
                        # Free tiers rate-limit short bursts (an agent makes several calls in a row): wait a moment
                        # and retry the best model before falling back to weaker or throttled ones.
                        retries += 1
                        await asyncio.sleep(RATE_BACKOFF_S * retries)
                        queue.insert(0, model)
                    elif isinstance(e, ProviderError) and e.status == 429:
                        _cooldown[f"{p.id}:{model}"] = time.monotonic() + RATE_COOLDOWN_S
    raise ProviderError(" | ".join(errors) or "No provider answered", 502)
