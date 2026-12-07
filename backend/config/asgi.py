import os
import threading

from channels.auth import AuthMiddlewareStack
from channels.routing import ProtocolTypeRouter, URLRouter
from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

django_asgi_app = get_asgi_application()

from swaps.middleware import JWTAuthMiddleware  # noqa: E402
from swaps.routing import websocket_urlpatterns  # noqa: E402

application = ProtocolTypeRouter(
    {
        "http": django_asgi_app,
        "websocket": JWTAuthMiddleware(URLRouter(websocket_urlpatterns)),
    }
)

# ---- Matcher warm-up (Round 10b) -------------------------------------
# The ONNX matcher loads lazily on the first /matches/ call (~7s locally,
# ~25s on the free Render instance) — before this, the first student to
# open the dashboard after a deploy or a free-plan sleep saw only
# "Finding your AI matches…" (and empty search results) for that whole
# window, with the entire dashboard blocked behind it in loadAll.
# Warm the singleton up in a daemon thread at boot instead, so the model
# is already loaded by the time anyone visits. Non-blocking: the server
# keeps serving while it loads, and get_matcher() falls back to TF-IDF
# on its own if the model cannot load — a warm-up failure never breaks
# boot. Runs only for the ASGI server (manage.py commands never import
# this module).
def _warm_up_matcher():
    try:
        from swaps.matcher import get_matcher

        get_matcher()
    except Exception:  # noqa: BLE001 - warm-up must never break boot
        pass


threading.Thread(target=_warm_up_matcher, name="matcher-warmup", daemon=True).start()
