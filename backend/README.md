# V Create Events — Phase 1 Backend

Tiny FastAPI service that collects two things from the static frontend:

- `POST /leads` — "Book a Consultation" submissions
- `POST /newsletter` — email signups from the Explore page

Each submission is saved to a local SQLite file and a notification email is sent to `NOTIFY_EMAIL` via Resend.

Cost in Phase 1: **₹0/month**. Render's free web service + SQLite file on disk + Resend free tier (3,000 emails/month) covers everything.

---

## Run locally

Requires Python 3.10+.

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# edit .env and paste your RESEND_API_KEY
uvicorn main:app --reload --port 8000
```

Verify it's up:

```bash
curl http://localhost:8000/health
# {"ok":true,"service":"royal-vows-api"}
```

Try a fake lead:

```bash
curl -X POST http://localhost:8000/leads \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","email":"test@example.com","phone":"9999999999","source":"themes","message":"Hi"}'
# {"ok":true}
```

Check counts:

```bash
curl http://localhost:8000/leads/count
```

A `vcreateevents.db` file appears next to `main.py` — that's your database. Use any SQLite viewer (TablePlus, DB Browser for SQLite, or `sqlite3 vcreateevents.db`) to read it.

---

## Get a Resend API key (free, 2 minutes)

1. Go to https://resend.com and sign up with Google.
2. Click **API Keys → Create API Key**. Give it any name. Copy the key starting with `re_`.
3. Paste it into `backend/.env` as `RESEND_API_KEY`.
4. Restart `uvicorn`.

That's it. No domain verification needed for Phase 1 — `onboarding@resend.dev` is allowed as the sender on the free tier.

When you eventually own a domain (e.g. `vcreateevents.in`), verify it in Resend and change `FROM_EMAIL` in `.env` to something like `V Create Events <noreply@vcreateevents.in>`.

---

## Connect the frontend (running open as a file)

Opening `index.html` directly from Finder gives it the origin `null`. The backend's CORS already allows `null`, so the wired forms in `assets/consultation.js` and `assets/newsletter.js` should just work.

If you prefer a local server (VS Code Live Server, `python -m http.server`, etc.), the default ports `5500` and `8080` are already in `ALLOWED_ORIGINS`. Add other ports there if needed.

By default `assets/api.js` points to `http://localhost:8000`. Change `API_BASE` there when you deploy.

---

## Deploy free (Render)

1. Push this repo to GitHub.
2. On https://render.com → **New → Web Service** → connect the repo.
3. Settings:
   - **Root Directory:** `backend`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - **Plan:** Free
4. Add environment variables in Render's dashboard: `RESEND_API_KEY`, `NOTIFY_EMAIL`, `FROM_EMAIL`, `ALLOWED_ORIGINS` (set this to your deployed frontend URL once known).
5. Update `assets/api.js` → `API_BASE = "https://your-service.onrender.com"`.

**Heads-up:** Render's free tier spins down after 15 min idle. The first request after that takes ~30 s to wake up. Fine for Phase 1. The SQLite file is ephemeral on free Render — leads persist while the service is running, but a restart wipes them. Before you scale: migrate to **Neon** (free Postgres, persistent) by changing `DATABASE_URL` in `.env`. SQLModel handles the swap without code changes.

Cheaper-yet-persistent alternative: **Fly.io** free tier with a 1 GB volume attached to keep the SQLite file across restarts.

---

## File map

```
backend/
├── main.py          # FastAPI app + routes
├── config.py        # env var loading
├── db.py            # SQLModel tables + SQLite engine
├── email_utils.py   # Resend client
├── requirements.txt
├── .env.example
├── .gitignore
└── vcreateevents.db     # created at first run
```
