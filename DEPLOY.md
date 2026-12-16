# Deploying 74, Vrindavan

This repository builds into a single Docker image (`Dockerfile`) where FastAPI serves both `/api/*` and the compiled React frontend.

## 1. Environment Variables
Copy `.env.example` to `.env` (or configure in your hosting dashboard):

- `SITE_URL`: Public HTTPS URL (e.g. `https://vrindavan74.onrender.com`) so email Approve/Reject links work.
- `SECRET_KEY`: Generate with `python -c "import secrets;print(secrets.token_urlsafe(48))"`.
- `ADMIN_PASSWORD`: Password for `/admin`.
- `DATABASE_URL`: Managed Postgres URL (e.g. Neon / Supabase / Render Postgres) for persistence across redeploys.
- `EMAIL_MODE`: Keep `test` during dry runs (all emails go to `TEST_RECIPIENT`), switch to `live` for launch.
- `OWNER_EMAIL`: Owner approval email (`chintankatira@gmail.com` or final owner email).
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`: Gmail SMTP (`smtp.gmail.com`, `587`) + 16-char Google App Password.
- `MAX_GUESTS`: Maximum allowed guests per stay (confirm with owner before launch).

## 2. Docker Deployment (Render / Railway / Fly.io / VPS)
1. Push repository to GitHub.
2. Create a **Docker** Web Service on port `8080`.
3. Set Health Check Path to `/healthz`.
4. Add the environment variables above (`SERVE_STATIC=true`, `APP_ENV=production`).
5. Deploy and open `/healthz` to verify `{"status":"ok"}`.

## 3. Vercel Deployment

This project deploys as a Vercel Container. `Dockerfile.vercel` builds the frontend and starts FastAPI on port `80`, which is Vercel's default container port. `vercel.json` selects the Container framework and schedules the expiry endpoint. The standard `Dockerfile` remains configured for local Docker and other container hosts on port `8080`.

In Vercel, use this repository with the **repository root** as the project root and the Container framework. If the Vercel project was manually set to another framework, change its Framework Preset to **Container** so `Dockerfile.vercel` is selected. The Vercel build log should reference `Dockerfile.vercel`, not the regular `Dockerfile`.

Set these values in **Project → Settings → Environment Variables** for Production (and Preview if needed) before redeploying:

- `SITE_URL=https://vrindavan-dun.vercel.app` (or the production domain)
- `APP_ENV=production`
- `SERVE_STATIC=true` (the container serves the built React app through FastAPI)
- `DATABASE_URL`: managed PostgreSQL connection URL; do not use SQLite on Vercel
- `SECRET_KEY`: a newly generated, long random secret
- `ADMIN_PASSWORD`: a strong owner dashboard password
- `CRON_SECRET`: a separate long random secret for the scheduled expiry endpoint
- Email settings: `EMAIL_MODE`, `OWNER_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `TEST_RECIPIENT`

Also set the property values used by the site as needed: `MAX_GUESTS`, `CARETAKER_WHATSAPP`, `CARETAKER_PHONE`, `PROPERTY_ADDRESS`, `PROPERTY_MAP_URL`, `CHECKIN_TIME`, and `CHECKOUT_TIME`.

The app disables APScheduler on Vercel; the daily Vercel Cron in `vercel.json` calls `/api/cron/expire`. Vercel sends the configured `CRON_SECRET` as a bearer token. SQLite and the local `.env` file are not persistent Vercel configuration. The dashboard must be able to connect to PostgreSQL or booking API calls will fail.

After setting variables, redeploy and verify:

1. The deployment build log names `Dockerfile.vercel`; the home page and `/admin` load.
2. `/api/config` returns the configured property rules.
3. `/api/availability` returns dates without an internal error.
4. A test booking appears after a second request and remains after a redeploy.
5. Vercel's function logs show no errors, and the Cron invocation is authorized.

## 4. Local Docker Run
```bash
cp .env.example .env
docker compose up --build
# Open http://localhost:8080
```

## 5. Real SMTP Email Smoke Test
After setting `SMTP_USER` and `SMTP_PASSWORD` in `.env`:
```bash
python scripts/test_email.py
```
