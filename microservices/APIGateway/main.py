import os

import httpx
from fastapi import FastAPI, HTTPException, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

app = FastAPI(title="API Gateway")

DEPARTMENT_SERVICE_URL = os.getenv("DEPARTMENT_SERVICE_URL", "http://127.0.0.1:8002")
EMPLOYEE_SERVICE_URL = os.getenv("EMPLOYEE_SERVICE_URL", "http://127.0.0.1:8001")
HTTP_TIMEOUT_SECONDS = 5.0


class EmployeeCreate(BaseModel):
    emp_id: int = Field(gt=0)
    name: str = Field(min_length=1, max_length=100)
    department: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=200)


@app.get("/")
def home():
    return {"message": "API Gateway Running"}


@app.get("/health")
async def health():
    services = {}

    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
        for name, url in (
            ("department", f"{DEPARTMENT_SERVICE_URL}/"),
            ("employee", f"{EMPLOYEE_SERVICE_URL}/health"),
        ):
            try:
                response = await client.get(url)
                response.raise_for_status()
                services[name] = "ok"
            except (httpx.RequestError, httpx.HTTPStatusError):
                services[name] = "unavailable"

    healthy = all(value == "ok" for value in services.values())
    body = {"status": "ok" if healthy else "degraded", "services": services}
    return JSONResponse(status_code=200 if healthy else 503, content=body)


@app.get("/department/employees")
async def gateway_get_all_employees():
    return await _get(f"{DEPARTMENT_SERVICE_URL}/department/employees")


@app.post("/department/employees", status_code=status.HTTP_201_CREATED)
async def gateway_add_employee(employee: EmployeeCreate):
    try:
        async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
            response = await client.post(
                f"{DEPARTMENT_SERVICE_URL}/department/employees",
                json=employee.model_dump(mode="json"),
            )

            if response.status_code == 409:
                raise HTTPException(status_code=409, detail="Employee ID already exists")

            response.raise_for_status()
            return response.json()
    except HTTPException:
        raise
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=exc.response.status_code, detail="Department Service request failed") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail="Department Service unavailable") from exc


@app.get("/department/employees/{emp_id}")
async def gateway_get_employee(emp_id: int):
    return await _get(f"{DEPARTMENT_SERVICE_URL}/department/employees/{emp_id}")


async def _get(url: str):
    try:
        async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as client:
            response = await client.get(url)

            if response.status_code == 404:
                raise HTTPException(status_code=404, detail="Employee not found")

            response.raise_for_status()
            return response.json()
    except HTTPException:
        raise
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=exc.response.status_code, detail="Downstream service request failed") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail="Department Service unavailable") from exc
