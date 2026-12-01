import base64
import os

import boto3
import psycopg
from botocore.exceptions import BotoCoreError, ClientError, NoCredentialsError
from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from psycopg.rows import dict_row

load_dotenv()

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql:///habit_tracker")

app = Flask(__name__)

# CORS (PLAN.md Decision C): the React dev server runs on a different origin
# (http://localhost:5173) than Flask (:8000), so the browser needs permission
# to call these routes. Only that origin is allowed, not every website.
CORS_ORIGINS = os.environ.get("CORS_ORIGINS", "http://localhost:5173").split(",")
CORS(app, resources={r"/habits.*": {"origins": CORS_ORIGINS},
                     r"/speech": {"origins": CORS_ORIGINS}})

# Polly (PLAN.md Decision B: Flask proxy). Credentials come from the AWS CLI
# sign-in (`aws login`) on this machine, never from the browser or the repo.
# This AWS project only allows us-east-2, where these voices use "standard".
polly = boto3.client("polly", region_name=os.environ.get("AWS_REGION", "us-east-2"))
VOICES = {"Joanna": "standard", "Matthew": "standard", "Amy": "standard", "Brian": "standard"}
MAX_SPEECH_CHARS = 3000  # Polly's limit for one request


def get_conn():
    """Open a new database connection. Rows come back as dictionaries."""
    return psycopg.connect(DATABASE_URL, row_factory=dict_row)


def habit_to_json(row):
    """Turn a database row into JSON-friendly data."""
    return {
        "id": row["id"],
        "name": row["name"],
        "done": row["done"],
        "created_at": row["created_at"].isoformat(),
    }


def error(message, status):
    return jsonify({"error": message}), status


def get_json_body():
    """Return the request's JSON object, or {} if it is missing or not an object."""
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


@app.get("/")
def index():
    """Serve the frontend page (static/index.html)."""
    return app.send_static_file("index.html")


@app.get("/health")
def health():
    """Report whether the app is running and can reach the database."""
    try:
        with get_conn() as conn:
            conn.execute("SELECT 1")
    except psycopg.Error:
        return jsonify({"status": "error", "database": "unreachable"}), 503
    return jsonify({"status": "ok"})


def build_summary(habits):
    """Turn the habit list into one sentence-style summary for Polly to read."""
    if not habits:
        return "You have no habits yet. Add one to get started."

    done = [h["name"] for h in habits if h["done"]]
    todo = [h["name"] for h in habits if not h["done"]]
    count = len(habits)
    parts = [f"You have {count} habit{'s' if count != 1 else ''}."]
    if done:
        parts.append(f"{len(done)} done: {', '.join(done)}.")
    if todo:
        parts.append(f"Still to do: {', '.join(todo)}.")
    else:
        parts.append("Everything is done. Great job!")

    text = " ".join(parts)
    if len(text) > MAX_SPEECH_CHARS:
        text = text[: MAX_SPEECH_CHARS - 3].rstrip() + "..."
    return text


@app.post("/speech")
def speech():
    """Read the habit summary aloud with Polly. Returns the text and base64 MP3."""
    voice_id = get_json_body().get("voiceId", "Joanna")
    if voice_id not in VOICES:
        return error(f"Unknown voice '{voice_id}'. Choose one of: {', '.join(VOICES)}", 400)

    with get_conn() as conn:
        habits = conn.execute("SELECT name, done FROM habits ORDER BY id").fetchall()
    text = build_summary(habits)

    try:
        response = polly.synthesize_speech(
            Text=text, VoiceId=voice_id, Engine=VOICES[voice_id], OutputFormat="mp3"
        )
        audio = response["AudioStream"].read()
    except NoCredentialsError:
        return error("No AWS credentials on the server. Run `aws login`, then restart Flask.", 502)
    except ClientError as e:
        code = e.response.get("Error", {}).get("Code", "unknown")
        if code in ("ExpiredTokenException", "ExpiredToken", "UnrecognizedClientException"):
            return error("The AWS sign-in expired. Run `aws login`, then try again.", 502)
        app.logger.exception("Polly request failed")
        return error(f"Polly error: {code}", 502)
    except BotoCoreError:
        app.logger.exception("Polly request failed")
        return error("Could not reach Amazon Polly", 502)

    return jsonify({"text": text, "audioData": base64.b64encode(audio).decode("ascii")})


@app.get("/habits")
def list_habits():
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT id, name, done, created_at FROM habits ORDER BY id"
        ).fetchall()
    return jsonify([habit_to_json(row) for row in rows])


@app.post("/habits")
def create_habit():
    data = get_json_body()
    name = data.get("name")

    if not isinstance(name, str) or not name.strip():
        return error("'name' is required and must be a non-empty string", 400)

    with get_conn() as conn:
        row = conn.execute(
            "INSERT INTO habits (name) VALUES (%s) "
            "RETURNING id, name, done, created_at",
            (name.strip(),),
        ).fetchone()
    return jsonify(habit_to_json(row)), 201


@app.get("/habits/<int:habit_id>")
def get_habit(habit_id):
    with get_conn() as conn:
        row = conn.execute(
            "SELECT id, name, done, created_at FROM habits WHERE id = %s",
            (habit_id,),
        ).fetchone()

    if row is None:
        return error(f"Habit {habit_id} not found", 404)
    return jsonify(habit_to_json(row))


@app.patch("/habits/<int:habit_id>")
def update_habit(habit_id):
    data = get_json_body()
    name = data.get("name")
    done = data.get("done")

    if name is None and done is None:
        return error("Send 'name' and/or 'done' to update", 400)
    if name is not None and (not isinstance(name, str) or not name.strip()):
        return error("'name' must be a non-empty string", 400)
    if done is not None and not isinstance(done, bool):
        return error("'done' must be true or false", 400)

    if name is not None:
        name = name.strip()

    # COALESCE keeps the current value when a field was not sent (None).
    with get_conn() as conn:
        row = conn.execute(
            "UPDATE habits "
            "SET name = COALESCE(%s, name), done = COALESCE(%s, done) "
            "WHERE id = %s "
            "RETURNING id, name, done, created_at",
            (name, done, habit_id),
        ).fetchone()

    if row is None:
        return error(f"Habit {habit_id} not found", 404)
    return jsonify(habit_to_json(row))


@app.delete("/habits/<int:habit_id>")
def delete_habit(habit_id):
    with get_conn() as conn:
        deleted = conn.execute(
            "DELETE FROM habits WHERE id = %s", (habit_id,)
        ).rowcount

    if deleted == 0:
        return error(f"Habit {habit_id} not found", 404)
    return "", 204


# Return JSON errors instead of Flask's default HTML pages.
@app.errorhandler(404)
def not_found(_e):
    return error("Not found", 404)


@app.errorhandler(405)
def method_not_allowed(_e):
    return error("Method not allowed", 405)


if __name__ == "__main__":
    app.run(debug=True)
