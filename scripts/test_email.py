"""Run: python scripts/test_email.py
Sends a real test email using the same settings the app uses.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

from app.config import get_settings
from app.services.email import send_email

settings = get_settings()
test_to = os.getenv("TEST_RECIPIENT", settings.TEST_RECIPIENT)

ok = send_email(
    to=test_to,
    subject="✅ 74 Vrindavan: SMTP test",
    html="""<div style="font-family:Arial;max-width:560px;margin:auto">
      <div style="background:#2E1A47;color:#FFF8F0;padding:20px;border-radius:12px 12px 0 0"><h2 style="margin:0">74, Vrindavan</h2></div>
      <div style="padding:20px;border:1px solid #F7E1E7;border-top:0;border-radius:0 0 12px 12px">
        <p>This is a test email from the booking app. If you can read this, email sending works.</p>
        <a href="https://example.com" style="display:inline-block;background:#2E1A47;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">Test button</a>
      </div></div>""",
    text="This is a test email from the 74 Vrindavan booking app. Email sending works.",
    s=settings,
)
print("SENT" if ok else "FAILED (check SMTP_USER / SMTP_PASSWORD / network)")
