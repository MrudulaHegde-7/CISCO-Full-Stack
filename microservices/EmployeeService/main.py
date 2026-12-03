from fastapi import FastAPI, HTTPException, status
from pydantic import BaseModel, Field
from pymongo.errors import PyMongoError

from database import employees

app = FastAPI(title="Employee Service")


class EmployeeCreate(BaseModel):
    emp_id: int = Field(gt=0)
    name: str = Field(min_length=1, max_length=100)
    department: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=200)


@app.get("/")
def home():
    return {"message": "Employee Service Running"}


@app.get("/health")
def health():
    try:
        employees.database.client.admin.command("ping")
        return {"status": "ok", "database": "connected"}
    except PyMongoError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc


@app.get("/employees")
def get_all_employees():
    try:
        return list(employees.find({}, {"_id": 0}).sort("emp_id", 1))
    except PyMongoError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc


@app.post("/employees", status_code=status.HTTP_201_CREATED)
def add_employee(employee: EmployeeCreate):
    try:
        if employees.find_one({"emp_id": employee.emp_id}, {"_id": 1}):
            raise HTTPException(status_code=409, detail="Employee ID already exists")

        employees.insert_one(employee.model_dump())
        return employee.model_dump()
    except HTTPException:
        raise
    except PyMongoError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc


@app.get("/employees/{emp_id}")
def get_employee(emp_id: int):
    try:
        employee = employees.find_one({"emp_id": emp_id}, {"_id": 0})
    except PyMongoError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc

    if employee is None:
        raise HTTPException(status_code=404, detail="Employee not found")

    return employee