# One-time owner password recovery (2026-12-07).
#
# The site owner forgot the live admin password. The temporary password is
# supplied ONLY via the Render env var SKILLSWAP_ADMIN_TEMP_PASSWORD (set on
# the live backend service, never committed). This migration:
#   - does NOTHING when the env var is empty/missing, so every future deploy
#     after the env var is removed is a harmless no-op;
#   - when the env var is present, resets the live 'admin' user's password
#     from it (hashed with make_password — historical migration models do
#     not have set_password()).
# The owner must log in with the temporary password and change it immediately
# via Change Password inside the app, then the env var should be removed.

import os

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import migrations


def reset_admin_password(apps, schema_editor):
    temp_password = os.environ.get("SKILLSWAP_ADMIN_TEMP_PASSWORD", "").strip()
    if not temp_password:
        # No recovery requested — no-op so future deploys are unaffected.
        return
    User = apps.get_model("auth", "User")
    try:
        admin = User.objects.get(username="admin")
    except User.DoesNotExist:
        return
    admin.password = make_password(temp_password)
    admin.save(update_fields=["password"])


def noop_reverse(apps, schema_editor):
    # Passwords cannot be un-reset; reverse is intentionally a no-op.
    return


class Migration(migrations.Migration):

    dependencies = [
        ("swaps", "0007_password_reset_requests"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.RunPython(reset_admin_password, noop_reverse),
    ]
