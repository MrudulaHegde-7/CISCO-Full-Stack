import os

from fastapi import FastAPI, HTTPException, Request, Response, status
from pydantic import BaseModel, Field, field_validator
from pymongo import MongoClient, ReturnDocument
from pymongo.errors import DuplicateKeyError, ServerSelectionTimeoutError
from fastapi.responses import JSONResponse


app = FastAPI(title="Employee Management API", version="1.0.0")
client = MongoClient(
	os.getenv("MONGO_URI", "mongodb://localhost:27017"),
	serverSelectionTimeoutMS=3000,
)
database = client[os.getenv("MONGO_DB", "employee_management")]
employees = database["employees"]


@app.exception_handler(ServerSelectionTimeoutError)
async def mongodb_unavailable(_request: Request, _exception: ServerSelectionTimeoutError):
	return JSONResponse(
		status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
		content={"detail": "MongoDB is unavailable. Start MongoDB or check MONGO_URI."},
	)


class EmployeeFields(BaseModel):
	name: str = Field(min_length=1)
	salary: float = Field(ge=0)
	age: int = Field(ge=0, le=130)
	designation: str = Field(min_length=1)

	@field_validator("name", "designation")
	@classmethod
	def validate_text(cls, value: str) -> str:
		value = value.strip()
		if not value:
			raise ValueError("Must not be blank")
		return value


class EmployeeCreate(EmployeeFields):
	emp_id: int = Field(strict=True, gt=0)


class EmployeeResponse(EmployeeCreate):
	pass


def employee_document(document: dict) -> dict:
	return {
		"emp_id": document["_id"],
		"name": document["name"],
		"salary": document["salary"],
		"age": document["age"],
		"designation": document["designation"],
	}


@app.post("/addemp", response_model=EmployeeResponse, status_code=status.HTTP_201_CREATED)
def addemp(employee: EmployeeCreate):
	document = employee.model_dump(exclude={"emp_id"})
	document["_id"] = employee.emp_id
	try:
		employees.insert_one(document)
	except DuplicateKeyError:
		raise HTTPException(status_code=409, detail="Employee ID already exists")
	return employee_document(document)


@app.get("/getallemp", response_model=list[EmployeeResponse])
def getallemp():
	return [employee_document(document) for document in employees.find()]


@app.get("/getempbyid/{emp_id}", response_model=EmployeeResponse)
def getempbyid(emp_id: int):
	document = employees.find_one({"_id": emp_id})
	if document is None:
		raise HTTPException(status_code=404, detail="Employee not found")
	return employee_document(document)


@app.put("/updateemp/{emp_id}", response_model=EmployeeResponse)
def updateemp(emp_id: int, employee: EmployeeFields):
	document = employees.find_one_and_update(
		{"_id": emp_id},
		{"$set": employee.model_dump()},
		return_document=ReturnDocument.AFTER,
	)
	if document is None:
		raise HTTPException(status_code=404, detail="Employee not found")
	return employee_document(document)


@app.delete("/deleteall")
def deleteall():
	result = employees.delete_many({})
	return {"deleted_count": result.deleted_count}


@app.delete("/deletebyid/{emp_id}", status_code=status.HTTP_204_NO_CONTENT)
def deletebyid(emp_id: int):
	result = employees.delete_one({"_id": emp_id})
	if result.deleted_count == 0:
		raise HTTPException(status_code=404, detail="Employee not found")
	return Response(status_code=status.HTTP_204_NO_CONTENT)