# CivicAI end-to-end audit

**15 December 2026 · Baseline ef6277c · Release decision — hold public deployment**

**39 of 80 checks passed (48.8%).** 18 were partial, 17 failed and 6 could not be tested. The three-role workflow completed twice in Chromium with a fresh SQLite database, the correct API prefix and restored frontend dependencies. The existing local configuration could not support that run unchanged. No production data, external AI calls or live Supabase identities were used.

## What this score measures

The project files are the requested source of truth. The repository contains no standalone numbered specification for Sections 1–8. This is a reconstructed checklist from [README](../README.md), [architecture](architecture.md), the five backend test modules, migrations, visible UI promises and the requested audit. The first commit `2d77e9c` combines prompts 1–4. Their boundaries below are inferred. Later commits cover geography (`ea81f2b`), municipal workflow (`abd1338`, also labelled Section 6 in migration 003), analytics (`006534c`) and QA/security (`ef6277c`). These numbers cannot certify conformance to an unavailable external brief.

Each check has equal weight. **Verified completion = PASS ÷ all checks** including untested items. PARTIAL means a subset worked or the implementation is incomplete. FAIL means absent or reproduced failure. NOT TESTED means insufficient execution evidence for that capability. No fractions for partial work, no points for inspection alone. The score is a snapshot before remediation, independent of test count or code volume. One failure involving personal data blocks release regardless of the score.

## Baseline scorecard

| Section | PASS | PARTIAL | FAIL | NOT TESTED | Checks | Verified |
| --- | --- | --- | --- | --- | --- | --- |
| 1. Application shell and frontend | 5 | 3 | 1 | 0 | 9 | 55.6% |
| 2. API, data model and persistence | 4 | 2 | 3 | 1 | 10 | 40.0% |
| 3. Authentication and citizen services | 6 | 2 | 3 | 1 | 12 | 50.0% |
| 4. AI-assisted reporting | 3 | 4 | 2 | 1 | 10 | 30.0% |
| 5. Geospatial features | 5 | 1 | 1 | 0 | 7 | 71.4% |
| 6. Municipal workflow | 7 | 1 | 3 | 0 | 11 | 63.6% |
| 7. Analytics and export | 5 | 2 | 0 | 1 | 8 | 62.5% |
| 8. QA, security and deployment | 4 | 3 | 4 | 2 | 13 | 30.8% |
| Overall | 39 | 18 | 17 | 6 | 80 | 48.8% |

## Highest-priority findings

1. **Critical — complaint confidentiality.** A new ticket at a test address returned citizen-submitted text, address, images, AI details and proof without login. Reopening made the reason public. An unrelated officer received private notes, identity and exact location, and their export contained the address. Obfuscating marker coordinates alone cannot protect an address. Limit each response to its audience, including list, detail, tracking, vote, nearby, duplicates, chat, analytics and CSV.
2. **Critical — production identity and configuration.** The guard allowed an unsafe secondary signing configuration alongside a Supabase secret. It also allowed production with demo seeding or missing DB configuration. Avoid privileged self-provisioning from editable metadata. Test provider identity and separate signing domains before launch. See [Supabase authorization guidance](https://supabase.com/docs/guides/database/postgres/row-level-security) and [JWT best practices](https://www.rfc-editor.org/rfc/rfc8725.html).
3. **Critical — triage integrity.** Mixed safety indicators reached a Critical floor then fell to Medium. A citizen could create arbitrary departments through a submission despite direct creation requiring admin. Manual category correction produced the wrong assignment. Apply final priority rules and routing on the server.
4. **Blocks local launch.** The installed client lacked Recharts. The local API base ended in `/api` and login returned 404. The legacy database lacks required fields. The read-only audit copied column names into an empty test schema, reproducing a startup error for `complaints.complaint_number`. Do not drop, rename or overwrite the existing database. Use the separate demo directory below until a migration has been reviewed.
5. **Blocks deployment.** The Python environment failed to load the PostgreSQL dialect. Production SQL and RLS were never exercised. The SQL update policy protects profile rows without restricting editable columns. Whether direct clients could write roles depends on grants. Apply least-privilege grants, verify DB identity propagation, test owner, assigned staff and administrator access and exclude demo seeds from production.

## Workflow observations

| Role | What ran | What remained incomplete |
|---|---|---|
| Citizen | New signup → desktop sign-out → login → file input → fallback analysis → move pin → submit → auto-track → open bell → read all → reload ticket → see proof → reopen | Contact fields discarded, unrelated history, no push refresh. Use an account for ownership. Guest demo submissions use a shared demo profile. |
| Admin | Login → locate the new reference → change department → choose officer → see metrics and five charts → download CSV containing the reference | Unassign was ineffective. Category filter left global workload and SLA panels unchanged. |
| Officer | Login → view assignment → open map → accept → save public update and private note → refuse closure without proof → upload separate proof → resolve | External directions link present. No external route taken. Admin verification was exercised through API only. |

The network-enabled browser run followed **CIV-2026-8197** across all three contexts. The independent API run used **CIV-2026-2387**, returned four matching notifications and read the reopened case after closing connections and restarting the application lifespan. IDs refer only to disposable audit databases. The validation PNGs tested transport, decoding and persistence. They provide no evidence of visual reasoning or field repairs.

## Requirement matrix

Paths beginning with `pages/`, `components/` or `lib/` are relative to `frontend/src/`. Paths beginning with `core/`, `routers/` or `services/` are relative to `backend/app/`. API routes use `/api/v1` except root. Line numbers refer to the audited commit.

### 1. Application shell and frontend

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Build from locked dependencies | 1 | PASS | `frontend/package.json`, `package-lock.json` | Clean npm ci and npm run build in isolation | TypeScript and Vite passed. Local installation lacked Recharts | Restore locked modules before starting |
| Landing page and navigation | 1 | PASS | `pages/LandingPage.tsx`, `App.tsx` | Loaded landing, checked both fragment targets and clicked Live Map | Reached map | Keep navigation test |
| Genuine live triage preview | 1 | FAIL | `pages/LandingPage.tsx:92,207` | Rendered the same 94% preview before any upload | Fixed pothole, confidence and four sample benchmarks. Only benchmarks are labelled demo | Label preview as illustrative |
| Workspace routing and redirects | 1 | PASS | `App.tsx` | Navigated all 11 pages, /history, unknown path and two staff routes as citizen | Expected destinations and redirects | Keep role redirect tests |
| Page fit on three viewport sizes | 1 | PASS | `App.tsx`, `components/layout/AppShell.tsx` | Measured all 11 pages at 375×812, 768×1024 and 1440×900 | No document-level horizontal overflow in these 33 checks | Keep smaller-screen control tests separate |
| Mobile navigation and account controls | 1 | PARTIAL | `components/layout/AppShell.tsx:118,253`, `components/chat/CivicAIChatWidget.tsx` | Opened menu at 375 and notification panel at 320 | No visible mobile sign-out. Panel began 14 px left of screen. Chat overlapped some lower content | Add account action and bound overlays to viewport |
| Multilingual interface | 1 | PARTIAL | `lib/i18n.tsx`, `pages/ReportIssuePage.tsx` | Switched to Hindi and inspected report | Navigation translated while form remained English | Move page copy into locale dictionaries |
| Loading, error and retry feedback | 1 | PASS | `components/ui/StateFeedback.tsx`, `pages/CitizenDashboard.tsx` | Delayed and aborted list request once, then used Try again | Loading and error displayed, totals recovered | Extend pattern to silent catches |
| Accessible, consistent interactions | 1 | PARTIAL | `components/ui/Input.tsx`, `pages/MyComplaintsPage.tsx:125`, `pages/ReportIssuePage.tsx:307` | Exercised labelled fields and Enter search. Reviewed upload and icon controls | Several controls lack accessible names. Clickable upload div lacks keyboard behavior | Use semantic buttons and accessible labels, audit focus order |

### 2. API, data model and persistence

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Local startup with existing configuration | 2 | FAIL | `backend/app/core/database.py`, `frontend/.env`, `lib/api.ts` | Recreated local column names with zero records. Tested configured prefix against ASGI | Startup missing complaints.complaint_number. Requests to /api/health and /api/auth/login returned 404 | Preserve legacy DB, run in separate directory with /api/v1 |
| API discovery and health | 2 | PASS | `GET /`, `GET /health`, `backend/app/main.py` | Both returned 200 and OpenAPI matched exercised routes | Health reports configuration only | Add separate database readiness probe |
| Fresh schema and durable SQLite records | 2 | PASS | `backend/app/models/complaint.py`, `core/database.py` | Inspected seven tables, disposed engine and restarted app lifespan | New complaint persisted with reopened status | Test upgrades separately |
| Referential integrity on SQLite | 2 | FAIL | `backend/app/core/database.py` | Queried PRAGMA foreign_keys on application engine | Returned 0 | Enable per connection and validate existing data separately |
| PostgreSQL driver available | 2 | FAIL | `backend/requirements.txt`, `core/database.py` | Instantiated SQLAlchemy PostgreSQL dialect without connecting | Missing psycopg in environment. Neither main driver declared | Declare and lock a compatible driver |
| Supabase schema, migration and production CRUD | 2 | NOT TESTED | `backend/migrations/001–003`, `backend/app/models/complaint.py` | Compared SQL and ORM. No PostgreSQL instance or running Docker daemon | UUID vs String identifiers need integration checks. Migration 003 replaces acknowledged status without backfill. Seed profiles have no local password hashes | Test migration on empty and legacy staging databases and provision staff identity |
| Authenticated department directory and admin creation | 2 | PASS | `GET and POST /departments` | List 200, guest 401, citizen create 403, admin create 201, duplicate 409 | Direct department routes enforced roles | Test indirect writes separately |
| Complaint create, list, detail and updates | 2 | PASS | `POST and GET /complaints`, `GET /complaints/{id}`, `PATCH /complaints/{id}/status` | Created a fresh record and read it through independent requests after changes | Lifecycle operations persisted. No general edit or delete contract documented | Define retention and correction policy before adding delete |
| Backend field validation and useful errors | 2 | PARTIAL | `backend/app/schemas/complaint.py`, `routers/auth.py` | Out-of-range latitude 422, bad date 400, unknown ID 404, duplicate email 409 | Malformed email, blank name and whitespace-only title/address accepted with 201 | Normalize before validating and enforce email syntax |
| Image intake and storage | 2 | PARTIAL | `POST /ai/analyze-image`, `POST /complaints`, `POST /complaints/{id}/evidence` | Rejected corrupt, non-image and over-8-MiB analysis files. Read back inline PNG | Arbitrary external URL accepted as media, body read before size check, no pixel cap in app | Allow trusted storage only and bound request, raster formats and dimensions |

### 3. Authentication and citizen services

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Citizen signup, sign-in, identity and desktop sign-out | 3 | PASS | `pages/SignupPage.tsx`, `pages/LoginPage.tsx`, `POST /auth/signup`, `POST /auth/login`, `GET /auth/me` | Registered via UI, signed out, signed back in, compared API identity | Duplicate signup blocked. Attempted staff signup yielded citizen in suite | Retain server role enforcement |
| Credential and session rejection | 3 | PASS | `backend/app/core/security.py`, `GET /auth/me` | Wrong password, absent and expired token returned 401. Checked stored password differed from input | Basic rejection worked | Add abuse controls and session refresh tests |
| Password recovery | 3 | FAIL | `pages/ForgotPasswordPage.tsx`, `lib/auth.tsx` | Submitted address and observed zero API calls | Timer displays simulated success. No reset endpoint | Implement expiring single-use reset and delivery |
| Citizen-specific dashboard API | 3 | PASS | `GET /dashboard/citizen` | New account had zero records, then one after submission | Correct owner counts | Use this API for personal totals |
| Citizen dashboard in browser | 3 | PARTIAL | `pages/CitizenDashboard.tsx:35` | New user saw eight community markers. Checked retry and totals | Uses citywide listing instead of personal API. Scope unclear | Label community metrics and add personal summary |
| My Complaints ownership | 3 | FAIL | `pages/MyComplaintsPage.tsx:38`, `lib/api.ts` | Fresh signup with zero own records showed eight in table | No mine_only filter. Anonymous mine_only returned all nine during API probe | Authenticate history and filter by owner server-side |
| History search, view switching and details | 3 | PASS | `pages/MyComplaintsPage.tsx` | Cards to table, Enter search for one reference, Details to tracking | Controls worked independently of incorrect scope | Retest with owned records |
| Report form, file compression and submission | 3 | PASS | `pages/ReportIssuePage.tsx:45,244` | Blocked text file and short title. Selected PNG, moved pin, submitted and read back photo | Created 201 with changed pin and JPEG data URL | Wait for compression before enabling submit |
| Contact fields affect submission | 3 | FAIL | `pages/ReportIssuePage.tsx:244,631` | Entered alternate contact and traced submitted fields and schema | Optional name and contact are discarded | Remove unused inputs or implement consented contact handling |
| Track by reference and inspect history | 3 | PASS | `pages/TrackComplaintPage.tsx`, `GET /complaints/track/{reference_id}` | Auto-tracked new ticket, tried missing reference, clicked sample lookup and viewed timeline | Same-reference status remained stale until reload | Add refresh control |
| Endorse an issue | 3 | PARTIAL | `POST /complaints/{id}/upvote` | Two consecutive anonymous votes changed count from 1 to 3 | No one-vote rule or abuse control | Require identity and unique voter record |
| Camera and voice capture on devices | 3 | NOT TESTED | `pages/ReportIssuePage.tsx:127,349` | Examined capture and SpeechRecognition hooks. Used file input only | No physical camera, speech or permission round trip tested | Test Android and iOS with denied and granted permissions |

### 4. AI-assisted reporting

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Live Gemini image understanding | 4 | NOT TESTED | `backend/app/services/ai_service.py:286`, `POST /ai/analyze-image` | Checked health and upload provenance. SDK success in suite is mocked | Demo mode, no Gemini key. No live request or accuracy evaluation | Test with consented labelled issue photos and a live staging key |
| Civic classification | 4 | PARTIAL | `services/ai_service.py:212,355` | Ran fallback with a named PNG and mocked structured response test | Fallback uses hint, filename or byte hash. No visual classification demonstrated | Evaluate all categories and unrelated photos using live model |
| Generated descriptions in English, Hindi and Marathi | 4 | PARTIAL | `services/ai_service.py`, `pages/ReportIssuePage.tsx` | Requested all three languages and checked draft output and Devanagari | Templates and form fill worked. Generation and translation quality unverified | Review live drafts with native speakers |
| Honest fallback in report form | 4 | PASS | `pages/ReportIssuePage.tsx:297`, `POST /ai/analyze-image` | Inspected API source and fallback badge in Chromium | Fallback explicitly marked on report page | Keep provenance on saved tickets |
| Preserve highest-priority hazard | 4 | FAIL | `services/urgency_service.py:17`, `POST /complaints` | Four single-rule tests passed. Combined minor garbage and exposed wiring | Critical floor became Medium 45. Direct submit also accepted High with score 12 | Apply hazard floors last and validate final submitted priority |
| Category to department routing | 4 | FAIL | `services/ai_service.py:17`, `routers/complaints.py`, `pages/ReportIssuePage.tsx:543` | Changed pothole to water leakage before submit. Tested a custom department through citizen create | Water routed to Roads. Citizen input created a new department | Derive department from final category on server |
| Duplicate detection and persistent links | 4 | PASS | `POST /ai/check-duplicates`, `services/duplicate_service.py` | Compared near/far, category, radius and same PNG. Ran persisted-links test | Real rule-based matching. Same-image score 1.0. No ML service involved | Evaluate precision and recall on varied cases |
| Chat reference lookup | 4 | PASS | `components/chat/CivicAIChatWidget.tsx`, `POST /ai/chat` | Queried fresh reference by API and quick prompt via UI | Fallback reads database for status | Keep response scoped to public fields |
| AI chat rewrite and translation | 4 | PARTIAL | `services/chat_service.py:58,136` | Ran Marathi rewrite unit test and chat fallback | Template wraps original text. Live model translation untested | Check translation fidelity using staging |
| Provider outages and retries | 4 | PARTIAL | `services/ai_service.py:308`, `services/chat_service.py:158` | Mocked quota, SDK construction and provider error. Generic error attempted three calls | Quota fallback worked. Constructor failures returned 500. Raw provider diagnostic returned in fallback | Catch initialization, sanitize errors and cap total latency |

### 5. Geospatial features

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Pin picker and manual fallback | 5 | PASS | `components/map/LocationPickerMap.tsx`, `pages/ReportIssuePage.tsx` | Clicked Leaflet map, observed changed stored coordinate and manual address | Form starts at a fixed example address, ward and Delhi pin | Require confirmation of defaults |
| GPS consent handling in browser | 5 | PASS | `components/map/LocationPickerMap.tsx` | Denied permission then granted emulated location. Input changed to 28.61 | Browser handling worked. Device accuracy not measured | Test on HTTPS and real devices |
| Public map, category, severity and date filtering | 5 | PASS | `pages/MapViewPage.tsx`, `GET /complaints` | Network-enabled map rendered. High filter changed 8 to 4 markers, future date to 0, reset to 8. Suite exercised category | External tiles need network | Offer offline or unavailable-tile notice |
| Nearby complaints, marker popup and radius | 5 | PASS | `GET /complaints/nearby`, `pages/MapViewPage.tsx` | Opened popup, changed radius, tested distance order and category filter | Results returned and updated | Make fetch failures distinguishable from empty results |
| Duplicate radius selection | 5 | PASS | `services/duplicate_service.py`, `pages/ReportIssuePage.tsx:518` | Ran 80 m and 300 m suite checks and browser Check Duplicates | Radius changes candidates. Persistence uses fixed 400 m | Document scan versus saved radius |
| Location privacy across map and related endpoints | 5 | FAIL | `routers/complaints.py:106,278`, `services/duplicate_service.py` | Compared owner and public results for new record | Markers marked obfuscated, yet exact address returned by detail, nearby and duplicates. Distance to private pin returned as 0.0 m | Compute public distances from coarse coordinates, omit exact addresses and free text |
| Officer map and directions | 5 | PARTIAL | `pages/OfficerDashboardPage.tsx:332,497` | Opened map for assigned queue. Counted seven markers and one directions link | External navigation and physical route unverified | Test directions on a mobile device |

### 6. Municipal workflow

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Admin sign-in, complaint list and monitoring | 6 | PASS | `pages/AdminAnalyticsPage.tsx`, `GET /dashboard/admin` | Signed in, located fresh report, checked two workload entries and four overdue cases in API run | Worked with SQLite and local staff accounts | Provision real staff separately |
| Assign department and officer | 6 | PASS | `PATCH /complaints/{id}/assign`, `pages/AdminAnalyticsPage.tsx:615` | Changed department, assigned officer, confirmed status and queue membership | Cross-department assignment allowed | Decide whether department alignment is required |
| Unassign selected officer | 6 | FAIL | `pages/AdminAnalyticsPage.tsx:108`, `routers/complaints.py` | Selected Unassigned after assignment | 200 response retained prior officer. Empty values omitted | Differentiate omitted fields from explicit clearing |
| Officer login and assigned queue | 6 | PASS | `pages/OfficerDashboardPage.tsx`, `GET /dashboard/officer` | Signed in via UI, checked new ticket in assigned queue and absent in other queue | Queue endpoint filtered correctly | Apply same rule to every read path |
| Accept, start work, update notes | 6 | PASS | `PATCH /complaints/{id}/status` | Accepted to under_review, saved in_progress and internal note. Citizen could not see note | Normal transitions persisted | Keep regression test |
| Photo evidence and resolution | 6 | PASS | `POST /complaints/{id}/evidence`, `PATCH /complaints/{id}/status` | Tested separate API upload and browser inline photo. Missing evidence blocked. Resolved and read proof as owner | Pending verification and proof present | Record provenance per resolution attempt |
| Rejection and resolution justification | 6 | PARTIAL | `routers/complaints.py`, `pages/OfficerDashboardPage.tsx` | Ran rejection reason validation and attempted resolution without proof | No complete rejection cycle tested. Alternative justification is checked but never stored | Persist reason and require new proof or waiver after dispute |
| Resolution verification lifecycle | 6 | FAIL | `POST /complaints/{id}/verify-resolution` | Verified resolved ticket as citizen and admin. Wrong roles denied. Also confirmed submitted ticket | Premature verification returned 200. No admin verify control located | Require resolved status and expose authorized review |
| Notification creation and read controls | 6 | PASS | `GET /notifications`, `PATCH /notifications/{id}/read`, `POST /notifications/read-all` | Observed four matching messages. Other user read 404. Single and bulk read persisted. Opened bell in UI | Only bulk read wired in UI | Add single-message affordance |
| Real-time notification delivery | 6 | FAIL | `components/layout/AppShell.tsx:37,180` | Left citizen page open while staff changed status | Bell stayed empty until opened. Requests only on mount/open | Poll with cleanup or push changes |
| Owner reopen and reassignment | 6 | PASS | `POST /complaints/{id}/reopen`, `pages/TrackComplaintPage.tsx:72` | Reopened from browser, read reopened and disputed. Other citizen 403. Suite reassigned | Reopened state survived DB reconnection | Test repeated dispute cycles |

### 7. Analytics and export

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Counts by status, category, severity and origin | 7 | PASS | `GET /analytics`, `routers/dashboards.py:52` | Checked eight seeds then one submission. Compared totals, severity counts and filtered reports | API distinguishes seed IDs from new submissions | Avoid presenting test submissions as production activity |
| Trend and distribution charts | 7 | PASS | `pages/AdminAnalyticsPage.tsx`, `routers/dashboards.py` | Five Recharts wrappers, monthly toggle changed tick. Tests checked 7 days and 6 months | Windows anchored to today | Define behavior for historical date ranges |
| Hotspots and ward counts | 7 | PASS | `GET /analytics`, `pages/AdminAnalyticsPage.tsx:497` | Checked nonempty hotspot data and five rendered map markers after new submission | Ward means, not density clustering | Label as ward centroids |
| Department KPIs and time calculations | 7 | PARTIAL | `routers/dashboards.py`, `services/analytics_intelligence_service.py` | Reviewed returned department metrics and timing arithmetic | Resolution duration floored at 0.5 h. High and Critical combined. Prior period includes all older records | Calculate actual duration and consistent comparison periods |
| Filtered analytics and operations | 7 | PARTIAL | `pages/AdminAnalyticsPage.tsx:79`, `GET /analytics` | Water category yielded one row and insufficient-data message. Reset restored eight | Four requests per change, dashboard workload/SLA remains unfiltered | Label global panels or filter consistently |
| Deterministic insights and sample guardrail | 7 | PASS | `GET /analytics/insights`, `services/analytics_intelligence_service.py:14` | Full response used deterministic_db. Narrow category produced no insights | Guardrail worked below three records | Preserve source label |
| Live AI executive summary | 7 | NOT TESTED | `services/analytics_intelligence_service.py:178` | Inspected integration and runtime provenance | No Gemini call with actual credentials. Generated claims not independently checked | Verify model output against database aggregates |
| CSV download, filters and formula escaping | 7 | PASS | `GET /analytics/export`, `routers/analytics.py` | Downloaded via browser, located fresh reference, tested include/exclude category and suite formula case | Admin CSV worked. Separate officer authorization issue below | Extend spreadsheet edge-case tests |

### 8. QA, security and deployment

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Automated regression suite | 8 | PASS | `backend/tests/test_*.py` | 27 existing tests passed in 10.55 s in isolated working directory | Tests use SQLite and some mocked responses | Add non-demo and browser CI |
| Tracked-file secret hygiene within scanned patterns | 8 | PASS | `.gitignore`, `backend/.env`, `frontend/.env` | Checked ignored paths and scanned 80 tracked files for common key formats, inspected built variable names | No recognized live keys found. Limited scan excludes history and unknown formats | Use CI secret scanning |
| Production configuration isolation | 8 | FAIL | `core/config.py`, `lib/auth.tsx`, `pages/LoginPage.tsx` | Tested production settings guard and built with VITE_DEMO_MODE=false | Accepted production demo mode, missing DB and default app signing key when Supabase key set. Demo identities still shipped | Fail closed and gate demo-only UI/data |
| JWT trust and session controls | 8 | PARTIAL | `core/security.py`, `lib/auth.tsx`, `lib/api.ts` | Verified expiry and rejection. Reviewed decoder and provisioning | Multiple accepted keys, audience disabled, editable role metadata, localStorage and no automatic 401 reset | Enforce issuer, audience, expiry and server-owned roles. Harden storage |
| Private complaint data minimization | 8 | FAIL | `GET /complaints`, `GET /complaints/{id}`, `GET /complaints/track/{reference_id}` | Checked unauthenticated and second-citizen reads | Name and ID masked but address, text, photos, proof, AI detail, comments and reopen reason visible | Use public allowlist. Check search, chat, duplicate and vote responses too |
| Officer read and export scope | 8 | FAIL | `routers/complaints.py`, `GET /analytics/export` | Other officer absent from assigned queue could still read detail and CSV | Citizen name, exact location and private notes in detail. CSV included address | Restrict private reads and exports to authorized rows |
| Role checks for protected mutations | 8 | PASS | `routers/complaints.py`, `routers/dashboards.py`, `routers/notifications.py` | Guest staff APIs 401. Citizens denied analytics/assignment. Unassigned status and evidence 403 | Tested direct checks worked | Cover secondary paths and owner-only APIs |
| Database security policies in Supabase | 8 | NOT TESTED | `backend/migrations/001_initial_schema.sql` | Static policy review only. No live auth.uid() sessions | Own-profile update lacks column restrictions. Officer inserts lack assignment checks. Grants and DB role unknown | Restrict grants, test under real RLS identities and direct API role |
| CORS and basic headers | 8 | PASS | `backend/app/main.py` | Allowed preflight 200, unrelated origin 400. Suite checked nosniff and frame denial | Basic controls worked | Constrain deployment origins |
| Sensitive error handling | 8 | FAIL | `backend/app/main.py`, `services/ai_service.py`, `lib/api.ts` | Checked 422 response with disposable invalid password and simulated provider error | Validation detail echoed submitted value. Provider error text reached client | Drop raw inputs and upstream diagnostics |
| Client bundle and dependencies | 8 | PARTIAL | `frontend/package-lock.json`, `backend/requirements.txt` | All declared client runtime packages referenced. pip check clean. npm audit reported 1 high and 1 moderate package | Router findings require assessment. Admin JS 517.01 kB minified, 146.22 kB gzip | Plan tested router upgrade and split charts |
| API performance and page rendering | 8 | PARTIAL | `routers/dashboards.py`, `routers/complaints.py`, `pages/AdminAnalyticsPage.tsx` | Compared 8 and 108 complaints. Checked network-enabled console and request counts | Officer dashboard 336 statements at 108. Inline data and full-list results. No React profiler trace | Use eager loading, pagination, smaller list DTOs and profiling |
| Hosted readiness and real device reliability | 8 | NOT TESTED | `README.md deployment`, `docs/architecture.md` | Local Chromium, FastAPI and SQLite only | No staging deployment, TLS, backup restore, concurrent traffic or physical mobile run | Complete release gates before public use |

## Test coverage and limits

- **Backend** — Python 3.14.7, FastAPI TestClient, independent temporary DBs and Uvicorn loopback. Compared executed method/path pairs with OpenAPI. All **30/30** operations reached, including root and health. Coverage describes requests made, not universal correctness. The API has no general-purpose complaint delete, account recovery or profile edit endpoint. These are not silently counted as implemented.
- **Frontend** — Node 22.23.2, React 18, Vite 6.4.6, Playwright 1.49.1, headless Chromium 131. Separate sessions for each role. Navigated `/`, `/login`, `/signup`, `/forgot-password`, `/dashboard`, `/my-complaints`, `/report`, `/track`, `/map`, `/officer`, `/analytics`. Checked the history alias, unknown path and role gates. No browser exceptions or warning/error console messages recorded on the network-enabled full run. Google Fonts, Leaflet CSS and OSM tiles returned 200. Some tile requests were canceled on navigation. Offline run reported blocked external resources. Only Chromium was covered. No claim of full keyboard, screen reader, every button permutation or React render profiling coverage.
- **AI** — The three SDK paths call Gemini only when demo mode is off and a server key is available. Analysis defaults to filename, hint, hash and templates. Urgency uses English keyword rules. Duplicate detection uses Haversine distance, category, text, time and average image hash. Insights use SQL-backed totals and deterministic summaries in this run. Existing SDK success and quota tests use mocks. Additional failure injection exposed initialization errors. No generated accuracy, live latency, real speech or translation score is claimed.
- **Demonstration content** — Fixed landing benchmarks and preview, sample tracking IDs and chat prompts, fixed report location, demo identities, eight seeded complaints and an illustrative SVG resolution image. Recovery is a timer. The README advertises real-time notifications but the shell fetches on mount and open. The architecture guide says React 19 while the lockfile uses React 18. The ID prefix used for analytics origin identifies seeds, not real-world impact.
- **Security** — Defensive checks used only local test records and normal role operations. No production probing or secrets copied into this report. Secret pattern checks are limited. Restrict public AI spending and upload traffic, reject untrusted media and enforce limits before reading large bodies. Review [OWASP uploads](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) and [browser storage](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html). Check that public tracking can never disclose citizen-entered personal text or EXIF metadata.
- **Dependencies** — npm audit reported two affected package entries across both full and runtime-only audits. The suggested automatic fix crosses a major version. No application exploit was attempted. Review [router navigation](https://github.com/advisories/GHSA-wrjc-x8rr-h8h6), [SSR hydration](https://github.com/advisories/GHSA-337j-9hxr-rhxg), [redirect handling](https://github.com/advisories/GHSA-7m2v-44vx-v55w) and [route matching](https://github.com/advisories/GHSA-x8j4-g9rr-8j87) against actual usage. This is a client-side SPA. A dependency finding alone does not establish reachability. pip check tests dependency consistency, not advisories.

### Local performance sample

Median of three measured requests after one warm-up per operation, in-process TestClient, admin authorization, temporary SQLite. Added 100 small, synthetic assigned records to the eight seeds to measure scaling. The second set had no large images. SQL counts come from SQLAlchemy events. These are local samples, not production latency guarantees.

| GET path | 8 records ms | 108 records ms | SQL calls at 8 → 108 | Response at 108, bytes |
|---|---:|---:|---:|---:|
| /complaints | 22.4 | 31.1 | 2 → 2 | 115048 |
| /complaints/nearby | 20.0 | 27.6 | 2 → 2 | 43274 |
| /dashboard/admin | 56.7 | 151.5 | 32 → 95 | 38932 |
| /dashboard/officer | 57.3 | 380.3 | 36 → 336 | 115161 |
| /analytics | 20.4 | 17.7 | 3 → 3 | 3626 |
| /analytics/insights | 16.0 | 28.0 | 4 → 4 | 1303 |
| /analytics/export | 18.8 | 27.6 | 2 → 2 | 21544 |

The officer route in this benchmark ran as admin to expose all records. A normal officer's scope depends on assignments. Optimize repeated relationship loads first. Limit result sizes, avoid repeating full images and histories on lists and defer chart code. One filter change fetched summary, insights, complaints and admin dashboard. Throttle and cancel outdated work. Confirm render counts with a React profiler before adding memoization.

## Run a local demonstration safely

Open two PowerShell terminals at the project root. The commands assume Python, Node and npm on PATH. The backend starts from an isolated local folder. It never opens the incompatible `backend/civicai_demo.db`. Reuse the same folder to keep demo records between restarts. This run intentionally uses demo mode and generates a transient local signing key. Sign in again after restarting.

**Terminal 1**

```powershell
$root = (Get-Location).Path
if (-not (Test-Path .\backend\.venv\Scripts\python.exe)) { python -m venv .\backend\.venv }
$python = Join-Path $root 'backend\.venv\Scripts\python.exe'
& $python -m pip install -r .\backend\requirements.txt
$env:PYTHONPATH = Join-Path $root 'backend'
$env:APP_ENV = 'development'
$env:DEMO_MODE = 'true'
$env:APP_JWT_SECRET = & $python -c "import secrets; print(secrets.token_urlsafe(48))"
$env:CORS_ORIGINS = 'http://127.0.0.1:5173,http://localhost:5173'
$demo = Join-Path $env:LOCALAPPDATA 'CivicAI\local-demo-v1'
New-Item -ItemType Directory -Force -Path $demo | Out-Null
Set-Location $demo
& $python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Terminal 2**

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/v1/health
Set-Location .\frontend
$env:VITE_API_BASE_URL = 'http://127.0.0.1:8000/api/v1'
$env:VITE_DEMO_MODE = 'true'
npm.cmd ci
npm.cmd run build
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open [CivicAI](http://127.0.0.1:5173) and [API docs](http://127.0.0.1:8000/docs). The health response should indicate demo AI and SQLite. Use the visible demo staff buttons. For a repeatable backend test from the repository root, use a separate working directory because the app startup hook opens a database even when request dependencies are overridden.

```powershell
$root = (Get-Location).Path
$python = Join-Path $root 'backend\.venv\Scripts\python.exe'
$env:PYTHONPATH = Join-Path $root 'backend'
$env:DEMO_MODE = 'true'
$env:APP_ENV = 'development'
$tests = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid().ToString()))
Copy-Item -Recurse .\backend\tests -Destination $tests.FullName
Push-Location $tests.FullName
try { & $python -m pytest tests -q -p no:cacheprovider --basetemp .\fixtures } finally { Pop-Location }
```

## Five-minute judging run

Use three separate browser profiles to keep logins separate. Prepare two non-sensitive photos. Use an isolated local database. Show the new reference throughout.

| Time | Demonstration |
|---|---|
| 0:00–1:00 | Sign up as a citizen, select a road photo, give context and run analysis. Point out the fallback label. Describe the configured Gemini path without claiming a live call. |
| 1:00–1:45 | Set the address, ward and pin deliberately. Check duplicates. Explain the similarity signals. Submit a distinct issue and copy its number. Show the map without making privacy guarantees. |
| 1:45–2:40 | In the admin profile open Analytics, find the same ticket, choose Roads and the demo roads officer. Show workload and SLA. |
| 2:40–3:50 | Open the officer queue and map. Accept, add a public progress note and internal note, save In Progress, upload proof and resolve. Point out pending verification. |
| 3:50–4:30 | Return to the citizen profile. Open the bell, reload the tracking page, show proof and reopen with a reason. |
| 4:30–5:00 | Refresh admin analytics. Show the changed status, seed count and deterministic summary. Export the CSV and locate the reference. |

**Judge's assessment.** The strongest evidence is one newly created case carried through all three roles with a persisted dispute. The weak claims are live AI, privacy, real-time delivery and production readiness. Do not use real resident data in this demo.

## Release gates

Before any public pilot, verify every public response with two citizens and two officers, migrate a backup safely, provision real staff identities, run RLS and PostgreSQL tests, lock and review dependencies, test rate and upload limits, and verify live AI behavior with consented inputs. Exercise backups, HTTPS, SPA deep links, secret rotation, monitoring, concurrent changes, accessibility and physical devices. Keep the demo database isolated.
