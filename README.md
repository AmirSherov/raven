# Raven SAT

Платформа для подготовки к цифровому SAT: полные тесты, банк вопросов (3 120 вопросов в БД), разбор ошибок,
аналитика, ИИ-репетитор, аккаунты студентов и админ-панель.

**Стек:** React + webpack (фронтенд) · FastAPI + SQLAlchemy (бэкенд) · SQLite в режиме WAL (база внутри контейнера, на томе) ·
один Docker-контейнер на один VPS.

```
┌────────────────────────── Docker-контейнер ──────────────────────────┐
│  uvicorn → FastAPI  ─┬─ /api/*      REST API (JWT, роли, прогресс)   │
│                      ├─ /media/*    аватарки                         │
│                      └─ /*          собранный React (SPA)            │
│  SQLite (WAL) + аватарки + ключ подписи  →  том /data                │
└──────────────────────────────────────────────────────────────────────┘
```

## Запуск на VPS (production)

Нужен Docker с плагином compose.

```bash
git clone <repo> raven && cd raven
cp .env.example .env        # задайте ADMIN_EMAIL / ADMIN_PASSWORD и хотя бы один ключ ИИ-репетитора
docker compose up -d --build
```

Сайт откроется на `http://<ip-сервера>:8000`. При первом старте контейнер:
создаёт таблицы, загружает банк вопросов из `backend/seed/questions.json`, создаёт администратора из `.env`.

**HTTPS.** Самый простой путь — встроенный Caddy (сертификат Let's Encrypt выпускается сам):

```bash
DOMAIN=sat.example.com docker compose --profile https up -d
```

(DNS-запись домена должна указывать на VPS, порты 80 и 443 открыты.) Либо поставьте свой nginx перед портом 8000.

**Данные** хранятся в docker-томе `raven-data` (`/data`: `raven.db`, `avatars/`, `.secret_key`). Обновление приложения их не трогает:

```bash
git pull && docker compose up -d --build
```

**Резервная копия.** Админ-панель → Overview → *Download backup* (консистентный снимок БД без остановки сервиса) или:

```bash
docker compose exec raven python -c "import sqlite3; s=sqlite3.connect('/data/raven.db'); d=sqlite3.connect('/data/backup.db'); s.backup(d)"
docker compose cp raven:/data/backup.db ./backup.db
```

## Возможности

- **Аккаунты:** регистрация, вход, JWT access-токен (15 мин) + ротируемый refresh-токен (30 дней, хранится хэшем, защита от повторного использования),
  смена пароля (завершает остальные сессии), удаление аккаунта, ограничение попыток входа, Argon2.
- **Профиль:** имя, цель, дата экзамена, язык, тема, **аватарка** (загрузка, кадрирование в квадрат, WebP).
- **Прогресс каждого студента в БД:** ответы и ошибки, серии занятий, пробные тесты (ответы, флажки, вычеркнутые варианты, таймер, возобновление),
  результаты, история ИИ-репетитора. Оценка ответов и баллов — **на сервере**.
- **Банк вопросов в БД:** домены → навыки → вопросы; редактирование из админки.
- **Админка** (`#/admin`, только роль `admin`): статистика, управление пользователями (роль, блокировка, сброс пароля/прогресса, удаление),
  CRUD вопросов с фильтрами, резервная копия БД.
- **Офлайн-устойчивость:** изменения применяются мгновенно и уходят на сервер через очередь с повторами; индикатор «нет сети».
- **Перенос старых данных:** если в браузере был прогресс из прежней версии (localStorage), он автоматически загрузится в первый вход в пустой аккаунт.

## Структура

```
backend/
  app/
    main.py            приложение, middleware, раздача SPA
    config.py          настройки из окружения
    database.py        engine (SQLite WAL / PostgreSQL), сессии
    security.py        Argon2, JWT, refresh-токены, rate limit
    deps.py            current_user / admin_user
    models/            user · content (Domain, Skill, Question) · progress (Attempt, Mistake, TestSession, …)
    schemas/           pydantic-схемы (camelCase в JSON)
    routers/           auth · me · content · study · tutor · admin
    services/          grading, progress, serialize, avatars, tutor (ИИ), seed
  seed/questions.json  банк вопросов для первого запуска
  tests/               pytest (API целиком)
src/                   React-приложение (src/api.js — клиент, src/store.js — состояние + синхронизация)
scripts/               export-bank.js — пересборка seed из генераторов вопросов
Dockerfile · docker-compose.yml
```

Документация API (Swagger): `/api/docs` (отключается `ENABLE_DOCS=false`).

## Разработка

```bash
# бэкенд (http://127.0.0.1:8000)
cd backend
python -m venv .venv && .venv/Scripts/pip install -r requirements-dev.txt   # Linux/macOS: .venv/bin/pip
cp ../.env.example .env   # DATA_DIR=./.data, ADMIN_EMAIL, ADMIN_PASSWORD
.venv/Scripts/python -m uvicorn app.main:app --reload --port 8000

# фронтенд (http://localhost:5173, проксирует /api и /media на :8000)
npm install
npm run dev

# тесты бэкенда
cd backend && .venv/Scripts/python -m pytest
```

### Свои вопросы

Через админку (*Questions → New question*) — они сразу появятся у студентов. Банк по умолчанию можно пересобрать
из генераторов командой `node scripts/export-bank.js` (перезапишет `backend/seed/questions.json`; применяется только к пустой БД).

### Настройки (`.env`)

| Переменная | Назначение |
| --- | --- |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | первый администратор (создаётся, если такого email ещё нет) |
| `SECRET_KEY` | ключ подписи токенов; пусто — генерируется и хранится в `/data/.secret_key` |
| `ALLOW_REGISTRATION` | `false` закрывает публичную регистрацию |
| `DATABASE_URL` | по умолчанию SQLite в `/data`; поддерживается PostgreSQL (`postgresql+psycopg://…`, нужен драйвер) |
| `G4F_BASE_URL`, `G4F_MODELS` | ИИ-репетитор через [gpt4free](https://github.com/xtekky/gpt4free): бесплатные модели без ключей. В docker-compose это сервис `g4f`, включён по умолчанию (модели `gemini-auto,auto`) |
| `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `NVIDIA_API_KEY` | Резервные провайдеры ИИ-репетитора: используются, если gpt4free не ответил |
| `ENABLE_DOCS` | Swagger на `/api/docs` |

Схема БД создаётся автоматически при старте (`create_all`). При будущих изменениях схемы добавьте Alembic-миграции.
