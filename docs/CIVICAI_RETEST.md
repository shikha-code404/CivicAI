# CivicAI audit and retest

**15 December 2026 · Local demo ready with limitations · Public deployment on hold**

**49 of 80 checks passed (61.25%)** after targeted fixes. The [pre-fix audit at ef6277c](CIVICAI_AUDIT.md) had 39 passes (48.75%). Ten previously failed checks now pass. Two more moved from FAIL to PARTIAL. The remaining **20 partial, 5 failed and 6 untested** checks include live AI, Supabase, recovery, real-time updates and mobile-device coverage.

**How to read the numbers.** The project files contain no standalone numbered brief. I used the README, architecture guide, migrations, tests, UI promises, Git history and audit request. Sections 1–4 are inferred from a single combined implementation commit. Sections 5–8 follow the subsequent geography, workflow, analytics and QA commits. See the [baseline method](CIVICAI_AUDIT.md#what-this-score-measures). Verified completion is the percentage of these 80 equally weighted checks that passed an execution test. Partial and untested work receives no points. This measure does not establish completeness against missing original text.

## Section results

| Section | Before | Current | PASS | PARTIAL | FAIL | NOT TESTED | Total |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1. Application shell and frontend | 55.6% | 55.6% | 5 | 3 | 1 | 0 | 9 |
| 2. API, data model and persistence | 40.0% | 60.0% | 6 | 3 | 0 | 1 | 10 |
| 3. Authentication and citizen services | 50.0% | 58.3% | 7 | 2 | 2 | 1 | 12 |
| 4. AI-assisted reporting | 30.0% | 50.0% | 5 | 4 | 0 | 1 | 10 |
| 5. Geospatial features | 71.4% | 85.7% | 6 | 1 | 0 | 0 | 7 |
| 6. Municipal workflow | 63.6% | 63.6% | 7 | 2 | 2 | 0 | 11 |
| 7. Analytics and export | 62.5% | 62.5% | 5 | 2 | 0 | 1 | 8 |
| 8. QA, security and deployment | 30.8% | 61.5% | 8 | 3 | 0 | 2 | 13 |
| Overall | 48.8% | 61.3% | 49 | 20 | 5 | 6 | 80 |

## What changed and what still blocks release

- **Privacy and ownership.** Public views previously exposed address, description, media and reopening details. Unassigned officers could see private notes and export other cases. Public views now show a category-based title, coarse location and generic timeline. Owners and authorized staff retain detail. My Complaints now requires a session and requests owned records. Staff analytics, insights and export are scoped by assignment for officers. These changes were tested locally. Database-level enforcement still requires staging.
- **Triage and resolution.** A lower-priority waste rule had overridden a Critical electrical indicator. Critical now wins in that case. The server reconciles priority and SLA at submission and uses the final category for department routing. Verification rejects unresolved cases. Admin unassignment, separate evidence histories and recording alternative justifications remain open.
- **Access and uploads.** Production guards reject demo mode, missing PostgreSQL configuration and unsafe app key settings. The local and provider JWT checks use separate issuers and audiences. Editable user metadata no longer grants staff roles. **Sign in again after the update.** Earlier tokens lack the new claims. Configured provider support requires the server URL and compatible HS256 key. Client session storage, request throttling, direct database permissions and media storage policies still need review. New external links are restricted to the configured HTTPS Supabase storage object path. Existing records were left unchanged.
- **Local setup.** Restored missing frontend packages without changing the lockfile. Corrected unversioned loopback API bases. Legacy SQLite files missing the complaint number column now trigger a warning and a separate `civicai_demo_v1.db` in demo mode. The old file remains untouched and its records do not automatically appear in the new database. The isolated runbook below avoids that directory entirely. The original environment had SQLAlchemy 2.1.10 outside the declared range. Fresh installation used 2.0.59 with psycopg 3.3.10. PostgreSQL dialect construction succeeded without a connection. No database migration ran.
- **Remaining security risks.** Validate profile column grants, assignment checks on evidence and update inserts, RLS identity propagation and staff provisioning under real roles before a pilot. See [Supabase authorization guidance](https://supabase.com/docs/guides/database/postgres/row-level-security) and [JWT best practices](https://www.rfc-editor.org/rfc/rfc8725.html). Dependency advisories and external service checks are listed in the [baseline evidence](CIVICAI_AUDIT.md#test-coverage-and-limits). Avoid using real resident information in the demo.

## Evidence from the retest

- Both the installed environment and fresh Python environment passed **31 tests**, including four new regression tests. The clean run took 26.95 s. Both demo and non-demo Vite builds succeeded. The non-demo bundle no longer contained the demo admin identifier. The admin chunk still triggered a size warning at 517.01 kB.
- A separate API exercise reached **30 of 30 OpenAPI operations** including root. It used a new case, **CIV-2026-5479**, received four matching messages, and retrieved the reopened record after reconnecting. Guest and unrelated-user views omitted test details. The API still accepted whitespace-only complaint fields. An operation counted as reached can have failing behavior.
- The network-enabled Chromium retest used **CIV-2026-1604** in separate citizen, admin and officer sessions. The citizen signed up, signed out and in, saw an empty history, uploaded a test file, moved the pin, changed category, submitted and tracked. The admin changed the department, assigned the ticket, inspected five charts and exported a CSV containing it. The officer opened the field map, accepted the case, updated notes, encountered the missing-proof guard, attached a separate image and resolved it. The citizen opened the bell, read messages, refreshed tracking, saw proof without internal notes, reopened the case and signed out on mobile.
- No page exceptions or warning/error console messages in that run. Fonts, Leaflet and map tiles returned 200. Rechecked all 11 pages at 375×812, 768×1024 and 1440×900 with no document overflow. The 320-pixel notification panel now fits. These were desktop browser viewports, with emulated GPS and image fixtures for upload only. The final public officer/actor placeholder wording changed after this browser run and was covered by the final backend suite.
- Live model accuracy, translation quality, true push delivery, PostgreSQL, direct RLS checks, production secrets, physical hardware, cross-browser behavior, assistive technology and deployment remain outside verified coverage. The [performance measurements](CIVICAI_AUDIT.md#local-performance-sample) are pre-fix samples. No latency improvement is claimed.
- **Judging recommendation.** Demonstrate the new ticket across roles and show the evidence, dispute and downloaded CSV. Identify the AI fallback, sample figures and seed records explicitly. The five failed items are the live landing preview, password recovery, contact-field persistence, officer unassignment and real-time alerts. The preview now clearly says sample. It remains a static illustration.

## Requirement matrix

Paths beginning with `pages/`, `components/` or `lib/` are relative to `frontend/src/`. Paths beginning with `core/`, `routers/` or `services/` are relative to `backend/app/`. API routes use `/api/v1` except root. Line references are baseline locators. Use the named handlers after edits. Rows retain baseline results unless a retest established a change.

### 1. Application shell and frontend

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Build from locked dependencies | 1 | PASS | `frontend/package.json`, `package-lock.json` | Clean npm ci and npm run build in isolation | TypeScript and Vite passed. Local installation lacked Recharts | Restore locked modules before starting |
| Landing page and navigation | 1 | PASS | `pages/LandingPage.tsx`, `App.tsx` | Loaded landing, checked both fragment targets and clicked Live Map | Reached map | Keep navigation test |
| Genuine live triage preview | 1 | FAIL | `pages/LandingPage.tsx:92,207` | Changed landing copy to Sample AI Triage Preview and rebuilt | The 94% card and benchmark figures remain static examples | Keep them labelled as examples. Add a real upload only if a live preview is required |
| Workspace routing and redirects | 1 | PASS | `App.tsx` | Navigated all 11 pages, /history, unknown path and two staff routes as citizen | Expected destinations and redirects | Keep role redirect tests |
| Page fit on three viewport sizes | 1 | PASS | `App.tsx`, `components/layout/AppShell.tsx` | Measured all 11 pages at 375×812, 768×1024 and 1440×900 | No document-level horizontal overflow in these 33 checks | Keep smaller-screen control tests separate |
| Mobile navigation and account controls | 1 | PARTIAL | `components/layout/AppShell.tsx:118,253`, `components/chat/CivicAIChatWidget.tsx` | Signed out via the 375 px menu. Checked bell at 320 px | Mobile logout now works. Left edge moved from −14 px to +18 px. Chat can still overlap content | Reserve room for the floating assistant |
| Multilingual interface | 1 | PARTIAL | `lib/i18n.tsx`, `pages/ReportIssuePage.tsx` | Switched to Hindi and inspected report | Navigation translated while form remained English | Move page copy into locale dictionaries |
| Loading, error and retry feedback | 1 | PASS | `components/ui/StateFeedback.tsx`, `pages/CitizenDashboard.tsx` | Delayed and aborted one listing request. Used Try again after the error | Loading and error displayed, totals recovered | Extend pattern to silent catches |
| Accessible, consistent interactions | 1 | PARTIAL | `components/ui/Input.tsx`, `pages/MyComplaintsPage.tsx:125`, `pages/ReportIssuePage.tsx:307` | Exercised labelled fields and Enter search. Reviewed upload and icon controls | Several controls lack accessible names. Clickable upload div lacks keyboard behavior | Use semantic buttons and accessible labels, audit focus order |

### 2. API, data model and persistence

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Local startup with existing configuration | 2 | PARTIAL | `backend/app/core/database.py`, `frontend/.env`, `lib/api.ts`, `core/config.py` | Tested schema-only replica after fallback, login via loopback /api configuration and npm ls | Legacy file preserved. Health 200 from sibling DB. Original records not migrated or tested | Use runbook below. Back up and map legacy fields before any import |
| API discovery and health | 2 | PASS | `GET /`, `GET /health`, `backend/app/main.py` | Both returned 200 and OpenAPI matched exercised routes | Health reports configuration only | Add separate database readiness probe |
| Fresh schema and durable SQLite records | 2 | PASS | `backend/app/models/complaint.py`, `core/database.py` | Inspected seven tables, disposed engine and restarted app lifespan | New complaint persisted with reopened status | Test upgrades separately |
| Referential integrity on SQLite | 2 | PASS | `backend/app/core/database.py` | Read PRAGMA foreign_keys = 1 from the application engine. Ran seeded workflows and reopened database | Application connection enforces foreign keys. Existing data not retroactively checked | Test foreign_key_check on a backup before migration |
| PostgreSQL driver available | 2 | PASS | `backend/requirements.txt`, `core/database.py` | Installed requirements in a new venv. Built a PostgreSQL engine using Settings.effective_database_url and confirmed psycopg | Driver loads without connecting. Direct SQLAlchemy 2.0 calls outside app with unqualified PostgreSQL URLs default to absent psycopg2 | Use postgresql+psycopg URLs and perform staging CRUD tests |
| Supabase schema, migration and production CRUD | 2 | NOT TESTED | `backend/migrations/001–003`, `backend/app/models/complaint.py` | Compared SQL and ORM. No PostgreSQL instance or running Docker daemon | UUID vs String identifiers need integration checks. Migration 003 replaces acknowledged status without backfill. Seed profiles have no local password hashes | Test migration on empty and legacy staging databases and provision staff identity |
| Authenticated department directory and admin creation | 2 | PASS | `GET and POST /departments` | List 200, guest 401, citizen create 403, admin create 201, duplicate 409 | Direct department routes enforced roles | Test indirect writes separately |
| Complaint create, list, detail and updates | 2 | PASS | `POST and GET /complaints`, `GET /complaints/{id}`, `PATCH /complaints/{id}/status` | Created a fresh record and read it through independent requests after changes | Lifecycle operations persisted. No general edit or delete contract documented | Define retention and correction policy before adding delete |
| Backend field validation and useful errors | 2 | PARTIAL | `backend/app/schemas/complaint.py`, `routers/auth.py` | Out-of-range latitude 422, bad date 400, unknown ID 404, duplicate email 409 | Malformed email, blank name and whitespace-only title/address accepted with 201 | Normalize before validating and enforce email syntax |
| Image intake and storage | 2 | PARTIAL | `POST /ai/analyze-image`, `POST /complaints`, `POST /complaints/{id}/evidence`, `services/upload_service.py` | Approved PNG and browser JPEG. Rejected mismatched MIME, unrelated external URL and malformed images. Over-8-MiB analysis returned 400 | New uploads limited to PNG/JPEG/WebP up to 25 MP or configured Supabase object URLs. No proxy body limit or live storage test | Set request limits, storage policies, metadata stripping and retention |

### 3. Authentication and citizen services

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Citizen signup, sign-in, identity and desktop sign-out | 3 | PASS | `pages/SignupPage.tsx`, `pages/LoginPage.tsx`, `POST /auth/signup`, `POST /auth/login`, `GET /auth/me` | Registered via UI, signed out, signed back in, compared API identity | Duplicate signup blocked. Attempted staff signup yielded citizen in suite | Retain server role enforcement |
| Credential and session rejection | 3 | PASS | `backend/app/core/security.py`, `GET /auth/me` | Wrong password, absent and expired token returned 401. Checked stored password differed from input | Basic rejection worked | Add abuse controls and session refresh tests |
| Password recovery | 3 | FAIL | `pages/ForgotPasswordPage.tsx`, `lib/auth.tsx` | Submitted address and observed zero API calls | Timer displays simulated success. No reset endpoint | Implement expiring single-use reset and delivery |
| Citizen-specific dashboard API | 3 | PASS | `GET /dashboard/citizen` | New account had zero records, then one after submission | Correct owner counts | Use this API for personal totals |
| Citizen dashboard in browser | 3 | PARTIAL | `pages/CitizenDashboard.tsx:35` | New user saw eight community markers. Checked retry and totals | Uses citywide listing instead of personal API. Scope unclear | Label community metrics and add personal summary |
| My Complaints ownership | 3 | PASS | `pages/MyComplaintsPage.tsx:38`, `lib/api.ts` | Fresh signup saw zero history rows. Guest mine_only returned 401. Owner list returned only one created case. Demo citizen search opened own case | Owner scope confirmed on the tested paths | Keep explicit scope for every personal view |
| History search, view switching and details | 3 | PASS | `pages/MyComplaintsPage.tsx` | Switched views, then searched owned reference in a separate demo session and opened details | Controls worked independently of incorrect scope | Retest with owned records |
| Report form, file compression and submission | 3 | PASS | `pages/ReportIssuePage.tsx:45,244` | Blocked text file and short title. Selected PNG, moved pin and inspected image after 201 | Created 201 with changed pin and JPEG data URL | Wait for compression before enabling submit |
| Contact fields affect submission | 3 | FAIL | `pages/ReportIssuePage.tsx:244,631` | Entered alternate contact and traced submitted fields and schema | Optional name and contact are discarded | Remove unused inputs or implement consented contact handling |
| Track by reference and inspect history | 3 | PASS | `pages/TrackComplaintPage.tsx`, `GET /complaints/track/{reference_id}` | Auto-tracked new ticket, tried missing reference, clicked sample lookup and viewed timeline | Same-reference status remained stale until reload | Add refresh control |
| Endorse an issue | 3 | PARTIAL | `POST /complaints/{id}/upvote` | Two consecutive anonymous votes changed count from 1 to 3 | No one-vote rule or abuse control | Require identity and unique voter record |
| Camera and voice capture on devices | 3 | NOT TESTED | `pages/ReportIssuePage.tsx:127,349` | Examined capture and SpeechRecognition hooks. Used file input only | No physical camera, speech or permission round trip tested | Test Android and iOS with denied and granted permissions |

### 4. AI-assisted reporting

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Live Gemini image understanding | 4 | NOT TESTED | `backend/app/services/ai_service.py:286`, `POST /ai/analyze-image` | Inspected SDK source and checked health and upload provenance. Success test uses mock | Demo mode, no Gemini key. No live request or accuracy evaluation | Test with consented labelled issue photos and a live staging key |
| Civic classification | 4 | PARTIAL | `services/ai_service.py:212,355` | Ran fallback with a named PNG and mocked structured response test | Fallback uses hint, filename or byte hash. No visual classification demonstrated | Evaluate all categories and unrelated photos using live model |
| Generated descriptions in English, Hindi and Marathi | 4 | PARTIAL | `services/ai_service.py`, `pages/ReportIssuePage.tsx` | Requested all three languages and checked draft output and Devanagari | Templates and form fill worked. Generation and translation quality unverified | Review live drafts with native speakers |
| Honest fallback in report form | 4 | PASS | `pages/ReportIssuePage.tsx:297`, `POST /ai/analyze-image` | Inspected API source and fallback badge in Chromium | Fallback explicitly marked on report page | Keep provenance on saved tickets |
| Preserve highest-priority hazard | 4 | PASS | `services/urgency_service.py:17`, `POST /complaints`, `routers/complaints.py` | Retested mixed garbage and electrical indicators at service and submission. Submitted inconsistent High 12 | Critical 94 retained. High score normalized to 65. Keyword heuristics remain language-dependent | Build multilingual and conflicting-signal evaluation sets |
| Category to department routing | 4 | PASS | `services/ai_service.py:17`, `routers/complaints.py`, `pages/ReportIssuePage.tsx:543` | Browser changed pothole to water leakage. Submitted a separate arbitrary department value by API | Water Supply & Plumbing selected. Arbitrary department was absent from directory | Preserve admin override through authorized assignment |
| Duplicate detection and persistent links | 4 | PASS | `POST /ai/check-duplicates`, `services/duplicate_service.py` | Compared near/far, category, radius and same PNG. Ran persisted-links test | Real rule-based matching. Same-image score 1.0. No ML service involved | Evaluate precision and recall on varied cases |
| Chat reference lookup | 4 | PASS | `components/chat/CivicAIChatWidget.tsx`, `POST /ai/chat` | Queried fresh reference by API and quick prompt via UI | Fallback reads database for status | Keep response scoped to public fields |
| AI chat rewrite and translation | 4 | PARTIAL | `services/chat_service.py:58,136` | Ran Marathi rewrite unit test and chat fallback | Template wraps original text. Live model translation untested | Check translation fidelity using staging |
| Provider outages and retries | 4 | PARTIAL | `services/ai_service.py:308`, `services/chat_service.py:158` | Injected quota, initialization and provider errors. Constructor failures returned 200 fallbacks for vision and chat. Provider detail removed | Real provider outages, client timeout and retry cost remain unverified | Set end-to-end timeouts and test under staging quotas |

### 5. Geospatial features

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Pin picker and manual fallback | 5 | PASS | `components/map/LocationPickerMap.tsx`, `pages/ReportIssuePage.tsx` | Clicked Leaflet map, observed changed stored coordinate and manual address | Form starts at a fixed example address, ward and Delhi pin | Require confirmation of defaults |
| GPS consent handling in browser | 5 | PASS | `components/map/LocationPickerMap.tsx` | Denied permission then granted emulated location. Input changed to 28.61 | Browser handling worked. Device accuracy not measured | Test on HTTPS and real devices |
| Public map, category, severity and date filtering | 5 | PASS | `pages/MapViewPage.tsx`, `GET /complaints` | Network-enabled map rendered. High filter changed 8 to 4 markers, future date to 0, reset to 8. Suite exercised category | External tiles need network | Offer offline or unavailable-tile notice |
| Nearby complaints, marker popup and radius | 5 | PASS | `GET /complaints/nearby`, `pages/MapViewPage.tsx` | Opened popup, changed radius, tested distance order and category filter | Results returned and updated | Make fetch failures distinguishable from empty results |
| Duplicate radius selection | 5 | PASS | `services/duplicate_service.py`, `pages/ReportIssuePage.tsx:518` | Ran 80 m and 300 m suite checks and browser Check Duplicates | Radius changes candidates. Persistence uses fixed 400 m | Document scan versus saved radius |
| Location privacy across map and related endpoints | 5 | PASS | `routers/complaints.py:106,278`, `services/duplicate_service.py` | Compared detail, nearby and duplicate results against new test pin. Both public distances were 48.6 m at the exact test point | Public distances now use displayed approximate marker, with address withheld. Approximation varies by location | Use broader aggregation for particularly sensitive reports |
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
| Resolution verification lifecycle | 6 | PARTIAL | `POST /complaints/{id}/verify-resolution` | Verification before resolution returned 400. Verified resolved case via owner and administrator APIs | Status gate fixed. Admin action missing in UI. Historical evidence still shares a single verification state | Add authorized review control and scope verification to resolution attempt |
| Notification creation and read controls | 6 | PASS | `GET /notifications`, `PATCH /notifications/{id}/read`, `POST /notifications/read-all` | Observed four matching messages. Other user read 404. Single and bulk read persisted. Opened bell in UI | Only bulk read wired in UI | Add single-message affordance |
| Real-time notification delivery | 6 | FAIL | `components/layout/AppShell.tsx:37,180` | Left citizen page open while staff changed status | Bell stayed empty until opened. Requests only on mount/open | Poll with cleanup or push changes |
| Owner reopen and reassignment | 6 | PASS | `POST /complaints/{id}/reopen`, `pages/TrackComplaintPage.tsx:72` | Reopened from browser, read reopened and disputed. Other citizen 403. Suite reassigned | Reopened state survived DB reconnection | Test repeated dispute cycles |

### 7. Analytics and export

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Counts by status, category, severity and origin | 7 | PASS | `GET /analytics`, `routers/dashboards.py:52` | Compared 8 seed cases plus 1 new submission and reviewed category and severity counts | API distinguishes seed IDs from new submissions | Avoid presenting test submissions as production activity |
| Trend and distribution charts | 7 | PASS | `pages/AdminAnalyticsPage.tsx`, `routers/dashboards.py` | Five Recharts wrappers, monthly toggle changed tick. Tests checked 7 days and 6 months | Windows anchored to today | Define behavior for historical date ranges |
| Hotspots and ward counts | 7 | PASS | `GET /analytics`, `pages/AdminAnalyticsPage.tsx:497` | Checked nonempty hotspot data and five rendered map markers after new submission | Ward means, not density clustering | Label as ward centroids |
| Department KPIs and time calculations | 7 | PARTIAL | `routers/dashboards.py`, `services/analytics_intelligence_service.py` | Reviewed returned department metrics and timing arithmetic | Resolution duration floored at 0.5 h. High and Critical combined. Prior period includes all older records | Calculate actual duration and consistent comparison periods |
| Filtered analytics and operations | 7 | PARTIAL | `pages/AdminAnalyticsPage.tsx:79`, `GET /analytics` | Water category yielded one row and insufficient-data message. Reset restored eight | Four requests per change, dashboard workload/SLA remains unfiltered | Label global panels or filter consistently |
| Deterministic insights and sample guardrail | 7 | PASS | `GET /analytics/insights`, `services/analytics_intelligence_service.py:14` | Full response used deterministic_db. Narrow category produced no insights | Guardrail worked below three records | Preserve source label |
| Live AI executive summary | 7 | NOT TESTED | `services/analytics_intelligence_service.py:178` | Inspected integration and runtime provenance | No Gemini call with actual credentials. Generated claims not independently checked | Verify model output against database aggregates |
| CSV download, filters and formula escaping | 7 | PASS | `GET /analytics/export`, `routers/analytics.py` | Downloaded CSV after assignment, verified ticket number, checked filtered responses and suite formula escaping | Admin export worked. Other officer export now excludes the ticket | Extend spreadsheet edge-case tests |

### 8. QA, security and deployment

| Requirement | Section number | Implementation status | Evidence (file path or API endpoint) | Testing performed | Issues found | Recommended fix |
| --- | --- | --- | --- | --- | --- | --- |
| Automated regression suite | 8 | PASS | `backend/tests/test_*.py`, `backend/tests/test_workflows.py`, `backend/tests/test_security_audit.py` | Ran original 27 then expanded suite of 31 tests on existing and clean Python installations | All passed. Local SQLite coverage with some mocked provider calls | Check in browser automation and add staging CI |
| Tracked-file secret hygiene within scanned patterns | 8 | PASS | `.gitignore`, `backend/.env`, `frontend/.env` | Checked ignored paths and scanned 80 tracked files for common key formats, inspected built variable names | No recognized live keys found. Limited scan excludes history and unknown formats | Use CI secret scanning |
| Production configuration isolation | 8 | PASS | `core/config.py`, `lib/auth.tsx`, `pages/LoginPage.tsx`, `components/layout/AppShell.tsx` | Retested three unsafe production configurations. Built with VITE_DEMO_MODE=false and searched the bundle for demo admin identifier | Unsafe combinations rejected. Demo admin identifier absent. Static sample refs and sample copy remain elsewhere | Keep real staff and production DB separate. Test deployed environment independently |
| JWT trust and session controls | 8 | PARTIAL | `core/security.py`, `lib/auth.tsx`, `lib/api.ts` | Retested missing, invalid and expired authorization, local staff logins and role denial. Reviewed issuer-specific verification | Requires expiry, audience and issuer. Removed user metadata as a role source. Browser storage and live Supabase exchange remain open | Require fresh login after the update. Verify provider signing method and harden session storage |
| Private complaint data minimization | 8 | PASS | `GET /complaints`, `GET /complaints/{id}`, `GET /complaints/track/{reference_id}` | Compared guest, unrelated citizen, owner and admin views after resolution and reopen. Added list, tracking, search, duplicate and chat regression coverage | Direct case text, context, proof and media withheld from unauthorized responses. Public timeline shows generic milestones | Review indirect disclosure via free text, similarity and public participation before a pilot |
| Officer read and export scope | 8 | PASS | `routers/complaints.py`, `GET /analytics/export` | Separate officer account tested on detail, queue and export. Assigned officer retained notes and export access | Unassigned officer read only public details and CSV excluded the case. Summary and insight code also scoped to assignments | Retest analytics and database policies with real identities |
| Role checks for protected mutations | 8 | PASS | `routers/complaints.py`, `routers/dashboards.py`, `routers/notifications.py` | Guest staff APIs 401. Citizens denied analytics/assignment. Unassigned status and evidence 403 | Tested direct checks worked | Cover secondary paths and owner-only APIs |
| Database security policies in Supabase | 8 | NOT TESTED | `backend/migrations/001_initial_schema.sql` | Static policy review only. No live auth.uid() sessions | Own-profile update lacks column restrictions. Officer inserts lack assignment checks. Grants and DB role unknown | Restrict grants, test under real RLS identities and direct API role |
| CORS and basic headers | 8 | PASS | `backend/app/main.py` | Allowed preflight 200, unrelated origin 400. Suite checked nosniff and frame denial | Basic controls worked | Constrain deployment origins |
| Sensitive error handling | 8 | PASS | `backend/app/main.py`, `services/ai_service.py`, `lib/api.ts` | Tested invalid short password and injected provider diagnostic with an isolated mock | 422 omitted raw input. Fallback no longer disclosed provider detail | Inspect deployed logs and infrastructure error handling |
| Client bundle and dependencies | 8 | PARTIAL | `frontend/package-lock.json`, `backend/requirements.txt` | All declared client runtime packages referenced. pip check clean. npm audit reported 1 high and 1 moderate package | Router findings require assessment. Admin JS 517.01 kB minified, 146.22 kB gzip | Plan tested router upgrade and split charts |
| API performance and page rendering | 8 | PARTIAL | `routers/dashboards.py`, `routers/complaints.py`, `pages/AdminAnalyticsPage.tsx` | Compared 8 and 108 complaints. Checked network-enabled console and request counts | Officer dashboard 336 statements at 108. Inline data and full-list results. No React profiler trace | Use eager loading, pagination, smaller list DTOs and profiling |
| Hosted readiness and real device reliability | 8 | NOT TESTED | `README.md deployment`, `docs/architecture.md` | Local Chromium, FastAPI and SQLite only | No staging deployment, TLS, backup restore, concurrent traffic or physical mobile run | Complete release gates before public use |

## Run a local demonstration safely

Open two PowerShell terminals at the project root. The commands assume Python, Node and npm on PATH. The backend starts from an isolated local folder. It never opens the incompatible `backend/civicai_demo.db`. Reuse the same folder to keep demo records between restarts. This run intentionally uses demo mode and generates a transient local signing key. Sign in again after restarting.

**Terminal 1**

```powershell
$root = (Get-Location).Path
$venv = Join-Path $env:LOCALAPPDATA 'CivicAI\venv'
if (-not (Test-Path (Join-Path $venv 'Scripts\python.exe'))) { python -m venv $venv }
$python = Join-Path $venv 'Scripts\python.exe'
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

Open [CivicAI](http://127.0.0.1:5173) and [API docs](http://127.0.0.1:8000/docs). The health response should indicate demo AI and SQLite. Use the visible demo staff buttons. Keep this server bound to loopback. For a repeatable backend test open a fresh PowerShell terminal at the repository root. Use a separate working directory because the app startup hook opens a database even when request dependencies are overridden.

```powershell
$root = (Get-Location).Path
$python = Join-Path $env:LOCALAPPDATA 'CivicAI\venv\Scripts\python.exe'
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
| 1:00–1:45 | Set the address, ward and pin deliberately. Check duplicates. Explain the similarity signals. Submit a distinct issue and copy its number. Show the map and explain approximate public locations. |
| 1:45–2:40 | In the admin profile open Analytics, find the same ticket, choose Roads and the demo roads officer. Show workload and SLA. |
| 2:40–3:50 | Open the officer queue and map. Accept, add a citizen-visible progress note and internal note, save In Progress, upload proof and resolve. Point out pending verification. |
| 3:50–4:30 | Return to the citizen profile. Open the bell, reload the tracking page, show proof and reopen with a reason. |
| 4:30–5:00 | Refresh admin analytics. Show the changed status, seed count and deterministic summary. Export the CSV and locate the reference. |

**Judge's assessment.** The strongest evidence is one newly created case carried through all three roles with a persisted dispute. Live AI, independent privacy validation, real-time delivery and production readiness remain gaps. Do not use real resident data in this demo.

## Release gates

Before any public pilot, verify every public response with two citizens and two officers, migrate a backup safely, provision real staff identities, run RLS and PostgreSQL tests, lock and review dependencies, test rate and upload limits, and verify live AI behavior with consented inputs. Exercise backups, HTTPS, SPA deep links, secret rotation, monitoring, concurrent changes, accessibility and physical devices. Keep the demo database isolated.
