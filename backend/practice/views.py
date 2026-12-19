"""Small JSON API. All personal records are scoped to the authenticated user."""
import json
import secrets
import time
from functools import wraps
from pathlib import Path
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core import signing
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from .models import Profile, Session, Attempt

CATALOG = json.loads(Path(__file__).with_name("catalog.json").read_text())
TECHS = CATALOG["technologies"]
STAGES = CATALOG["stages"]
QUESTIONS = {q["id"]: q for q in CATALOG["questions"]}
CHALLENGES = {q["id"]: q for q in CATALOG["challenges"]}
FOCUS_PRESETS = {
    "Full-stack": [5, 5, 5, 3, 3, 4],
    "Frontend": [5, 5, 2, 2, 5, 2],
    "Backend": [2, 5, 5, 1, 1, 5],
    "Mobile": [4, 5, 2, 5, 2, 2],
    "Data systems": [2, 4, 4, 1, 1, 5],
}
SALT = "interview-studio-api-v1"
User = get_user_model()


def default_plan():
    return {
        "role": "Senior Full-Stack Engineer", "focus": "Full-stack",
        "notes": "", "priorities": dict(zip(TECHS, [5, 5, 5, 3, 3, 4])),
        "confidence": {t: 0 for t in TECHS},
    }


def response(data, status=200):
    return JsonResponse(data, status=status)


def error(message, status=400):
    return response({"error": message}, status)


def body(request):
    if len(request.body) > 200_000:
        raise ValueError("Request is too large.")
    data = json.loads(request.body or b"{}")
    if not isinstance(data, dict):
        raise ValueError("Expected a JSON object.")
    return data


def token_for(user):
    return signing.dumps({"uid": user.pk, "auth": user.get_session_auth_hash()}, salt=SALT)


def protected(methods):
    def decorate(fn):
        @csrf_exempt
        @wraps(fn)
        def wrapped(request, *args, **kwargs):
            if request.method not in methods:
                return error("Method not allowed.", 405)
            try:
                scheme, token = request.headers.get("Authorization", "").split(" ", 1)
                if scheme != "Bearer":
                    raise ValueError()
                payload = signing.loads(token, salt=SALT, max_age=7 * 24 * 3600)
                user = User.objects.get(pk=payload["uid"], is_active=True)
                if not secrets.compare_digest(payload["auth"], user.get_session_auth_hash()):
                    raise ValueError()
            except (ValueError, KeyError, signing.BadSignature, User.DoesNotExist):
                return error("Sign in again to continue.", 401)
            request.api_user = user
            try:
                return fn(request, *args, **kwargs)
            except (ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
                return error(str(exc) or "Invalid input.")
        return wrapped
    return decorate


def auth_limit(request):
    # A lightweight per-process limit for development. Use a shared rate limiter in production.
    key = "auth:" + request.META.get("REMOTE_ADDR", "unknown")
    if cache.add(key, 1, 60):
        return False
    try:
        return cache.incr(key) > 20
    except ValueError:
        return False


@csrf_exempt
def register(request):
    if request.method != "POST":
        return error("Method not allowed.", 405)
    if auth_limit(request):
        return error("Too many attempts. Try again in a minute.", 429)
    try:
        data = body(request)
        username = str(data.get("username", "")).strip()
        password = data.get("password", "")
        if not username or len(username) > 150 or not isinstance(password, str):
            return error("Enter a valid username and password.")
        user = User(username=username)
        User._meta.get_field("username").clean(username, user)
        validate_password(password, user)
        with transaction.atomic():
            user.set_password(password)
            user.save()
            Profile.objects.create(user=user, plan=default_plan())
        return response({"token": token_for(user), "username": user.username}, 201)
    except IntegrityError:
        return error("That username is unavailable.")
    except (ValueError, TypeError, ValidationError) as exc:
        return error(" ".join(exc.messages) if isinstance(exc, ValidationError) else str(exc))


@csrf_exempt
def login(request):
    if request.method != "POST":
        return error("Method not allowed.", 405)
    if auth_limit(request):
        return error("Too many attempts. Try again in a minute.", 429)
    try:
        data = body(request)
        user = authenticate(request, username=data.get("username"), password=data.get("password"))
        if not user:
            return error("Invalid username or password.", 401)
        return response({"token": token_for(user), "username": user.username})
    except (ValueError, TypeError):
        return error("Invalid request.")


def health(request):
    return response({"status": "ok"})


def serialize_session(s):
    return {"id": s.pk, "question_id": s.question_id, "tech": s.tech, "stage": s.stage,
            "prompt": s.prompt, "answer": s.answer, "feedback": s.feedback,
            "confidence": s.confidence, "duration_seconds": s.duration_seconds,
            "created_at": s.created_at.isoformat()}


def serialize_attempt(a):
    return {"id": a.pk, "challenge_id": a.challenge_id, "code": a.code, "notes": a.notes,
            "duration_seconds": a.duration_seconds, "created_at": a.created_at.isoformat()}


@protected(["GET"])
def catalog(request):
    return response({**CATALOG, "focus_presets": {
        name: dict(zip(TECHS, values)) for name, values in FOCUS_PRESETS.items()
    }})


@protected(["GET"])
def state(request):
    profile, _ = Profile.objects.get_or_create(user=request.api_user, defaults={"plan": default_plan()})
    return response({"plan": profile.plan or default_plan(),
                     "sessions": [serialize_session(s) for s in request.api_user.practice_sessions.all()],
                     "attempts": [serialize_attempt(a) for a in request.api_user.practice_attempts.all()]})


def bounded_text(data, key, limit, required=False):
    value = data.get(key, "")
    if not isinstance(value, str) or len(value) > limit or (required and not value.strip()):
        raise ValueError("Invalid " + key + ".")
    return value.strip()


def bounded_int(data, key, low, high, default=0):
    value = data.get(key, default)
    if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
        raise ValueError("Invalid " + key + ".")
    return value


@protected(["PUT"])
def plan(request):
    data = body(request)
    role = bounded_text(data, "role", 150, True)
    focus = bounded_text(data, "focus", 80, True)
    notes = bounded_text(data, "notes", 3000)
    priorities = data.get("priorities", {})
    confidence = data.get("confidence", {})
    if not isinstance(priorities, dict) or not isinstance(confidence, dict):
        return error("Invalid plan.")
    clean = {"role": role, "focus": focus, "notes": notes,
             "priorities": {t: bounded_int(priorities, t, 1, 5, 3) for t in TECHS},
             "confidence": {t: bounded_int(confidence, t, 0, 100) for t in TECHS}}
    Profile.objects.update_or_create(user=request.api_user, defaults={"plan": clean})
    return response(clean)


@protected(["POST"])
def sessions(request):
    data = body(request)
    tech = bounded_text(data, "tech", 40, True)
    stage = bounded_text(data, "stage", 40, True)
    question_id = bounded_text(data, "question_id", 80)
    if tech not in TECHS or stage not in STAGES:
        return error("Unknown technology or stage.")
    if question_id and (question_id not in QUESTIONS or QUESTIONS[question_id]["tech"] != tech):
        return error("Unknown question for this technology.")
    record = Session.objects.create(
        user=request.api_user, question_id=question_id, tech=tech, stage=stage,
        prompt=bounded_text(data, "prompt", 500, True), answer=bounded_text(data, "answer", 50000),
        feedback=bounded_text(data, "feedback", 10000), confidence=bounded_int(data, "confidence", 1, 5, 3),
        duration_seconds=bounded_int(data, "duration_seconds", 0, 86400),
    )
    return response(serialize_session(record), 201)


@protected(["POST"])
def attempts(request):
    data = body(request)
    challenge_id = bounded_text(data, "challenge_id", 80, True)
    if challenge_id not in CHALLENGES:
        return error("Unknown challenge.")
    record = Attempt.objects.create(
        user=request.api_user, challenge_id=challenge_id, code=bounded_text(data, "code", 50000),
        notes=bounded_text(data, "notes", 10000), duration_seconds=bounded_int(data, "duration_seconds", 0, 86400),
    )
    return response(serialize_attempt(record), 201)


@protected(["POST"])
def delete_account(request):
    if auth_limit(request):
        return error("Too many attempts. Try again in a minute.", 429)
    password = body(request).get("password")
    if not isinstance(password, str) or len(password) > 1024 or not request.api_user.check_password(password):
        return error("Confirm your current password to delete your account.", 400)
    with transaction.atomic():
        request.api_user.delete()
    return response({"status": "deleted"})
