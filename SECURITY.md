# AFYRA Web Security Notes

## Scope reviewed
Repository source and Vercel configuration for the public AFYRA site (React/Vite) and the Python `/api/health` function.

## Controls added
- Content Security Policy: scripts and connections restricted to same-origin; fonts limited to Google Fonts hosts; object embedding disabled; base URI and form action restricted; framing prohibited.
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` disables camera, microphone and geolocation for this site.
- `Strict-Transport-Security` (HTTPS only; one year, include subdomains)
- `Cross-Origin-Opener-Policy: same-origin`
- Health endpoint only returns static service/version status, rejects POST, and does not expose stack traces or secrets.
- Collaboration form is a local draft helper. It does not submit to an API or store data server-side; users can copy their inquiry to clipboard. It limits input lengths and relies on native required/email validation.

## Current attack surface
- Public static frontend.
- Read-only health endpoint: `GET /api/health`.
- No login, database, patient-data processing, file uploads, payment processing, or state-changing API endpoints currently exist.

## Outstanding / not verified
- Production build and browser tests have not been run in this environment.
- No automated dependency audit or lockfile-based reproducible install was verified.
- No full secret/history scan, penetration test, dynamic scan, or external security-header scan was performed.
- The public health endpoint is not rate-limited in application code. Configure Vercel Firewall/WAF/rate limits if available; because the endpoint is read-only and lightweight, this is currently a platform-abuse/cost risk rather than a data-mutation risk.
- Verify Vercel project access roles, deployment protection for previews, GitHub branch protection, secret scanning, and dependency alerts in their dashboards.

## Release gate
Do not collect patient or other sensitive health information, create authenticated user accounts, or introduce state-changing APIs until a threat model, privacy notice, server-side validation, authentication/authorization, durable rate limiting, logging/retention policy, and security testing are designed and reviewed.
