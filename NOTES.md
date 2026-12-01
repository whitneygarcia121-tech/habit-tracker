# NOTES

## Day 4 AM plan

**Idea:** A JSON API to keep a list of habits and mark them done.

**Table**
- `habits(id, name, done, created_at)`. `done` is true or false and starts as false.

**MVP**
1. Create a habit
2. List all habits
3. View one habit
4. Update a habit (rename it or mark it done)
5. Delete a habit

**Non-goals for today**
- No login
- No frontend
- No daily check-ins or streaks (save for Week 3)

**Routes**
| Method | Path | Does |
|---|---|---|
| GET | `/habits` | List habits |
| POST | `/habits` | Create `{"name": "Drink water"}` |
| GET | `/habits/<id>` | Get one habit |
| PATCH | `/habits/<id>` | Update `{"done": true}` |
| DELETE | `/habits/<id>` | Delete a habit |

**Risk to watch:** missing or bad input, like an empty name or a habit id that doesn't exist. The API should return a clear error (400 or 404), not crash.

**Tech:** Flask, plain SQL with `psycopg`, `schema.sql`, `.env.example`, and a README with setup steps and `curl` examples.

## Plan change: simple frontend

The original plan said "No frontend". I changed this and added one HTML page (`static/index.html`)
served by Flask at `/`. It uses plain JavaScript `fetch` calls to the same JSON API. No React or new tools.
The original backend-only version is saved as the git tag `v0-generated`. React replaces this page in Week 3.

## Review notes

(Read the generated code and write down anything that looks wrong, unclear, or risky. Watch for slop, drift, and hallucination.)

## Week 3 Day 1: inventory (verified by hand, 2026-11-30)

- `flask --app app routes` lists: `GET/POST /habits`, `GET/PATCH/DELETE /habits/<id>`, `GET /health`, `GET /`. These match the README.
- Hand check 1: `curl -i localhost:8000/habits` returned `200 OK` and `[]`.
- Hand check 2: `POST /habits {"name": "Drink water"}`, then `curl -i localhost:8000/habits/1` returned `200 OK` with the habit.
- Table checked with `\d habits`: id, name (non-empty check), done (default false), created_at (timestamptz).

## Week 3 Day 1: supervisor pass on PLAN.md

Critique (strict tech lead), then the fixes applied:

1. `/speech` with zero habits was undefined. **Fixed:** it speaks a "no habits yet" message.
2. The CORS test only covered a simple GET. PATCH/DELETE with JSON send a preflight `OPTIONS`. **Fixed:** added a preflight curl test.
3. The frontend config wasn't named. **Fixed:** `VITE_API_BASE_URL`, URL only, never AWS keys.
4. My earlier note says "React replaces this page", but the plan didn't say when. **Fixed:** the HTML page stays until React covers everything.
5. Drift check: no Docker, EC2 or new framework in the plan. The Polly decision has a security note. The Day 3 first coding task is concrete. OK.

## Two-minute dry run (talking points)

1. **What I have from Week 2:** a Flask + PostgreSQL JSON API for habits with full CRUD, plus a plain HTML page.
2. **What I'll build this week:** a React UI on that same API, and a "read my habits aloud" feature with Polly.
3. **Alternative I rejected:** calling Polly from the browser. It needs AWS keys in the frontend, and I don't have long-term keys anyway.
4. **Where Polly lives and why:** behind Flask at `POST /speech`, so credentials stay on the server and Flask can build the summary from the database.
5. **Day 2 / Day 3:** Day 2, Polly voices, lexicons and SSML (Generating XMLs challenge). Day 3, CORS and `/speech` first, tested with curl, then React.

## Day 3 backend prep

From PLAN.md, only what the UI needs:

- **Decision A:** no route changes. Add `POST /speech {"voiceId"}` → `{"text", "audioData"}` (summary of habits, spoken by Polly).
- **Decision C:** Flask-CORS for origin `http://localhost:5173` only, on `/habits*` and `/speech`. Test GET and the PATCH preflight with curl `Origin` headers.
- **Decision B (Flask proxy):** boto3 Polly client in `us-east-2`, `standard` engine, voices Joanna/Matthew/Amy/Brian validated server-side. Credentials come from the `aws login` session, with nothing in `.env`.

## Week 3 Day 3 lab: results

- **Phase 1 (commit `983b707`):** CORS for `http://localhost:5173` on `/habits*` and `/speech`, plus `POST /speech`. Verified with curl:
  - the 5173 origin gets `Access-Control-Allow-Origin`, and `https://example.com` doesn't
  - the PATCH preflight returns 200 with allowed methods and headers
  - `/speech` returns the summary text and an MP3 (header `ID3`)
  - an unknown voice returns 400
- **Phase 2:** React (Vite) in `frontend/`. It shows real habits from Flask (no mock data) with loading, error and ready states. Verified in a real browser (headless Edge): the page listed "1 of 3 done" and the three habits from PostgreSQL.
- **Phase 3 (Decision B = Flask proxy):** the "Read aloud" button calls `POST /speech`. In the browser test, clicking it showed the summary "You have 3 habits. 1 done: Drink water. Still to do: Read 10 pages, Walk.", loaded a 6.3-second MP3 in the `<audio>` player, and showed the Download button.
- **Skipped on purpose:** the lab's browser-SDK steps (`polyfills.js`, `VITE_AWS_*` keys). They aren't needed with the Flask proxy, and they would put AWS keys in the frontend.
- **Lint fix:** oxlint flagged `setState` inside an effect in `AudioPlayer`. The object URL is now created in the click handler, and the old URL is released when a new clip replaces it.

### Production patterns (for Week 4)

- **Backend proxy** (what this app does): the browser calls Flask, and Flask calls AWS, so secrets stay on the server.
- **IAM roles** when Flask runs on AWS (EC2/ECS): no keys at all. The Week 2 `infra/` EC2 role would need `polly:SynthesizeSpeech` added.
- **Amazon Cognito** identity pools, if a browser ever must call AWS directly: temporary, limited credentials instead of keys.
