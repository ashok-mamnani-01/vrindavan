# 74 Vrindavan: Missing Project Work

Review date: 16 December 2026

This document compares the current repository with `74-Vrindavan-Website-Plan.md`, `74-Vrindavan-Admin-Panel-Plan.md`, and `DEPLOY.md`. It records work that is absent or still needs confirmation. A code review cannot establish whether an external deployment or owner task has already happened.

## Missing or incomplete before a real launch

| Priority | Work item | Review finding | Next step |
|---|---|---|---|
| Blocker | Confirm property facts | The example configuration still uses `MAX_GUESTS=12`, a generic Vrindavan map URL, placeholder WhatsApp digits, and a provisional owner email. The page contains specific amenity and house-rule claims that need owner verification. | Confirm guest capacity, final owner/caretaker contacts, exact address/map pin, timings, amenities, and house rules; update configuration and page content. |
| Blocker | Supply real property media | The gallery has four local images; there is no video file in `frontend/public/media`. The plan calls for 8–12 photos, a walkthrough, and real launch media. | Capture or obtain approved property photos/video and replace any illustrative or unverified images; optimize them for web. |
| High | Make social previews deploy-safe | `frontend/index.html` sets `og:image` to `/og-image.jpg`, a relative URL. Social crawlers generally need the deployed absolute image URL, and the preview has not been verified against a live domain. | Set the absolute image URL for the launch domain and inspect the WhatsApp/social preview after deployment. |
| High | Verify production deployment and persistence | `DEPLOY.md` describes deployment, but repository review cannot confirm a live HTTPS URL, production environment values, PostgreSQL provisioning, backups, or that data survives redeployment. | Deploy and record the URL; verify `/healthz`, persistent database behavior, HTTPS, secrets, and backup/restore ownership. |
| High | Run a real email delivery check | SMTP credentials are placeholders in `.env.example`; test mode is configured by default. No actual provider delivery or inbox/spam rendering can be confirmed from source review. | Configure the chosen provider outside Git, run the documented email smoke test, and verify owner decisions plus guest emails in real inboxes. |
| High | Complete launch acceptance checks | The plans include browser/mobile, booking workflow, accessibility/reduced-motion, and end-to-end email checks. This review did not run tests or interact with a deployed site. | Work through the acceptance checklists in both plans and record pass/fail evidence before opening bookings. |

## Planned follow-up features not present in the current scope

| Work item | Review finding | Suggested disposition |
|---|---|---|
| Booking `.ics` attachment | The main plan asks for an add-to-calendar attachment. No `.ics` file or generator was found in the current implementation. | Add to confirmation email if it remains a launch requirement. |
| PWA install support | The plan labels “Add to Home Screen” optional; no manifest or service worker was found. | Defer unless installability is required. |
| Admin live refresh and search | The admin plan calls for a queue that updates without refresh and booking search. The current dashboard loads a paginated status list without search or automatic refresh. | Add polling/live updates and search if needed for day-to-day owner use. |
| Admin settings and manual bookings | These appear as read-only settings and v1.5 manual booking in the admin plan; there is no corresponding UI/API. | Treat as later scope; do not block the basic booking flow. |
| Media optimization utility | The main plan gives an optimization script, but no script is present under `scripts/`. | Add a maintained utility or document the manual image/video optimization workflow. |

## Notes

- The core website, public booking API, approval/cancellation pages, admin dashboard, email templates, and automated test files are present in the repository. Their presence does not prove production readiness or passing runtime behavior.
- The plans contain old demo dates and historical verification notes. Refresh those notes to reflect the current launch status rather than treating them as current evidence.
- This is a gap inventory, not a claim that externally managed tasks have not been completed.
