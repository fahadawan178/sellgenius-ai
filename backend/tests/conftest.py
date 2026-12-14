import os
import sys
import tempfile

# Point the app at a throwaway SQLite DB before importing it.
_tmp = tempfile.mkdtemp(prefix="sellgenius-test-")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/test.db"
os.environ["SEED_DEMO"] = "true"
os.environ["SECRET_KEY"] = "test-secret"
os.environ.pop("OPENAI_API_KEY", None)

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

API = "/api/v1"


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


def login(client, email, password):
    r = client.post(f"{API}/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


def auth(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="session")
def merchant(client):
    data = login(client, "merchant@sellgenius.ai", "Merchant@123")
    shops = client.get(f"{API}/shops/mine", headers=auth(data["access_token"])).json()
    assert shops and shops[0]["slug"] == "urbankart"
    return {"token": data["access_token"], "headers": auth(data["access_token"]),
            "user": data["user"], "shop": shops[0]}


@pytest.fixture(scope="session")
def merchant2(client):
    data = login(client, "merchant2@sellgenius.ai", "Merchant@123")
    shops = client.get(f"{API}/shops/mine", headers=auth(data["access_token"])).json()
    assert shops and shops[0]["slug"] == "technova"
    return {"token": data["access_token"], "headers": auth(data["access_token"]),
            "user": data["user"], "shop": shops[0]}


@pytest.fixture(scope="session")
def admin(client):
    data = login(client, "admin@sellgenius.ai", "Admin@123")
    return {"token": data["access_token"], "headers": auth(data["access_token"]),
            "user": data["user"]}
