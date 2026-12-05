# AI Sales CRM – MVP PRD

Dec 5, 2026 · @Patil

## Summary

The MVP is a mobile-first sales CRM for Indian SMBs with 3–15 telecallers. Reps call from their own Android phones, the app picks up the phone's own call recording, and AI fills the CRM: need, budget, next step, follow-up date, lead temperature, doubts and a ready-to-send WhatsApp reply. No typing.

**Pitch:** "Your team keeps calling. The CRM fills itself."

**Price:** starts at ₹599 per user per month (billed annually, minimum 3 users). An AI Receptionist that answers missed calls is a paid add-on.

**Wedge:** Marathi, Hindi and English (including Hinglish) call understanding, an owner's daily WhatsApp-style digest, and hands-on local onboarding in Maharashtra. ₹599 is the same price as the annual plans of TeleCRM and Runo, so price alone is not the advantage.

**MVP length:** 8 weeks for the core CRM and AI call notes, plus 3 weeks for the AI Receptionist add-on.

## Problem and goals

SMB sales teams lose leads because call outcomes never reach a system. A rep making 60 dials a day spends about 2 hours typing notes, skips most of them, and the owner cannot see who said what.

**Pain points**

- Notes are typed late, partly, or not at all; follow-ups are missed.
- Owners have no view of call volume, talk time or hot leads per rep.
- Existing tools need a CRM switch, a cloud number or English-only workflows.
- Missed calls after hours or when the owner is busy are lost business.

**MVP goals**

1. A rep's call appears in the CRM with a summary and 5+ filled fields within 15 minutes of hanging up, with zero typing.
2. An owner sees every rep's calls, hot leads and due follow-ups on one screen and in a daily digest.
3. Gross margin of 65% or more at ₹599 per user.
4. Onboard a 5-user team in under 30 minutes.

**Non-goals for the MVP**

- Automatic WhatsApp sending (one-tap send only).
- Outbound AI calling campaigns.
- iOS app, on-device AI, more than 3 languages.
- Replacing Tally, ERP or accounting tools.

**Success metrics (first 90 days after launch)**

| Metric | Target |
| --- | --- |
| Paying teams | 20 |
| Paid seats | 100 |
| Calls auto-processed per active rep per day | 20+ |
| AI fields accepted without edit | 80%+ |
| Recording capture rate on supported phones | 90%+ |
| Monthly logo churn | under 5% |

## Target users and personas

The buyer is the owner; the daily user is the rep. The product wins only if reps keep the app installed and owners open the dashboard daily.

| Persona | Who | Needs | Uses |
| --- | --- | --- | --- |
| Owner (buyer) | Runs a 3–15 person sales team, often also takes calls | See every call and hot lead, stop leads leaking, pay little | Web dashboard, daily digest, AI Receptionist |
| Manager | Team lead in larger teams | Assign leads, check follow-ups, coach reps | Web CRM, leaderboard, call playback |
| Rep / telecaller | Calls 40–100 leads a day from a personal Android phone | No typing, know whom to call next, what to send | Android app, follow-up reminders, one-tap WhatsApp |

**Target industries (launch order):** travel agencies and bus operators, real estate brokers, coaching classes and admissions, two-wheeler and car dealers, solar installers, loan DSAs and insurance agents.

**Geography:** Maharashtra first (Pune, Mumbai, Nashik, Nagpur), then Hindi-speaking states.

## MVP scope

The MVP ships the per-user CRM with AI call notes first; the AI Receptionist follows as an add-on once the core is stable.

| Area | In MVP | Later |
| --- | --- | --- |
| Web CRM | Leads, pipeline, tasks, timeline, dashboard, roles, CSV import/export | Custom objects, workflow builder, email sync |
| Android app | Recording sync, call log, lead view, reminders, one-tap WhatsApp | iOS, offline AI, auto-dialer |
| AI call notes | Transcript, 10 extracted fields, doubts, reply draft, coaching tip | Talk-ratio, quality scoring, keyword alerts |
| Languages | Marathi, Hindi, English, Hinglish | Gujarati, Tamil, Telugu and others |
| WhatsApp | One-tap send (wa.me), read-only capture of lead replies from notifications | Official WhatsApp Business API, broadcasts, bots |
| AI Receptionist (add-on) | Missed/busy/unknown calls via forwarding, qualify, CRM update, owner alert | Warm transfer, bookings, payment links |
| Outbound AI calls | Not in MVP | Service callbacks on 160-series numbers |
| Billing | Razorpay subscriptions, seats, minute packs | Usage dashboards for resellers |

## Feature requirements

P0 ships in the 8-week core; P1 ships in the add-on weeks or right after launch. Every AI field is editable, and every edit is stored to measure accuracy.

### 1. Accounts, teams and roles

| ID | Requirement | Priority |
| --- | --- | --- |
| A1 | Sign up with phone OTP or Google; create an organization (tenant) | P0 |
| A2 | Invite reps by link or code; rep joins on the Android app | P0 |
| A3 | Roles: Owner, Manager, Rep. Reps see only their own leads | P0 |
| A4 | Seat count tied to the subscription; block invites above paid seats | P0 |
| A5 | UI language: English, हिंदी, मराठी | P1 |

### 2. Android app (call capture)

| ID | Requirement | Priority |
| --- | --- | --- |
| B1 | Guided setup: turn on the phone's built-in call recorder, grant call log, phone and audio permissions, turn off battery optimization, enable autostart (OEM-specific screens for Xiaomi, Vivo, Oppo, Realme, Samsung, OnePlus) | P0 |
| B2 | Compatibility check: scan known recorder folders per OEM and confirm a test call was found | P0 |
| B3 | After each call: read the call log (number, direction, duration, time), match the recording by timestamp within ±2 minutes | P0 |
| B4 | Skip calls under 30 seconds and numbers on a personal/blocked list | P0 |
| B5 | Compress to 16 kHz mono Opus on device; upload with retry; Wi-Fi-only option | P0 |
| B6 | Calls with no recording still log as activities (duration, outcome) | P0 |
| B7 | Today's calls list with status: uploaded, processing, done | P0 |
| B8 | Lead detail: summary, fields, doubts, suggested reply, Send on WhatsApp button | P0 |
| B9 | Push notification when analysis is ready; follow-up reminders | P0 |
| B10 | Post-call disposition popup (Interested / Not interested / Call back) for calls without recordings | P1 |
| B11 | Read-only WhatsApp reply capture from notifications, CRM leads only | P1 |

### 3. AI call processing

| ID | Requirement | Priority |
| --- | --- | --- |
| C1 | Queue each upload; trim silence with VAD; split into segments under 40 seconds | P0 |
| C2 | Transcribe behind a swappable Transcriber interface (Omnilingual or IndicConformer) | P0 |
| C3 | LLM extraction to strict JSON: customer name, need, budget, next step, follow-up date, lead temperature, sentiment, doubts, objections, 2–3 line summary, suggested WhatsApp message, coaching tip | P0 |
| C4 | Suggested message uses only the business knowledge base; no invented prices | P0 |
| C5 | Upsert lead by phone number; add call to timeline; create follow-up task | P0 |
| C6 | Retry once on invalid JSON; mark failed jobs for manual review | P0 |
| C7 | Log cost per call (audio seconds, tokens) per tenant | P0 |
| C8 | Full-text search across transcripts | P1 |

### 4. Web CRM

| ID | Requirement | Priority |
| --- | --- | --- |
| D1 | Leads table with filters: temperature, rep, stage, follow-up due, source | P0 |
| D2 | Kanban pipeline: New, Contacted, Interested, Visit/Demo, Won, Lost (stages editable) | P0 |
| D3 | Lead detail: timeline of calls (summary, fields, audio player, transcript), notes, tasks, WhatsApp messages | P0 |
| D4 | Manual lead create, assign, reassign, merge duplicates by phone | P0 |
| D5 | CSV import and export | P0 |
| D6 | Dashboard: calls per rep, talk time, connected rate, hot leads, follow-ups due and overdue, leaderboard | P0 |
| D7 | Owner daily digest at 8 pm by email and push | P0 |
| D8 | Knowledge base: products, price ranges, offers, FAQs, address, timings, brochure links | P0 |
| D9 | Lead capture webhooks: website form, Facebook Lead Ads, IndiaMART, JustDial | P1 |
| D10 | Google Sheets export and two-way sync | P1 |

### 5. AI Receptionist add-on

| ID | Requirement | Priority |
| --- | --- | --- |
| E1 | Owner sets call forwarding (busy, no answer, unreachable) to the org's virtual number, with dial codes shown in the app | P1 |
| E2 | Do-not-answer list in the CRM; app declines only calls meant for the AI | P1 |
| E3 | AI greets in the business name, asks the need, collects name and requirement, answers from the knowledge base | P1 |
| E4 | Creates or updates the lead, attaches recording and transcript, pushes an alert to the owner | P1 |
| E5 | Hot lead: send owner a call-back task with the summary | P1 |
| E6 | Minutes metered per org; hard stop or overage per plan | P1 |

### 6. Billing and admin

| ID | Requirement | Priority |
| --- | --- | --- |
| F1 | Razorpay subscriptions: plan, seats, annual or monthly, GST invoice | P0 |
| F2 | 14-day free trial, no card | P0 |
| F3 | Fair-use meter for AI call-note minutes per seat | P0 |
| F4 | Internal admin panel: tenants, usage, cost per tenant, failed jobs | P0 |

## Key user flows

Both flows end in the same place: a lead in the CRM with a summary, a next step and an owner alert.

**Flow 1: rep call to CRM update (core product)**

1. Rep calls a lead from the phone's normal dialer.
2. The phone's built-in recorder saves the call.
3. The app sees the new call-log entry, finds the matching recording, and skips it if under 30 seconds.
4. The app compresses and uploads the audio with the number, direction, duration and rep ID.
5. The server trims silence, transcribes and sends the transcript plus knowledge base to the LLM.
6. The lead is created or updated; a call activity and follow-up task are added.
7. Rep gets a push: summary, doubts and a suggested WhatsApp reply. One tap opens WhatsApp with the text filled in; the rep presses Send.
8. At 8 pm the owner gets the digest: calls, talk time, hot leads, follow-ups due tomorrow.

**Flow 2: missed call to AI Receptionist (add-on)**

1. Owner turns on forwarding once (busy and no-answer) to the org's virtual number.
2. A customer calls the owner's normal number. Numbers on the do-not-answer list ring normally.
3. If the owner declines or does not pick up, the network forwards the call to the virtual number.
4. The AI answers in the business name, asks the need, and collects name, requirement, budget and preferred time.
5. The AI answers simple questions from the knowledge base and promises a call-back for anything else.
6. After the call, the lead, recording, transcript and summary land in the CRM.
7. The owner gets a push alert; hot leads get a call-back task due within 15 minutes.

## Architecture

One Supabase database sits at the center; the rep-call pipeline and the AI Receptionist both write into it, so every lead has one timeline.

&#91;embedded content: System architecture · core pipeline and receptionist add-on\]

The AI worker is the only part that runs models for the core product, and it runs on a CPU server, which keeps the per-seat cost low. The receptionist add-on uses paid Sarvam APIs and Vobiz minutes, which is why it is priced per minute.

## Tech stack and GitHub repos to build on

Start from Atomic CRM for the web app and LiveKit Agents for the receptionist; together they remove roughly 4–5 weeks of building screens and voice plumbing. All picks below allow commercial SaaS use.

**Stack**

- Web CRM: React + shadcn/ui + Supabase (Postgres, Auth, Storage, Row Level Security), forked from Atomic CRM.
- Android: Kotlin, Jetpack Compose, WorkManager (background jobs), Room (offline queue), MediaCodec for Opus compression. Distributed as an APK in the MVP.
- AI workers: Python FastAPI + Redis queue (RQ or Celery) on a CPU server.
- Speech-to-text (call notes): self-hosted Omnilingual ASR or IndicConformer.
- LLM (extraction): DeepSeek API in JSON mode.
- Voice agent (add-on): LiveKit Agents + Sarvam STT/TTS + Sarvam-30B, Vobiz SIP trunk.
- Billing: Razorpay Subscriptions.

**Repos to use**

| Repo | License | What it gives you | Notes |
| --- | --- | --- | --- |
| [marmelab/atomic-crm](https://github.com/marmelab/atomic-crm) | MIT | Full CRM in React + shadcn/ui + Supabase: contacts, Kanban deals, tasks, notes, import/export, activity history | \~1.5k stars. Not multi-tenant: add an org\_id column and RLS policies on every table |
| [facebookresearch/omnilingual-asr](https://github.com/facebookresearch/omnilingual-asr) | Apache 2.0 | Speech-to-text in 1,600+ languages, 300M to 7B models, `pip install omnilingual-asr` | CTC models accept audio under 40 seconds only, so chunk with VAD. No streaming |
| [AI4Bharat/IndicConformerASR](https://github.com/AI4Bharat/IndicConformerASR) | MIT (per-language models) | Speech-to-text for all 22 Indian languages, 120M per-language models, 600M multilingual | Needs AI4Bharat's NeMo fork. The 600M multilingual checkpoint on Hugging Face is CC-BY-4.0 (attribution required). Hindi model needs a Hugging Face access request |
| [k2-fsa/sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) | Apache 2.0 | Offline ASR, VAD, TTS, speaker diarization on Android and servers, Kotlin and Python bindings | \~15.5k stars. Use to run ONNX/INT8 models fast on CPU now and on phones later |
| [snakers4/silero-vad](https://github.com/snakers4/silero-vad) | MIT | Voice activity detection, \~2 MB, 8 kHz and 16 kHz, under 1 ms per chunk on one CPU thread | Cuts silence before STT, which cuts cost |
| [livekit/agents](https://github.com/livekit/agents) | Apache 2.0 | Voice agent framework with inbound and outbound phone calls over SIP | \~15.2k stars. Its turn-detection model has a separate LiveKit Model License: read before use |
| [livekit-examples/python-agents-examples](https://github.com/livekit-examples/python-agents-examples) | Open source | Working telephony examples (answer inbound calls, SIP lifecycle) | Starting code for the receptionist |
| [livekit-plugins-sarvam](https://pypi.org/project/livekit-plugins-sarvam/) | Apache 2.0 | Sarvam STT, TTS and Sarvam-30B/105B LLM with tool calling, inside LiveKit | One-line swap of providers |
| [Kiranism/next-shadcn-dashboard-starter](https://github.com/Kiranism/next-shadcn-dashboard-starter) | MIT | Next.js 16 + shadcn admin dashboard | Use instead of Atomic CRM only if you insist on Next.js |
| [imbhargav5/nextbase-nextjs-supabase-starter](https://github.com/imbhargav5/nextbase-nextjs-supabase-starter) | MIT | Next.js 16 + Supabase auth and RLS boilerplate | Same: the Next.js route |

**Avoid**

- [chenxiaolong/BCR](https://github.com/chenxiaolong/BCR): records calls well but needs a rooted phone. Customers will not root phones.
- Twenty CRM: AGPL-3.0, so changes may have to be open-sourced if sold as SaaS.
- open-wa, Baileys and other WhatsApp Web automation: QR login, ban risk, legal notices.
- FFmpegKit: retired by its maintainer; use Android MediaCodec instead.

## Data model

Every table carries org\_id, and a Row Level Security policy limits each row to members of that org. Reps are further limited to leads assigned to them.

| Table | Key columns | Purpose |
| --- | --- | --- |
| organizations | id, name, plan, seats, language, timezone, virtual\_number | The tenant |
| members | id, org\_id, user\_id, role (owner/manager/rep), phone, device\_id, active | People and roles |
| leads | id, org\_id, phone (unique per org), name, source, stage, temperature, owner\_member\_id, next\_follow\_up\_at | The CRM record |
| calls | id, org\_id, lead\_id, member\_id, direction, started\_at, duration\_s, audio\_path, status (uploaded/processing/done/failed), channel (rep\_phone/ai\_receptionist) | One row per call |
| transcripts | call\_id, org\_id, text, language, asr\_model, audio\_seconds | Raw transcript |
| call\_insights | call\_id, org\_id, need, budget, next\_step, follow\_up\_date, temperature, sentiment, doubts\[\], objections\[\], summary, suggested\_message, coaching\_tip, llm\_tokens | AI output |
| field\_edits | id, org\_id, call\_id, field, ai\_value, human\_value, edited\_by | AI accuracy tracking |
| activities | id, org\_id, lead\_id, type (call/note/whatsapp\_in/whatsapp\_out/stage\_change), ref\_id, created\_at | Lead timeline |
| tasks | id, org\_id, lead\_id, assignee\_id, due\_at, type, done\_at | Follow-ups |
| knowledge\_base | id, org\_id, kind (product/offer/faq/info), title, body, price\_min, price\_max | Grounding for AI replies |
| ignore\_numbers | org\_id, phone, scope (personal/do\_not\_answer) | Privacy and receptionist routing |
| usage\_ledger | id, org\_id, period, kind (asr\_seconds/llm\_tokens/agent\_minutes/telephony\_minutes), quantity, cost\_inr | Metering and margin |
| subscriptions | org\_id, razorpay\_sub\_id, plan, seats, status, renews\_at | Billing |

## Pricing

Pricing starts at ₹599 per user per month on annual billing, with a 3-seat minimum, so the smallest deal is ₹1,797 a month. AI Receptionist minutes are sold separately because they cost money per minute; call notes are self-hosted and nearly free to run.

| Plan | Annual price | Monthly price | Includes |
| --- | --- | --- | --- |
| Starter | ₹599 / user / month | ₹799 / user / month | CRM, Android app, recording sync, AI call notes (fair use 2,500 min per user per month), dashboard, daily digest, one-tap WhatsApp, CSV import/export |
| Growth | ₹999 / user / month | ₹1,299 / user / month | Starter + knowledge-grounded reply drafts, coaching tips, WhatsApp reply capture, lead-source webhooks, Google Sheets sync, transcript search, manager role |
| AI Receptionist add-on | ₹2,999 / org / month | same | One virtual number, 800 AI minutes, do-not-answer list, owner alerts. Extra minutes ₹4 each |
| Setup and onboarding | ₹4,999 one time (waived on annual) |  | On-site phone setup, knowledge base entry, team training |

All prices exclude 18% GST. 14-day free trial, no card.

**Competitor prices at the same tier**

| Product | Lowest per-user price | Source |
| --- | --- | --- |
| TeleCRM | ₹599 (Basic); ₹799 annual / ₹1,099 quarterly on other listings | [Software Advice](https://www.softwareadvice.com/crm/telecrm-profile/), [GetApp](https://www.getapp.com/all-software/a/telecrm/) |
| Runo | ₹599 yearly, ₹699 half-yearly, ₹899 quarterly | [Capterra AU](https://www.capterra.com.au/software/214472/call-management-crm) |

Both already list AI call summaries, so the Starter plan must win on Marathi/Hindi accuracy, the reply draft, the owner digest and onboarding, not on price.

## Unit economics

At ₹599 a seat costs about ₹112 a month to serve, an 81% gross margin before fixed costs. This works only because speech-to-text is self-hosted: on Sarvam's paid API the same rep would cost about ₹1,100 a month and every seat would lose money.

**Assumptions per rep:** 30 connected calls a day × 3 minutes × 25 working days = 2,250 call minutes a month, about 780 calls.

| Cost item | How it is estimated | ₹ per user per month |
| --- | --- | --- |
| Speech-to-text | Self-hosted on a \~₹2,500/month 4-vCPU server, shared by \~100 users at launch | \~25 |
| LLM extraction | \~2,700 input + 500 output tokens per call × 780 calls on DeepSeek (approximate rate; confirm on DeepSeek's pricing page) | \~70 |
| Audio storage | Opus at 16 kbps, 90-day retention (\~0.8 GB per user) | \~5 |
| Payment gateway | \~2% of ₹599 | \~12 |
| **Variable cost** |  | **\~112** |
| Revenue | Starter, annual | 599 |
| **Gross margin (variable only)** |  | **\~81%** |

**Fixed platform cost:** ₹15,000–25,000 a month (Supabase, app servers, monitoring, Android distribution). Spread over 100 seats this adds \~₹150 per seat (margin \~56%); over 300 seats \~₹50 (margin \~73%).

**AI Receptionist add-on:** 800 minutes × \~₹1.75 all-in (Vobiz telephony ₹0.45 + Sarvam STT/TTS + LLM + server) + \~₹500 number rent = \~₹1,900 cost against ₹2,999, a \~37% margin. Overage at ₹4 per minute earns \~56%. Keep the add-on priced on minutes; never bundle unlimited AI minutes into a seat.

**Guardrails**

- Fair-use cap of 2,500 call-note minutes per seat; heavy users move to Growth.
- Skip calls under 30 seconds and trim silence before transcription.
- Log cost per tenant from day one (usage\_ledger) and review weekly.

## Non-functional requirements and compliance

The two hard constraints are Android's limits on call recording and TRAI's rules on AI calls; both shape the product, not just the paperwork.

**Performance and reliability**

- Call to CRM update: under 15 minutes at the 95th percentile; under 5 minutes typical.
- AI Receptionist: first spoken reply under 1.5 seconds after the caller stops talking.
- Upload queue survives app restarts and no-network periods; zero lost recordings on supported phones.
- 99.5% monthly uptime for the web CRM and API.

**Security**

- RLS on every table; automated tests that a user of org A cannot read org B.
- Encryption at rest for audio and transcripts; signed URLs for playback.
- Audit log for exports and deletes.

**Privacy and DPDP Act**

- Consent screen at onboarding for reps; a recording notice the business can show customers.
- Configurable audio retention (default 90 days, then delete audio and keep the transcript).
- Personal-number list so private calls are never uploaded; WhatsApp capture limited to numbers already in the CRM.
- Data export and delete on request.

**Android and Play Store**

- Third-party apps cannot record call audio on Android 10+, so the app relies on the phone's built-in recorder and reads its files.
- Call-log permission is restricted on Play Store; ship as an APK during the MVP and apply for the Play Store exception later.
- Maintain a tested-phones list; show the compatibility check before a team pays.

**Telecom (TRAI)**

- The receptionist only answers forwarded inbound calls on a virtual number; it never calls out from the owner's mobile number.
- Outbound AI calls are out of the MVP; when added, use 140-series (promotional) or 160-series (service) numbers with the required declaration.

## Build plan

The core ships in 8 weeks with 2–3 developers (one Android, one full-stack, one part-time AI/backend); the receptionist add-on takes weeks 9–11. Week 1 starts with a speech-to-text benchmark because transcription quality decides everything downstream.

1. **Week 1 – Foundations and STT benchmark.** Fork Atomic CRM, add org\_id + RLS, roles, phone OTP. Record 30 real Marathi/Hinglish calls; compare Omnilingual (300M, 1B) and IndicConformer on character error rate and field accuracy. Pick the default.
2. **Week 2 – Android capture.** Setup wizard, OEM recorder-folder scan, call-log matching, compression, upload queue. Test on 8 phone models.
3. **Week 3 – AI pipeline.** VAD + chunking, Transcriber interface, DeepSeek JSON extraction with Pydantic validation, lead upsert, tasks, push notifications.
4. **Week 4 – CRM screens.** Lead timeline with audio and transcript, editable AI fields, Kanban, filters, knowledge base page.
5. **Week 5 – Owner value.** Dashboard, leaderboard, 8 pm digest, one-tap WhatsApp, CSV import/export.
6. **Week 6 – Billing and admin.** Razorpay subscriptions, seats, trial, fair-use meter, internal admin and cost dashboard.
7. **Week 7 – Pilot.** 3–5 local businesses on free pilots; fix the most-edited AI field prompts daily.
8. **Week 8 – Launch.** Hardening, compatibility list, onboarding video in Marathi and Hindi, convert pilots to paid.
9. **Weeks 9–11 – AI Receptionist add-on.** Vobiz number + LiveKit SIP, Sarvam STT/TTS, receptionist prompt per business, CRM write-back, forwarding setup screen, minute metering.

**Launch gate:** 3 paying teams and 80% of AI fields accepted without edit by the end of week 8. If not met, fix accuracy before building the receptionist.

## Risks and open questions

The biggest risk is that same-price competitors already offer AI summaries; the MVP must prove better Marathi/Hindi results in the first pilot week.

| Risk | Impact | Mitigation |
| --- | --- | --- |
| TeleCRM and Runo already sell AI summaries at ₹599 | No reason to switch | Lead with Marathi accuracy, reply drafts, owner digest and on-site setup; run side-by-side demos |
| Built-in recorder missing or announces recording on some phones | Lower capture rate, rep pushback | Compatibility check before payment; tested-phones list; cloud-number calling for teams that need 100% capture (later) |
| Speech-to-text weak on noisy 8 kHz Marathi calls | Wrong fields, lost trust | Week-1 benchmark; swappable Transcriber; LLM told to infer from context; human edit loop |
| Reps uninstall the app or kill it in the background | Calls not captured | OEM battery guides; manager alert when a rep's device stops syncing |
| Play Store rejects call-log permission | Harder distribution | APK in MVP; apply for the declared-use exception |
| LLM or STT costs rise | Margin falls | Usage ledger per tenant; fair-use cap; self-host LLM later if volume justifies |
| AI reply draft states a wrong price | Customer harm | Answer only from the knowledge base; rep reviews before sending |

**Open questions**

- Which phone models do the first 10 target customers' reps use?
- Do owners want call recordings kept longer than 90 days, and will they pay for it?
- Is the AI Receptionist sold to the same buyers, or does it open a separate segment (single-owner businesses with no reps)?
- Annual billing at ₹599 needs a \~₹21,564 upfront payment for 3 seats; will small teams prefer monthly at ₹799?

## Sources

- [TeleCRM pricing – Software Advice](https://www.softwareadvice.com/crm/telecrm-profile/)
- [TeleCRM pricing – GetApp](https://www.getapp.com/all-software/a/telecrm/)
- [Runo pricing – Capterra Australia](https://www.capterra.com.au/software/214472/call-management-crm)
- [Runo AI features – SoftwareOne](https://platform.softwareone.com/product/telecaller-app/PCP-2254-5455)
- [Atomic CRM](https://github.com/marmelab/atomic-crm)
- [Omnilingual ASR](https://github.com/facebookresearch/omnilingual-asr)
- [IndicConformer](https://github.com/AI4Bharat/IndicConformerASR)
- [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)
- [Silero VAD](https://github.com/snakers4/silero-vad)
- [LiveKit Agents](https://github.com/livekit/agents)
- [LiveKit telephony examples](https://github.com/livekit-examples/python-agents-examples)
- [livekit-plugins-sarvam](https://pypi.org/project/livekit-plugins-sarvam/)
- [BCR (root required)](https://github.com/chenxiaolong/BCR)
