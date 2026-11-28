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
