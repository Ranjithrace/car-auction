from dotenv import load_dotenv
"""Django settings. TODO: configure PostgreSQL, DRF, custom user and security."""
from pathlib import Path
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")
SECRET_KEY = "dev-only-change-me-before-deployment"
DEBUG = True  # TODO: load from environment; disable in production
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]
INSTALLED_APPS = [
    "django.contrib.admin", "django.contrib.auth", "django.contrib.contenttypes",
    "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles",
    "rest_framework",
    # TODO: register implemented apps in dependency-safe order, starting with accounts.
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "apps.accounts.session_context.check_account_context",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
ROOT_URLCONF = "config.urls"
TEMPLATES = [{
    "BACKEND": "django.template.backends.django.DjangoTemplates",
    "DIRS": [], "APP_DIRS": True,
    "OPTIONS": {"context_processors": [
        "django.template.context_processors.debug",
        "django.template.context_processors.request",
        "django.contrib.auth.context_processors.auth",
        "django.contrib.messages.context_processors.messages",
    ]},
}]
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"
# SQLite is a development-only starter; switch to PostgreSQL before real development.
DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "db.sqlite3"}}
LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True
STATIC_URL = "static/"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
# Shared account identity uses Django built-in User for this minimum implementation.

# Payments development configuration; coordinate shared authentication before merging.
import os
INSTALLED_APPS += ['apps.accounts', 'apps.vehicles', 'apps.auctions', 'apps.payments']
STRIPE_SECRET_KEY = os.getenv('STRIPE_SECRET_KEY','')
STRIPE_WEBHOOK_SECRET = os.getenv('STRIPE_WEBHOOK_SECRET','')
PAYMENTS_FRONTEND_URL = os.getenv('PAYMENTS_FRONTEND_URL','http://localhost:5173').rstrip('/')
CSRF_TRUSTED_ORIGINS = [PAYMENTS_FRONTEND_URL]

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# Private media is served only by authorized vehicle image endpoints.
MEDIA_ROOT = BASE_DIR / 'media'
MEDIA_URL = '/private-media/'
VIN_PROVIDER = os.getenv('VIN_PROVIDER', 'nhtsa')

INSTALLED_APPS += ["apps.support"]
INSTALLED_APPS += ["apps.bidding", "apps.viewings"]
AUCTION_BID_READER = "apps.bidding.services.read_accepted_bids"
TAWK_PROPERTY_ID = os.getenv("TAWK_PROPERTY_ID", "").strip()
TAWK_WIDGET_ID = os.getenv("TAWK_WIDGET_ID", "").strip()
TAWK_API_KEY = os.getenv("TAWK_API_KEY", "").strip()
