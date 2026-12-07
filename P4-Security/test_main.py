from types import SimpleNamespace

from bson import ObjectId
from fastapi.testclient import TestClient
from pymongo.errors import DuplicateKeyError
import pytest

import main


class FakeUserCollection:
    def __init__(self):
        self.documents = {}

    def insert_one(self, document):
        if document["_id"] in self.documents:
            raise DuplicateKeyError("duplicate username")
        self.documents[document["_id"]] = document

    def find_one(self, query):
        return self.documents.get(query["_id"])


@pytest.fixture(autouse=True)
def users(monkeypatch):
    collection = FakeUserCollection()
    monkeypatch.setattr(main, "user_collection", collection)
    return collection


class FakeEmployeeCollection:
    def __init__(self):
        self.documents = []

    def find(self):
        return list(self.documents)

    def find_one(self, query):
        return next(
            (document for document in self.documents if document["_id"] == query["_id"]),
            None,
        )

    def find_one_and_update(self, query, update, return_document):
        document = self.find_one(query)
        if document is None:
            return None
        document.update(update["$set"])
        return document

    def delete_one(self, query):
        document = self.find_one(query)
        if document is None:
            return SimpleNamespace(deleted_count=0)
        self.documents.remove(document)
        return SimpleNamespace(deleted_count=1)

    def insert_one(self, document):
        stored = {**document, "_id": ObjectId()}
        self.documents.append(stored)
        return SimpleNamespace(inserted_id=stored["_id"])


def test_employee_routes_require_http_basic_auth():
    response = TestClient(main.app).get("/employees")

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Basic"


def test_employee_can_be_created_and_listed(monkeypatch):
    collection = FakeEmployeeCollection()
    monkeypatch.setattr(main, "employee_collection", collection)
    monkeypatch.setenv("API_USERNAME", "test-user")
    monkeypatch.setenv("API_PASSWORD", "test-password")
    client = TestClient(main.app)
    auth = ("test-user", "Test-password1!")
    client.post("/register", json={"username": auth[0], "password": auth[1]})

    created = client.post(
        "/employees",
        auth=auth,
        json={"name": "Avery Chen", "email": "avery@example.com", "department": "IT"},
    )
    listed = client.get("/employees", auth=auth)

    assert created.status_code == 201
    assert created.json()["id"]
    assert listed.status_code == 200
    assert listed.json() == [created.json()]


def test_invalid_credentials_are_rejected(monkeypatch):
    monkeypatch.setenv("API_USERNAME", "test-user")
    monkeypatch.setenv("API_PASSWORD", "test-password")

    client = TestClient(main.app)
    client.post("/register", json={"username": "test-user", "password": "Test-password1!"})
    response = client.get("/employees", auth=("test-user", "wrong"))

    assert response.status_code == 401


def test_employee_can_be_updated_and_deleted(monkeypatch):
    collection = FakeEmployeeCollection()
    monkeypatch.setattr(main, "employee_collection", collection)
    monkeypatch.setenv("API_USERNAME", "test-user")
    monkeypatch.setenv("API_PASSWORD", "test-password")
    client = TestClient(main.app)
    auth = ("test-user", "Test-password1!")
    client.post("/register", json={"username": auth[0], "password": auth[1]})
    created = client.post(
        "/employees",
        auth=auth,
        json={"name": "Avery Chen", "email": "avery@example.com", "department": "IT"},
    )
    employee_id = created.json()["id"]

    updated = client.put(
        f"/employees/{employee_id}",
        auth=auth,
        json={"name": "Avery Chen", "email": "avery@example.com", "department": "Security"},
    )
    deleted = client.delete(f"/employees/{employee_id}", auth=auth)
    missing = client.get(f"/employees/{employee_id}", auth=auth)

    assert updated.status_code == 200
    assert updated.json()["department"] == "Security"
    assert deleted.status_code == 204
    assert missing.status_code == 404


def test_registration_and_login(users):
    client = TestClient(main.app)
    credentials = {"username": "new-user", "password": "Secure-password1!"}

    assert client.get("/login", auth=("new-user", "Secure-password1!")).status_code == 401
    assert client.post("/register", json=credentials).status_code == 201
    assert users.documents["new-user"]["password_hash"] != credentials["password"]
    assert client.post("/register", json=credentials).status_code == 409
    assert client.get("/login", auth=("new-user", "wrong-password")).status_code == 401
    assert client.get("/login", auth=("new-user", "Secure-password1!")).json() == {"username": "new-user"}
    assert client.post("/register", json={"username": "other", "password": "short"}).status_code == 422


def test_frontend_is_served():
    response = TestClient(main.app).get("/")

    assert response.status_code == 200
    assert "Welcome back" in response.text


@pytest.mark.parametrize("username,password", [
    ("ab", "Secure-password1!"),
    ("1234", "Secure-password1!"),
    (".invalid", "Secure-password1!"),
    ("valid-user", "password"),
    ("valid-user", "Password123"),
    ("valid-user", "Password 1!"),
    ("valid-user", "Password1!\u00e9"),
])
def test_invalid_registration_is_rejected(username, password):
    response = TestClient(main.app).post("/register", json={"username": username, "password": password})
    assert response.status_code == 422


@pytest.mark.parametrize("employee", [
    {"name": "  ", "email": "person@example.com", "department": "IT"},
    {"name": "A", "email": "person@example.com", "department": "IT"},
    {"name": "123", "email": "person@example.com", "department": "IT"},
    {"name": "Jane Doe", "email": "not-an-email", "department": "IT"},
    {"name": "Jane Doe", "email": "person@example.com", "department": "   "},
    {"name": "Jane Doe", "email": "person@example.com", "department": "IT\nSecurity"},
])
def test_invalid_employee_is_rejected(employee):
    main.app.dependency_overrides[main.require_credentials] = lambda: "test-user"
    try:
        client = TestClient(main.app)
        assert client.post("/employees", json=employee).status_code == 422
        assert client.put(f"/employees/{ObjectId()}", json=employee).status_code == 422
    finally:
        main.app.dependency_overrides.clear()


def test_employee_fields_are_trimmed(monkeypatch):
    collection = FakeEmployeeCollection()
    monkeypatch.setattr(main, "employee_collection", collection)
    main.app.dependency_overrides[main.require_credentials] = lambda: "test-user"
    try:
        response = TestClient(main.app).post("/employees", json={"name": "  Jane Doe  ", "email": "jane@example.com", "department": "  IT  "})
        assert response.status_code == 201
        assert response.json()["name"] == "Jane Doe"
        assert response.json()["department"] == "IT"
    finally:
        main.app.dependency_overrides.clear()