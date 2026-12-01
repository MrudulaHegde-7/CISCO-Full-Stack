# Employee Management API

A FastAPI and MongoDB CRUD API for employee records.

Employee fields:

- `emp_id`: unique positive integer
- `name`: non-empty employee name
- `salary`: non-negative number
- `age`: integer from 0 to 130
- `designation`: non-empty job title

## Run

Start MongoDB, then from this directory install dependencies and start the API:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

On Windows, activate the environment with `.venv\\Scripts\\activate`.
The default connection is `mongodb://localhost:27017`, database `employee_management`, collection `employees`. Set `MONGO_URI` or `MONGO_DB` to override these defaults.

Open http://127.0.0.1:8000/docs for interactive Swagger documentation.

## Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/addemp` | Add an employee |
| `GET` | `/getallemp` | Get all employees |
| `GET` | `/getempbyid/{emp_id}` | Get one employee |
| `PUT` | `/updateemp/{emp_id}` | Replace employee details |
| `DELETE` | `/deleteall` | Delete all employees |
| `DELETE` | `/deletebyid/{emp_id}` | Delete one employee |

Example request body for adding an employee:

```json
{
  "emp_id": 101,
  "name": "Alex Morgan",
  "salary": 65000,
  "age": 32,
  "designation": "Software Engineer"
}
```

The update endpoint accepts `name`, `salary`, `age`, and `designation`; `emp_id` is not changed. Duplicate IDs return `409`, missing employee IDs return `404`, and invalid input returns `422`.

## Tests

Run the API tests without a live MongoDB server:

```bash
pytest
```