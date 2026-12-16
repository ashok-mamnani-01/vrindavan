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

## 3. Local Docker Run
```bash
cp .env.example .env
docker compose up --build
# Open http://localhost:8080
```

## 4. Real SMTP Email Smoke Test
After setting `SMTP_USER` and `SMTP_PASSWORD` in `.env`:
```bash
python scripts/test_email.py
```
