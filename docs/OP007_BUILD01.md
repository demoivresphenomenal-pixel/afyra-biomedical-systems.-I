# OP-007 Engineering Build 01 — PPH Event Record

**AFYRA Biomedical Systems**  
**Version:** Build 01 / V1.0  
**Status:** Simulation-only engineering prototype  
**Deployment target:** Vercel static hosting, under `/op007/`

## Purpose
Build 01 demonstrates a local-only event record for synthetic postpartum haemorrhage workflow data. It supports event creation, blood-loss measurement logging, manual observations, administrative workflow documentation, readiness status capture, event audit history and JSON export.

## Implemented
- Generated synthetic event codes and fixed synthetic facility code.
- Browser-local persistence using localStorage.
- Blood-loss entries with method, measurement time and entry time.
- Arithmetic cumulative sum of recorded volumes (mL).
- Manually entered observations without interpretation.
- Administrative workflow log with status and timestamp.
- PPH kit / calibrated drape / commodity availability status fields.
- Event closure/reopening and local audit trail.
- Per-event and all-event JSON export.
- Demo scenario containing synthetic values.
- Responsive desktop/mobile interface.

## Explicit exclusions
- No patient identifiers or live clinical data.
- No authentication, server-side storage, multi-user access or synchronisation.
- No diagnosis, clinical thresholds, risk score, treatment recommendation, medication dose, alert or AI.
- No production HMIS, TaifaCare, KHIS or NHIE integration.
- No regulatory certification or clinical approval claim.

## Data handling
All records are stored in the browser's localStorage on the device used. Clearing browser data may remove records. Exported JSON files are not encrypted by this prototype. Do not enter patient information or use this build for care delivery.

## Acceptance checks
1. Create a simulated event; it appears in the event list and survives a page reload in the same browser.
2. Add multiple synthetic blood-loss entries; cumulative total equals the arithmetic sum.
3. Add and remove a synthetic measurement; the audit trail records the change.
4. Add an observation and administrative workflow entry; timestamps and values appear in their respective views.
5. Update readiness statuses; status and check timestamp persist after reload.
6. Close and reopen an event; state changes are reflected in the event list.
7. Export one event and all records as JSON.
8. Clear browser-local records after explicit confirmation.
9. Test mobile layout and keyboard focus on primary controls.

## Known limitations / next gate
The local audit trail is not tamper-proof. There is no account control, server validation, encryption layer, backup or institutional data governance. Before any real-world evaluation, AFYRA must obtain clinical workflow review, confirm the intended purpose and regulatory pathway, complete privacy/security work, and secure facility/county approval. The next build should not add clinical prompts until a qualified Kenyan clinical review group approves the exact workflow and protocol version.
