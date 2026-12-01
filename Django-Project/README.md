# Django Employee API

A simple Django JSON API storing employee details in a Python list. No database
or migrations are needed. Python 3.10 or newer is required.

## Layered Architecture

```text
HTML/CSS/JS or Swagger
        |
URL routing -> views.py (HTTP requests and responses)
                  |
              services.py (validation and business rules)
                  |          |
                  |      serializers.py (strict field validation)
                  |
              repository.py (list-backed CRUD storage)

Raised exceptions -> exceptions.py -> consistent JSON error response
```

Views only dispatch requests and return responses. Services validate input and
enforce the fixed employee ID rule. The repository owns list access and checks
duplicate/missing IDs. It returns copies so callers cannot accidentally mutate
stored records. A lock protects each storage operation within one process;
multiple server workers still do not share data.

## Validation and Errors

Validation is enforced by the backend, not just the HTML form. All five fields
are required. IDs and ages must be actual integers (not booleans or strings).
Salary must be a finite, non-negative JSON number. Name and designation must be
strings with 1-200 characters after trimming whitespace. Numeric strings are
rejected, and invalid input never changes the stored employee.

The centralized exception handler returns an `error` string for all API errors.
Validation errors additionally contain field-specific messages, displayed by
the frontend:

```json
{
  "error": "Invalid employee details.",
  "fields": {"age": ["Ensure this value is greater than or equal to 0."]}
}
```

Status codes: 400 for invalid input or mismatched IDs, 404 for missing employees,
409 for duplicate IDs, 415 for unsupported content types, and 405 for unsupported
methods. Unexpected API errors are logged with their traceback and return a
generic 500 JSON response without exposing internal details.

## Run

```bash
cd Django-Project
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python manage.py runserver
```

## Employee Frontend

Open http://127.0.0.1:8000/ after starting Django. The HTML, CSS, and JavaScript
frontend supports adding, viewing, editing, and deleting employees, with search,
designation filtering, and sorting. Edit forms keep the ID fixed. No separate
frontend server is needed; requests use the same Django server.

The page uses hosted Google Fonts and Lucide icons. CRUD functionality does not
depend on these assets, but their appearance requires an internet connection.

## API Endpoints

| Method | URL | Result |
| --- | --- | --- |
| GET | /employees/ | Return all employees (200) |
| POST | /employees/ | Add an employee (201) |
| GET | /employees/{id}/ | Return one employee (200) |
| PUT | /employees/{id}/ | Update one employee (200) |
| DELETE | /employees/{id}/ | Delete one employee (204, empty body) |

All five fields are required for POST and PUT. IDs must be unique positive integers; age must be
a non-negative integer; salary must be a finite non-negative number; name and
designation must be non-empty strings. Invalid input returns 400, duplicate IDs
return 409, and non-JSON POST or PUT requests return 415. Missing employees return
404. PUT replaces the employee details; the body ID must match the URL ID and
cannot be changed. Failed updates leave the stored employee unchanged.

```bash
curl -X POST http://127.0.0.1:8000/employees/ \
  -H 'Content-Type: application/json' \
  -d '{"id":1,"name":"Alice","age":28,"salary":50000,"designation":"Developer"}'

curl http://127.0.0.1:8000/employees/
```

## Swagger UI

Open http://127.0.0.1:8000/swagger/ while the server is running.

1. Expand POST /employees/ and click **Try it out**.
2. Enter the JSON below and click **Execute**. Expect status 201.
3. Expand GET /employees/, click **Try it out**, then **Execute** to see the list.
4. Use GET /employees/{id}/ with the employee ID to retrieve one employee.
5. Use PUT /employees/{id}/ with the same ID and all five JSON fields to update it.
6. Use DELETE /employees/{id}/ with that ID to delete it. Expect status 204.

```json
{"id": 1, "name": "Alice", "age": 28, "salary": 50000, "designation": "Developer"}
```

Use a different ID if the employee already exists. The OpenAPI schema is available
at http://127.0.0.1:8000/schema/. Django REST Framework and drf-spectacular provide
the API documentation; Swagger assets are served locally by the sidecar package.

## Tests

```bash
python manage.py test employees
```

This is a local learning example without authentication or CSRF protection.
Data exists only in the current server process and is lost on restart or reload.
Multiple worker processes do not share the list. Use a database, authentication,
and appropriate CSRF protection for a production application.