# Habit Tracker API

A small Flask + PostgreSQL JSON API for keeping a list of habits and marking them done.

## Setup (Ubuntu / WSL)

Requires Python 3 and PostgreSQL running locally, with a PostgreSQL user matching your Ubuntu username.

```bash
# 1. Create the database and table
createdb habit_tracker
psql habit_tracker -f schema.sql

# 2. Create a virtual environment and install packages
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# 3. Set up your environment file
cp .env.example .env

# 4. Run the server
flask --app app run --debug
```

Then open http://127.0.0.1:5000 in your browser to use the app.

## Frontend

`static/index.html` is a single page with plain HTML, CSS and JavaScript. It lets you add habits,
check them off and delete them. It talks to the API below using `fetch`.

## Routes

| Method | Path | Does |
|---|---|---|
| GET | `/` | The frontend page |
| GET | `/habits` | List habits |
| POST | `/habits` | Create a habit |
| GET | `/habits/<id>` | Get one habit |
| PATCH | `/habits/<id>` | Update a habit's `name` and/or `done` |
| DELETE | `/habits/<id>` | Delete a habit |

## Try it with curl

Run these in a second terminal while the server is running.

```bash
# Create a habit
curl -X POST localhost:5000/habits -H "Content-Type: application/json" -d '{"name": "Drink water"}'

# List habits
curl localhost:5000/habits

# Get one habit
curl localhost:5000/habits/1

# Mark it done
curl -X PATCH localhost:5000/habits/1 -H "Content-Type: application/json" -d '{"done": true}'

# Delete it
curl -X DELETE localhost:5000/habits/1
```

Errors come back as JSON, for example `{"error": "Habit 99 not found"}` with status 404, or status 400 for missing or invalid input.
