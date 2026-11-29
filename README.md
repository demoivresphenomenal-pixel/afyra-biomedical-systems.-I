# AFYRA Biomedical Systems

Responsive React website for the AFYRA biomedical engineering and research initiative.

## Stack
- React 18 + Vite
- Custom responsive CSS
- Python serverless health endpoint for Vercel
- Vercel deployment configuration

## Local development
```bash
npm install
npm run dev
```

## Build and checks
```bash
npm run build
npm run preview
```

## Deploy to Vercel
1. Import this GitHub repository into Vercel.
2. Framework preset: **Vite** (usually detected automatically).
3. Build command: `npm run build`.
4. Output directory: `dist`.
5. Deploy from the `main` branch.

The Python health endpoint is deployed as a Vercel Function at `/api/health`. Vercel's Python runtime handles the function; no separate Python server is required.

## V1.1 website features
- Searchable portfolio with project brief modal.
- Development-stage snapshot for the hardware portfolio.
- Knowledge Hub index of engineering record templates (not yet published as downloadable files).
- Innovation Journal with cautious milestone wording.
- Collaboration inquiry draft helper that copies text locally; it does not transmit or store submissions.

## Security
- Baseline CSP and security headers are configured in `vercel.json`.
- Read-only `/api/health`; unsupported methods return generic JSON.
- Review scope, limitations and remaining launch checks in `SECURITY.md`.
- No patient data, user accounts, uploads, or state-changing endpoints are implemented.

## Production launch checklist
- Confirm legal company/initiative name, domain and trademark clearance.
- Replace contact placeholder content only after official channels are established.
- Configure a verified email delivery provider before enabling a public contact form.
- Add a privacy notice before collecting personal information or enabling analytics.
- Test mobile layout, keyboard navigation, form behaviour and supported browsers.
- Review all project descriptions and maturity labels with the engineering team.

## Responsible claims
Project descriptions communicate research and development status only. They do not imply clinical validation, regulatory approval, certification or readiness for patient use.
