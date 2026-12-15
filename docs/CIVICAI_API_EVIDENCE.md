# CivicAI API execution evidence

15 December 2026 · Local, isolated SQLite databases · FastAPI TestClient

Each cell lists HTTP status codes and occurrence counts from one scripted pre-fix run and one post-fix run. These counts exclude pytest, browser requests, auxiliary failure injection, CORS preflights and checks of the obsolete API prefix. All 30 OpenAPI operations were reached in both runs. Multiple requests cover different roles and data. A 200 response alone does not establish correct behavior. See the [retest matrix](CIVICAI_RETEST.md) for response-content checks, including assignment, privacy, error handling and persistence.

| Operation | Before fixes | After fixes |
|---|---|---|
| `GET /` | 200 × 1 | 200 × 1 |
| `POST /api/v1/ai/analyze-image` | 200 × 3, 400 × 1 | 200 × 3, 400 × 1 |
| `POST /api/v1/ai/chat` | 200 × 1 | 200 × 1 |
| `POST /api/v1/ai/check-duplicates` | 200 × 1 | 200 × 1 |
| `GET /api/v1/analytics` | 200 × 1, 401 × 1, 403 × 1 | 200 × 1, 401 × 1, 403 × 1 |
| `GET /api/v1/analytics/export` | 200 × 3, 401 × 1, 403 × 1 | 200 × 3, 401 × 1, 403 × 1 |
| `GET /api/v1/analytics/insights` | 200 × 1, 401 × 1, 403 × 1 | 200 × 1, 401 × 1, 403 × 1 |
| `POST /api/v1/auth/login` | 200 × 5, 401 × 1 | 200 × 5, 401 × 1 |
| `GET /api/v1/auth/me` | 200 × 1, 401 × 2 | 200 × 1, 401 × 2 |
| `POST /api/v1/auth/signup` | 201 × 2, 409 × 1 | 201 × 2, 409 × 1 |
| `GET /api/v1/complaints` | 200 × 3, 400 × 1 | 200 × 2, 400 × 1, 401 × 1 |
| `POST /api/v1/complaints` | 201 × 5, 400 × 1, 401 × 1, 422 × 1 | 201 × 4, 400 × 2, 401 × 1, 422 × 1 |
| `GET /api/v1/complaints/nearby` | 200 × 1 | 200 × 1 |
| `GET /api/v1/complaints/track/{reference_id}` | 200 × 2, 404 × 1 | 200 × 2, 404 × 1 |
| `GET /api/v1/complaints/{complaint_id}` | 200 × 6 | 200 × 6 |
| `PATCH /api/v1/complaints/{complaint_id}/assign` | 200 × 1, 403 × 1 | 200 × 1, 403 × 1 |
| `POST /api/v1/complaints/{complaint_id}/evidence` | 200 × 1, 403 × 1 | 200 × 1, 403 × 1 |
| `POST /api/v1/complaints/{complaint_id}/reopen` | 200 × 1, 403 × 1 | 200 × 1, 403 × 1 |
| `PATCH /api/v1/complaints/{complaint_id}/status` | 200 × 3, 400 × 1, 403 × 1 | 200 × 3, 400 × 1, 403 × 1 |
| `POST /api/v1/complaints/{complaint_id}/upvote` | 200 × 2 | 200 × 2 |
| `POST /api/v1/complaints/{complaint_id}/verify-resolution` | 200 × 3, 403 × 2 | 200 × 2, 400 × 1, 403 × 2 |
| `GET /api/v1/dashboard/admin` | 200 × 1, 401 × 1, 403 × 2 | 200 × 1, 401 × 1, 403 × 2 |
| `GET /api/v1/dashboard/citizen` | 200 × 2, 401 × 1 | 200 × 2, 401 × 1 |
| `GET /api/v1/dashboard/officer` | 200 × 2, 401 × 1, 403 × 1 | 200 × 2, 401 × 1, 403 × 1 |
| `GET /api/v1/departments` | 200 × 2, 401 × 1 | 200 × 2, 401 × 1 |
| `POST /api/v1/departments` | 201 × 1, 403 × 1, 409 × 1 | 201 × 1, 403 × 1, 409 × 1 |
| `GET /api/v1/health` | 200 × 1 | 200 × 1 |
| `GET /api/v1/notifications` | 200 × 2 | 200 × 2 |
| `POST /api/v1/notifications/read-all` | 200 × 1 | 200 × 1 |
| `PATCH /api/v1/notifications/{notification_id}/read` | 200 × 1, 404 × 1 | 200 × 1, 404 × 1 |

The changed responses include rejection of anonymous personal history, early verification and arbitrary external media. The unused department name is ignored while the valid complaint is accepted. The guest demo submission and repeated endorsements still succeed. Tests never used real citizen credentials or uploaded personal photographs.
