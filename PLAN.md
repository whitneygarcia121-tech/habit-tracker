# Week 3 Plan

## Current system

- **App purpose:** keep a list of habits and check them off.
- **Main routes** (verified with `flask routes` and `curl`, 2026-11-30):
  - `GET /habits`, `POST /habits`
  - `GET /habits/<id>`, `PATCH /habits/<id>`, `DELETE /habits/<id>`
  - `GET /health`, and `GET /` (plain HTML page)
- **Models/tables:** `habits(id SERIAL, name TEXT NOT NULL, done BOOLEAN DEFAULT false, created_at TIMESTAMPTZ DEFAULT now())`
- **How to run:** `flask --app app run --port 8000` with `DATABASE_URL` from `.env` (local PostgreSQL `habit_tracker`)
- **What a user still cannot do in a browser:** use a real app UI with loading and error states, or hear their habits read aloud.

## Requirements (must-have)

1. A React (Vite) UI that lists, adds, checks off and deletes habits using the **real** Flask API (no mock data).
2. Clear loading, error and ready states in the UI.
3. A "Read my habits aloud" button: Polly speaks a summary of today's habits, with a voice picker, an audio player and an MP3 download.
4. AWS credentials never reach the browser or git.

## Non-goals (this week)

- No Docker, EC2 or other cloud deploy changes (Week 4)
- No login or user accounts
- No streaks or daily check-ins
- No new backend framework, and no ORM rewrite (keep plain SQL with psycopg)

## Architecture

```text
React (Vite, http://localhost:5173)
        |  fetch, JSON
        v
Flask JSON API (http://localhost:8000) ---> PostgreSQL (habits)
        |
        +---> Amazon Polly (us-east-2), only through POST /speech
```

## Decisions and alternatives

### Decision A: API contract

| Purpose | Method and path | Exists? | Day 3 adds? |
|---|---|---|---|
| List habits | `GET /habits` | Yes | No |
| Create habit | `POST /habits` `{"name"}` | Yes | No |
| Check off / rename | `PATCH /habits/<id>` `{"done"}` / `{"name"}` | Yes | No |
| Delete habit | `DELETE /habits/<id>` | Yes | No |
| Read habits aloud | `POST /speech` `{"voiceId"}` → `{"text", "audioData"}` | No | **Yes** |

With no habits, `/speech` still works and says "You have no habits yet. Add one to get started." The old HTML page at `/` stays until the React UI covers everything, then it can be removed.

**Chosen:** keep the existing `/habits` routes as they are.
**Rejected:** moving everything under `/api/v1/...`. It's cleaner naming, but it would break the current HTML page, README and curl examples with no functional gain this week.

### Decision B: Polly placement

**Chosen: Flask proxy.** React calls `POST /speech`. Flask reads the habits from PostgreSQL, builds the summary text, calls Polly with boto3 and returns base64 MP3 in JSON.

- **Secrets stay on the server:** boto3 uses my `aws login` session from `~/.aws`. There are no keys in `.env` or the frontend, and nothing AWS-related is committed.
- **Region `us-east-2`, engine `standard`:** the project only allows us-east-2, where Joanna and Matthew only support the standard engine.

**Rejected: browser SDK.** It needs AWS access keys in `VITE_` variables, which are readable by anyone who loads the page. I also have no long-term keys, because I sign in with `aws login`.

### Decision C: CORS

- **Allowed origin:** `http://localhost:5173` (Vite dev server) only. Not `*`.
- **Tool:** Flask-CORS, applied to `/habits*` and `/speech`.
- **How to test:**
  - `curl -i -H "Origin: http://localhost:5173" localhost:8000/habits` should show `Access-Control-Allow-Origin: http://localhost:5173`.
  - An unlisted origin should get no such header.
  - PATCH and DELETE with JSON trigger a preflight `OPTIONS` request, so also test `curl -i -X OPTIONS -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: PATCH" localhost:8000/habits/1`.
  - Then check the browser's Network tab while the React app loads habits.

## Build order

### Day 2 (Polly practice)

- **Voices / engines to try:** Joanna and Matthew, `standard` engine, in us-east-2 (`aws polly describe-voices --region us-east-2`).
- **Notes to capture for Decision B:** which voice/engine pairs work in us-east-2, the max text length (3000 characters), and the output format (`mp3`). Lexicon and SSML practice happens in the "Generating XMLs" challenge.

### Day 3 (Flask UI prep + React)

See "Day 3 first coding task" below, then the UI follow-on.

### Day 4

- **AM:** supervise refactors (e.g. extract the Polly call into its own function, tidy error handling).
- **PM:** explainability gate. Walk through UI → Flask → PostgreSQL / Polly, file by file.

## Day 3 first coding task (Flask UI prep)

- **Goal:** the React app can call the API from `http://localhost:5173`, and `POST /speech` returns spoken audio of the habit summary.
- **Files likely touched:** `app.py`, `requirements.txt` (`flask-cors`, `boto3[crt]`), `README.md`, `NOTES.md`.
- **Test command (curl):**
  ```bash
  curl -i -H "Origin: http://localhost:5173" localhost:8000/habits
  curl -s -X POST localhost:8000/speech -H "Content-Type: application/json" -d '{"voiceId": "Joanna"}'
  ```
- **Definition of done:**
  - CORS header is present for the 5173 origin and absent for others.
  - `/speech` returns `{"text", "audioData"}`, and the decoded audio starts with an MP3 header.
  - Bad input returns 400, and Polly failures return 502 with a clear message.
  - Committed.

## Day 3 UI follow-on

- **React screens to build first:**
  1. Habit list with add, check-off and delete (proves the Flask JSON connection).
  2. "Read my habits aloud": voice picker, generate button, `AudioPlayer` component with download.
- **Structure:** `frontend/src/services/api.js` (habits), `services/pollyService.js` (thin client to `/speech`), `utils/audioUtils.js`, `components/AudioPlayer.jsx`.
- **Config:** `VITE_API_BASE_URL=http://localhost:8000` in `frontend/.env`. It holds a URL only, never AWS keys.

## Risks

| Risk | Mitigation |
|---|---|
| CORS misconfigured, so the browser blocks calls | Test with curl `Origin` headers before writing UI code |
| `aws login` session expires (12 h; renewable 90 days) | Clear 502 message telling me to run `aws login` |
| Polly engine/voice mismatch in us-east-2 | Use `standard` voices only; validate voice IDs server-side |
| Port clash with other projects on 5000 | Run Flask on 8000 for this week |
| Long habit lists exceed Polly's 3000-character limit | Truncate the summary server-side |
