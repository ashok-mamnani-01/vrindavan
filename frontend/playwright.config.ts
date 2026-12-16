import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  use: {
    baseURL: "http://127.0.0.1:8080",
    headless: true,
  },
  webServer: {
    command: "..\\.venv\\Scripts\\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8080",
    cwd: "../backend",
    url: "http://127.0.0.1:8080/healthz",
    reuseExistingServer: false,
    env: {
      DATABASE_URL: "sqlite:///./data/e2e.db",
      SERVE_STATIC: "true",
      EMAIL_MODE: "test",
      SECRET_KEY: "playwright-e2e-secret",
      ADMIN_PASSWORD: "e2e-admin-password",
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: "2525",
      SMTP_USER: "test@example.com",
      SMTP_PASSWORD: "x",
      SMTP_ATTEMPTS: "1",
      SMTP_TIMEOUT: "1",
    },
  },
});
