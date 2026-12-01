import json
from unittest.mock import patch

from django.test import SimpleTestCase
from django.urls import reverse

from . import repository, services
from .exceptions import EmployeeIdMismatch, EmployeeNotFound
from .repository import employees


class EmployeeEndpointTests(SimpleTestCase):
    def setUp(self):
        employees.clear()
        self.addCleanup(employees.clear)
        self.url = reverse("employee-list")
        self.employee = {
            "id": 1,
            "name": "Alice",
            "age": 28,
            "salary": 50000,
            "designation": "Developer",
        }

    def test_get_empty_list(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [])

    def test_frontend_page_loads(self):
        response = self.client.get(reverse("employee-home"))
        self.assertEqual(response.status_code, 200)
        self.assertTemplateUsed(response, "employees/index.html")
        self.assertContains(response, "Employee directory")
        self.assertContains(response, "/static/employees/app.js")
        self.assertContains(response, "/static/employees/styles.css")

    def test_post_employee_then_get(self):
        response = self.client.post(self.url, self.employee, content_type="application/json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json(), self.employee)
        self.assertEqual(self.client.get(self.url).json(), [self.employee])

    def test_duplicate_id(self):
        self.client.post(self.url, self.employee, content_type="application/json")
        response = self.client.post(self.url, self.employee, content_type="application/json")
        self.assertEqual(response.status_code, 409)
        self.assertEqual(len(employees), 1)

    def test_invalid_payloads(self):
        payloads = [
            "not json", "[]", "{}",
            json.dumps({**self.employee, "id": True}),
            json.dumps({**self.employee, "age": -1}),
            json.dumps({**self.employee, "salary": "50000"}),
            json.dumps({**self.employee, "salary": float("nan")}),
            json.dumps({**self.employee, "name": " "}),
            json.dumps({**self.employee, "designation": None}),
        ]
        for payload in payloads:
            with self.subTest(payload=payload):
                response = self.client.post(self.url, payload, content_type="application/json")
                self.assertEqual(response.status_code, 400)
                self.assertEqual(employees, [])

    def test_unsupported_content_type_and_method(self):
        self.assertEqual(self.client.post(self.url, self.employee).status_code, 415)
        self.assertEqual(self.client.delete(self.url).status_code, 405)

    def test_crud_by_id(self):
        detail_url = reverse("employee-detail", kwargs={"id": 1})
        other = {**self.employee, "id": 2, "name": "Bob"}
        self.client.post(self.url, other, content_type="application/json")
        self.assertEqual(
            self.client.post(self.url, self.employee, content_type="application/json").status_code,
            201,
        )
        response = self.client.get(detail_url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), self.employee)

        updated = {**self.employee, "age": 29, "salary": 65000, "designation": "Manager"}
        response = self.client.put(detail_url, updated, content_type="application/json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), updated)
        self.assertEqual(self.client.get(detail_url).json(), updated)
        self.assertEqual(self.client.get(self.url).json(), [other, updated])

        response = self.client.delete(detail_url)
        self.assertEqual(response.status_code, 204)
        self.assertEqual(response.content, b"")
        self.assertEqual(self.client.get(detail_url).status_code, 404)
        self.assertEqual(self.client.get(self.url).json(), [other])

    def test_missing_employee(self):
        detail_url = reverse("employee-detail", kwargs={"id": 999})
        for method in (self.client.get, self.client.put, self.client.delete):
            with self.subTest(method=method.__name__):
                response = method(detail_url)
                self.assertEqual(response.status_code, 404)
                self.assertEqual(response.json(), {"error": "Employee not found."})
        self.assertEqual(employees, [])

    def test_invalid_update_preserves_employee(self):
        self.client.post(self.url, self.employee, content_type="application/json")
        detail_url = reverse("employee-detail", kwargs={"id": 1})
        payloads = [
            "not json", "[]", "{}",
            json.dumps({**self.employee, "id": 2}),
            json.dumps({**self.employee, "age": -1}),
            json.dumps({**self.employee, "salary": float("inf")}),
            json.dumps({**self.employee, "designation": ""}),
        ]
        for payload in payloads:
            with self.subTest(payload=payload):
                response = self.client.put(detail_url, payload, content_type="application/json")
                self.assertEqual(response.status_code, 400)
                self.assertEqual(employees, [self.employee])
        self.assertEqual(
            self.client.put(detail_url, "plain text", content_type="text/plain").status_code, 415
        )
        self.assertEqual(self.client.post(detail_url).status_code, 405)
        self.assertEqual(employees, [self.employee])

    def test_openapi_schema_documents_get_and_post(self):
        response = self.client.get(reverse("schema"), HTTP_ACCEPT="application/vnd.oai.openapi+json")
        self.assertEqual(response.status_code, 200)
        schema = response.json()
        operations = schema["paths"]["/employees/"]
        self.assertIn("get", operations)
        self.assertIn("201", operations["post"]["responses"])
        self.assertEqual(
            list(operations["post"]["requestBody"]["content"]), ["application/json"]
        )
        self.assertEqual(
            set(schema["components"]["schemas"]["Employee"]["required"]),
            set(self.employee),
        )
        detail = schema["paths"]["/employees/{id}/"]
        self.assertEqual(set(detail), {"get", "put", "delete"})
        for method in detail.values():
            self.assertEqual(method["parameters"][0]["name"], "id")
            self.assertTrue(method["parameters"][0]["required"])
            self.assertIn("404", method["responses"])
        self.assertNotIn("content", detail["delete"]["responses"]["204"])

    def test_swagger_ui_loads(self):
        response = self.client.get(reverse("swagger-ui"))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "SwaggerUIBundle")
        self.assertContains(response, "drf_spectacular_sidecar/swagger-ui-dist/swagger-ui-bundle.js")

    def test_validation_errors_include_field_details(self):
        payloads = [
            ({**self.employee, "id": "1"}, "id"),
            ({**self.employee, "age": True}, "age"),
            ({**self.employee, "age": 1.5}, "age"),
            ({**self.employee, "salary": True}, "salary"),
            ({**self.employee, "salary": -1}, "salary"),
            ({**self.employee, "name": 123}, "name"),
            ({**self.employee, "name": "a" * 201}, "name"),
            ({**self.employee, "designation": " "}, "designation"),
        ]
        for payload, field in payloads:
            with self.subTest(field=field, payload=payload):
                response = self.client.post(self.url, payload, content_type="application/json")
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response.json()["error"], "Invalid employee details.")
                self.assertIn(field, response.json()["fields"])
                self.assertEqual(employees, [])

    def test_transport_errors_use_consistent_error_format(self):
        for response in (
            self.client.post(self.url, "not json", content_type="application/json"),
            self.client.post(self.url, "text", content_type="text/plain"),
            self.client.delete(self.url),
        ):
            self.assertEqual(set(response.json()), {"error"})
            self.assertIsInstance(response.json()["error"], str)

    def test_unexpected_exceptions_are_logged_and_do_not_leak_details(self):
        with patch("employees.services.list_employees", side_effect=RuntimeError("private details")):
            with self.assertLogs("employees.exceptions", level="ERROR") as logs:
                response = self.client.get(self.url)
        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.json(), {"error": "An unexpected error occurred. Please try again."})
        self.assertIn("private details", " ".join(logs.output))

    def test_service_enforces_id_rule_without_http(self):
        services.create_employee(self.employee)
        with self.assertRaises(EmployeeIdMismatch):
            services.update_employee(1, {**self.employee, "id": 2})
        self.assertEqual(services.get_employee(1), self.employee)
        services.delete_employee(1)
        with self.assertRaises(EmployeeNotFound):
            services.get_employee(1)

    def test_repository_returns_copies(self):
        employee = self.employee.copy()
        repository.create_employee(employee)
        employee["name"] = "Changed outside repository"
        fetched = repository.get_employee(1)
        fetched["name"] = "Changed copy"
        listed = repository.list_employees()
        listed.clear()
        self.assertEqual(repository.get_employee(1), self.employee)