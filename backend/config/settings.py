"""
Django settings for the Skill Swap Platform with AI Matching (backend).

Env-based with safe local defaults:
  SECRET_KEY            (default: dev-only insecure key — set a real one in prod)
  DEBUG                 (default: True)
  ALLOWED_HOSTS         (default: * — comma separated)
  CORS_ALLOWED_ORIGINS  (default: http://localhost:5173 — comma separated)
"""
import os
from datetime import timedelta
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.environ.get(
    "SECRET_KEY", "django-insecure-skillswap-v2-dev-only-change-me"
)
DEBUG = os.environ.get("DEBUG", "True").lower() in ("1", "true", "yes")

ALLOWED_HOSTS = [
    h.strip()
    for h in os.environ.get("ALLOWED_HOSTS", "*").split(",")
    if h.strip()
]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "channels",
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt",
    "swaps",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    # Round 4: one AuditLog row per successful mutating /api/admin/*
    # request by a staff user. Must run after AuthenticationMiddleware
    # (it reads request.user).
    "swaps.audit_middleware.AuditLogMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

def _database_config():
    """DATABASE_URL set ho to Postgres (Neon free tier), warna local SQLite.

    Neon connection string jaisi hoti hai:
        postgres://user:password@host:5432/dbname?sslmode=require
    Render par DATABASE_URL env var set karne se live backend Postgres
    par chalega; local dev / bina env var ke pehle jaisa SQLite fallback.
    """
    url = os.environ.get("DATABASE_URL", "").strip()
    if not url:
        return {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    parsed = urlparse(url)
    if parsed.scheme not in ("postgres", "postgresql"):
        raise ValueError(
            f"Unsupported DATABASE_URL scheme: {parsed.scheme!r} "
            "(expected postgres:// or postgresql://)"
        )
    query = parse_qs(parsed.query)
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": parsed.path.lstrip("/") or "postgres",
        "USER": unquote(parsed.username or ""),
        "PASSWORD": unquote(parsed.password or ""),
        "HOST": parsed.hostname or "",
        "PORT": str(parsed.port) if parsed.port else "",
        "OPTIONS": {"sslmode": query.get("sslmode", ["prefer"])[0]},
    }


DATABASES = {
    "default": _database_config(),
}

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 6},
    },
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"

# Chat file attachments (round 3b). Files are stored under MEDIA_ROOT and
# served ONLY through the signed download endpoint — /media/ is never
# exposed directly. NOTE: on Render's free tier this disk is ephemeral
# (uploads survive until the next deploy/restart).
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# ---- Email (round 8: forgot-password reset links) ----
# No SMTP is configured on this project yet, so the default backend only
# prints mail to the server log (safe local/dev default — nothing is
# actually sent). To enable real reset emails, set EMAIL_BACKEND to
# "django.core.mail.backends.smtp.EmailBackend" plus EMAIL_HOST /
# EMAIL_PORT / EMAIL_USE_TLS / EMAIL_HOST_USER / EMAIL_HOST_PASSWORD in
# the Render service env vars (for Gmail: host smtp.gmail.com, port 587,
# TLS on, and an app password — not the account password — as
# EMAIL_HOST_PASSWORD). FRONTEND_URL is the public site the reset link
# points at. Until SMTP is set, the forgot-password flow falls back to
# the admin queue (see views.forgot_password) — the button never
# pretends an email went out.
EMAIL_BACKEND = os.environ.get(
    "EMAIL_BACKEND",
    "django.core.mail.backends.console.EmailBackend",
)
EMAIL_HOST = os.environ.get("EMAIL_HOST", "")
EMAIL_PORT = int(os.environ.get("EMAIL_PORT", "587") or 587)
EMAIL_USE_TLS = os.environ.get("EMAIL_USE_TLS", "True").lower() in (
    "1",
    "true",
    "yes",
)
EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD", "")
DEFAULT_FROM_EMAIL = os.environ.get(
    "DEFAULT_FROM_EMAIL", "Skill Swap Platform <noreply@skillswap.local>"
)
FRONTEND_URL = os.environ.get(
    "FRONTEND_URL", "https://skillswap-j5lg.onrender.com"
).rstrip("/")

# ---- CORS (frontend origin) ----
CORS_ALLOWED_ORIGINS = [
    o.strip()
    for o in os.environ.get(
        "CORS_ALLOWED_ORIGINS", "http://localhost:5173"
    ).split(",")
    if o.strip()
]
CORS_ALLOW_CREDENTIALS = True

# ---- DRF: JWT auth everywhere except explicitly public endpoints ----
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=60),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "AUTH_HEADER_TYPES": ("Bearer",),
}

# ---- Channels: in-memory layer (single-process dev / free-tier friendly) ----
CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels.layers.InMemoryChannelLayer",
    }
}
