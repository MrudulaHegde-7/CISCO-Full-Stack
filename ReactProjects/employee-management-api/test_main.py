from unittest.mock import MagicMock

from fastapi.testclient import TestClient
from pymongo.errors import DuplicateKeyError, ServerSelectionTimeoutError

import main


client = TestClient(main.app)
employee = {
	"emp_id": 101,
	"name": "Alex Morgan",
	"salary": 65000,
	"age": 32,
	"designation": "Software Engineer",
}


def test_employee_crud(monkeypatch):
	collection = MagicMock()
	monkeypatch.setattr(main, "employees", collection)
	document = {"_id": employee["emp_id"], **{key: value for key, value in employee.items() if key != "emp_id"}}
	collection.find.return_value = [document]
	collection.find_one.return_value = document
	collection.find_one_and_update.return_value = document
	collection.delete_many.return_value.deleted_count = 1
	collection.delete_one.return_value.deleted_count = 1

	created = client.post("/addemp", json=employee)
	assert created.status_code == 201
	assert created.json() == employee
	assert client.get("/getallemp").json() == [employee]
	assert client.get("/getempbyid/101").json() == employee
	assert client.put("/updateemp/101", json={key: value for key, value in employee.items() if key != "emp_id"}).json() == employee
	assert client.delete("/deletebyid/101").status_code == 204
	assert client.delete("/deleteall").json() == {"deleted_count": 1}
	collection.insert_one.assert_called_once_with(document)


def test_validation_missing_and_duplicate_employee(monkeypatch):
	collection = MagicMock()
	monkeypatch.setattr(main, "employees", collection)
	collection.find_one.return_value = None
	collection.find_one_and_update.return_value = None
	collection.delete_one.return_value.deleted_count = 0
	collection.insert_one.side_effect = DuplicateKeyError("duplicate")

	assert client.post("/addemp", json={**employee, "salary": -1}).status_code == 422
	assert client.post("/addemp", json={**employee, "name": " "}).status_code == 422
	assert client.post("/addemp", json={**employee, "emp_id": 0}).status_code == 422
	assert client.post("/addemp", json=employee).status_code == 409
	assert client.get("/getempbyid/404").status_code == 404
	assert client.put("/updateemp/404", json={key: value for key, value in employee.items() if key != "emp_id"}).status_code == 404
	assert client.delete("/deletebyid/404").status_code == 404


def test_mongodb_unavailable_returns_service_unavailable(monkeypatch):
	collection = MagicMock()
	collection.find.side_effect = ServerSelectionTimeoutError("MongoDB unavailable")
	monkeypatch.setattr(main, "employees", collection)

	response = client.get("/getallemp")
	assert response.status_code == 503
	assert response.json() == {"detail": "MongoDB is unavailable. Start MongoDB or check MONGO_URI."}