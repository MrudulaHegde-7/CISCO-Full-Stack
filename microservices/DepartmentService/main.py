import os

import httpx
from fastapi import FastAPI, HTTPException, status
from pydantic import BaseModel, Field

app = FastAPI(title="Department Service")

EMPLOYEE_SERVICE_URL = os.getenv("EMPLOYEE_SERVICE_URL", "http://127.0.0.1:8001")
HTTP_TIMEOUT_SECONDS = 5.0


class EmployeeCreate(BaseModel):
    emp_id: int = Field(gt=0)
    name: str = Field(min_length=1, max_length=100)
    department: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=200)


@app.get("/")
def home():
    return {"message": "Department Service Running"}


@app.get("/department/employee-service/health")
async def employee_service_health():
    try:
        async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
            response = await client.get(f"{EMPLOYEE_SERVICE_URL}/health")
            response.raise_for_status()
            return response.json()
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail="Employee Service unavailable") from exc


@app.get("/department/employees")
async def get_all_employees():
    try:
        async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
            response = await client.get(f"{EMPLOYEE_SERVICE_URL}/employees")
            response.raise_for_status()
            return response.json()
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=exc.response.status_code, detail="Employee Service request failed") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail="Employee Service unavailable") from exc


@app.post("/department/employees", status_code=status.HTTP_201_CREATED)
async def add_employee(employee: EmployeeCreate):
    try:
        async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
            response = await client.post(
                f"{EMPLOYEE_SERVICE_URL}/employees",
                json=employee.model_dump(mode="json"),
            )

            if response.status_code == 409:
                raise HTTPException(status_code=409, detail="Employee ID already exists")

            response.raise_for_status()
            return response.json()
    except HTTPException:
        raise
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=exc.response.status_code, detail="Employee Service request failed") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail="Employee Service unavailable") from exc


@app.get("/department/employees/{emp_id}")
async def get_employee(emp_id: int):
    try:
        async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
            response = await client.get(f"{EMPLOYEE_SERVICE_URL}/employees/{emp_id}")

            if response.status_code == 404:
                raise HTTPException(status_code=404, detail="Employee not found")

            response.raise_for_status()
            return response.json()
    except HTTPException:
        raise
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=exc.response.status_code, detail="Employee Service request failed") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail="Employee Service unavailable") from exc