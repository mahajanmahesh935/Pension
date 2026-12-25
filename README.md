# निराधार पेन्शन कक्ष — Pension application workflow (Marathi)

A workflow tool for Tahsil-office staff in Maharashtra who process applications for
**श्रावणबाळ सेवा राज्य निवृत्तीवेतन योजना** (old age, 65+) and
**संजय गांधी निराधार अनुदान योजना** (widows, persons with disability, destitute below 65).
The interface is in **Marathi, English and Hindi**. Pick one with the 🌐 switcher in the top bar. It is built for phones first, for clerks and Talathis working in the field.

Stack: **NestJS + TypeORM + PostgreSQL** (`backend/`), **Next.js 16** (`frontend/`), Claude via `@anthropic-ai/sdk` for AI assistance.

## How the service works on the ground → how the app models it

| # | Stage | Who | What they do | Where AI helps |
|---|-------|-----|--------------|----------------|
| 1 | कागदपत्र छाननी | अव्वल कारकून (clerk) | Checks Aadhaar, age proof, residence (15 yrs), income (≤ ₹21,000 or BPL), bank passbook, photo, plus death/disability certificate | Matches names across documents even when one is in English (`Shantabai More` = `शांताबाई मोरे`), flags DOB mismatches, drafts the deficiency SMS/letter to the applicant |
| 2 | स्थळ पडताळणी | तलाठी | Home visit, panchnama with witnesses | Case-specific questions before the visit; turns dictated rough notes (🎤 Marathi voice typing) into a formal पंचनामा, pre-fills the report fields, and flags contradictions with the application |
| 3 | पात्रता तपासणी | नायब तहसीलदार | Recommends eligible / not eligible | Reads scrutiny + panchnama + rule checks together and suggests a recommendation with "double-check these" risks |
| 4 | मंजुरी आदेश | तहसीलदार (member-secretary, taluka committee) | Signs sanction / rejection order | Drafts the Marathi order (rejection includes the 30-day appeal line) |

At every stage the officer picks the action: **पुढे पाठवा / मंजूर करा**, **नामंजूर** (reason required), **अर्जदाराकडे परत** (return to applicant for documents; the case re-enters scrutiny when the applicant complies), or **मागील टप्प्यावर** (send back to the previous officer).

### Design choices
- **Rules decide numbers; AI handles language.** Age, income limit, residence years and disability % are checked by plain code (`backend/src/applications/rules.ts`, limits in `backend/src/config/scheme.ts`). AI never approves anything. Every AI output is labelled as a suggestion, and nothing it produces is saved until the officer edits it or presses save.
- **Works without AI.** If Claude is not configured or unreachable, each AI button returns a rule-based version, marked ⚙️ नियम-आधारित, so the office is never blocked.
- **What needs attention first.** Cases are sorted by overdue days against each stage's deadline (3/7/3/7 days, set in `config/workflow.ts`), then age 80+, widow/disability, and cases the applicant has resubmitted.
- **Audit trail.** `application_events` is append-only: receipt, every save, every AI use (with whether Claude or the rules answered), and every decision with the officer and their remarks.
- **Privacy.** Mobile and Aadhaar numbers are never sent to the model.
- **Field use.** 48px touch targets, sticky decision bar at the thumb, voice dictation, short Marathi labels.

## Languages

- Every screen label lives in `frontend/lib/i18n/{mr,en,hi}.ts`. `mr.ts` is the source; the others are typed against it, so the build fails if a key is missing. To add a language, copy `en.ts`, translate it, and register it in `frontend/lib/i18n/index.tsx`.
- The API sends **codes, not sentences** (stages, rule checks, priority reasons, error codes), and the browser translates them, so switching language needs no reload.
- AI explanations (summaries, questions, reasons) come back in the officer's chosen language. **Official documents stay in Marathi** whatever the UI language: the panchnama, sanction/rejection orders, and the message to the applicant. Voice dictation follows the chosen language (mr-IN / hi-IN / en-IN).
- The choice is saved per device (`localStorage`).

## Run it

```bash
# 1. Postgres
docker compose up -d            # or point DATABASE_URL at an existing Postgres

# 2. API  (http://localhost:4000/api) — creates tables and loads demo data on first start
cd backend && cp .env.example .env && npm install && npm run dev

# 3. Web  (http://localhost:3000)
cd frontend && cp .env.example .env.local && npm install && npm run dev
```

Pick an officer on the start screen. Each one sees their own queue: सुनीता जाधव (clerk), राजेंद्र पाटील (Talathi), अमोल देशमुख (Naib Tahsildar), प्रिया कुलकर्णी (Tahsildar). `npm run seed:reset` in `backend/` restores the demo data.

**Turning on Claude:** run `ant auth login` on the server machine, or set `ANTHROPIC_API_KEY` in `backend/.env`. The model is `claude-opus-5-5` (`AI_MODEL`), at low effort for quick responses (`AI_EFFORT`). Structured outputs are validated with zod, and server-side refusal fallback is enabled.

### Demo cases worth opening
- **शांताबाई मोरे**: Aadhaar and bank names are in English. Rules can only say "unclear"; Claude can confirm it is the same person.
- **गंगुबाई शिंदे**: widow without a death certificate. Return her application to her with the AI-drafted message.
- **बाबुराव कदम**: school leaving certificate DOB differs by 4 years (64 vs 68 → eligibility changes).
- **दत्तात्रय साठे**: income certificate ₹19,000, but the Talathi's panchnama shows a son earning → ₹48,000. The rule check fails.

## API

| Method | Path | |
|---|---|---|
| GET | `/api/meta`, `/api/users` | labels, rules, AI status |
| GET | `/api/dashboard` | queue, overdue counts, attention list (header `x-user-id`) |
| GET | `/api/applications?stage=&q=&mine=1` | sorted by priority |
| GET | `/api/applications/:id` | detail, rule checks, allowed actions, history |
| PATCH | `/api/applications/:id/data` | save current stage's section |
| POST | `/api/applications/:id/ai/:task` | `scrutiny`, `visit_questions`, `panchnama`, `recommendation`, `order` |
| POST | `/api/applications/:id/actions` | `FORWARD`, `APPROVE`, `REJECT`, `RETURN_TO_APPLICANT`, `SEND_BACK`, `RESUBMIT` |

## Not production-ready yet
- Login is a demo user picker (`x-user-id` header). Replace it with the department's SSO.
- TypeORM `synchronize` creates the schema. Switch to migrations (`DB_SYNC=false`).
- Documents arrive as portal fields. Reading the scanned PDFs or photos directly (Claude vision) is the natural next step.
- Check the scheme limits in `config/scheme.ts` against the latest GR before use.
- Sending applicant data to an external AI API needs the department's approval.
