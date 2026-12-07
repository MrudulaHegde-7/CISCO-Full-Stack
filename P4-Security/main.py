import os
import hashlib
import secrets
from pathlib import Path
from typing import Annotated, Any

from bson import ObjectId
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.responses import FileResponse
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, Field, field_validator
from pymongo import MongoClient
from pymongo.collection import Collection
from pymongo.errors import DuplicateKeyError, PyMongoError
from pymongo import ReturnDocument
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().with_name(".env"))

app = FastAPI(title="P4 Employee API")
static_directory = Path(__file__).resolve().parent / "static"
app.mount("/static", StaticFiles(directory=static_directory), name="static")
basic_auth = HTTPBasic()

mongo_client = MongoClient(
	os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017"),
	serverSelectionTimeoutMS=2000,
)
database = mongo_client[os.getenv("MONGODB_DATABASE", "p4_security")]
employee_collection: Collection = database["employees"]
user_collection: Collection = database["users"]


class UserRegistration(BaseModel):
	username: str = Field(min_length=3, max_length=50, pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_.-]*$")
	password: str = Field(min_length=8, max_length=128)

	@field_validator("username")
	@classmethod
	def validate_username(cls, value: str) -> str:
		if not any(character.isalpha() for character in value):
			raise ValueError("Username must contain at least one letter")
		return value

	@field_validator("password")
	@classmethod
	def validate_password(cls, value: str) -> str:
		if not all("!" <= character <= "~" for character in value):
			raise ValueError("Password must use printable ASCII characters without spaces")
		if not (any(character.islower() for character in value)
				and any(character.isupper() for character in value)
				and any(character.isdigit() for character in value)
				and any(not character.isalnum() for character in value)):
			raise ValueError("Password must include uppercase and lowercase letters, a number, and a symbol")
		return value


@app.post("/register", status_code=status.HTTP_201_CREATED)
def register_user(user: UserRegistration) -> dict[str, str]:
	salt = secrets.token_hex(16)
	password_hash = hashlib.pbkdf2_hmac("sha256", user.password.encode("utf-8"), bytes.fromhex(salt), 600_000).hex()
	try:
		user_collection.insert_one({"_id": user.username, "salt": salt, "password_hash": password_hash})
	except DuplicateKeyError as exc:
		raise HTTPException(status_code=409, detail="Username is already registered") from exc
	except PyMongoError as exc:
		raise HTTPException(status_code=503, detail="User database is unavailable") from exc
	return {"username": user.username}


class EmployeeCreate(BaseModel):
	name: str = Field(min_length=2, max_length=100)
	email: EmailStr = Field(max_length=254)
	department: str = Field(min_length=1, max_length=100)

	@field_validator("name", "department", mode="before")
	@classmethod
	def clean_text(cls, value: Any) -> Any:
		if isinstance(value, str):
			value = value.strip()
			if not any(character.isalpha() for character in value) or any(ord(character) < 32 or ord(character) == 127 for character in value):
				raise ValueError("Must contain a letter and no control characters")
		return value


class EmployeeResponse(BaseModel):
	id: str
	name: str
	email: str
	department: str


def require_credentials(
	credentials: Annotated[HTTPBasicCredentials, Depends(basic_auth)],
) -> str:
	try:
		user = user_collection.find_one({"_id": credentials.username})
	except PyMongoError as exc:
		raise HTTPException(
			status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
			detail="User database is unavailable",
		) from exc
	if user is None:
		raise HTTPException(
			status_code=status.HTTP_401_UNAUTHORIZED,
			detail="Invalid username or password",
			headers={"WWW-Authenticate": "Basic"},
		)
	password_hash = hashlib.pbkdf2_hmac("sha256", credentials.password.encode("utf-8"), bytes.fromhex(user["salt"]), 600_000).hex()
	if not secrets.compare_digest(password_hash, user["password_hash"]):
		raise HTTPException(
			status_code=status.HTTP_401_UNAUTHORIZED,
			detail="Invalid username or password",
			headers={"WWW-Authenticate": "Basic"},
		)
	return credentials.username


@app.get("/login")
def login(username: Annotated[str, Depends(require_credentials)]) -> dict[str, str]:
	return {"username": username}


@app.get("/", include_in_schema=False)
def frontend() -> FileResponse:
	return FileResponse(static_directory / "index.html")


def serialize_employee(document: dict[str, Any]) -> EmployeeResponse:
	return EmployeeResponse(
		id=str(document["_id"]),
		name=document["name"],
		email=document["email"],
		department=document["department"],
	)


@app.get("/employees", response_model=list[EmployeeResponse])
def get_employees(
	_: Annotated[str, Depends(require_credentials)],
) -> list[EmployeeResponse]:
	try:
		return [serialize_employee(document) for document in employee_collection.find()]
	except PyMongoError as exc:
		raise HTTPException(
			status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
			detail="Employee database is unavailable",
		) from exc


@app.get("/employees/{employee_id}", response_model=EmployeeResponse)
def get_employee(
	employee_id: str,
	_: Annotated[str, Depends(require_credentials)],
) -> EmployeeResponse:
	if not ObjectId.is_valid(employee_id):
		raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")

	try:
		document = employee_collection.find_one({"_id": ObjectId(employee_id)})
	except PyMongoError as exc:
		raise HTTPException(
			status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
			detail="Employee database is unavailable",
		) from exc
	if document is None:
		raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")
	return serialize_employee(document)


@app.post(
	"/employees",
	response_model=EmployeeResponse,
	status_code=status.HTTP_201_CREATED,
)
def create_employee(
	employee: EmployeeCreate,
	_: Annotated[str, Depends(require_credentials)],
) -> EmployeeResponse:
	document = employee.model_dump()
	try:
		result = employee_collection.insert_one(document)
	except PyMongoError as exc:
		raise HTTPException(
			status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
			detail="Employee database is unavailable",
		) from exc
	document["_id"] = result.inserted_id
	return serialize_employee(document)


@app.put("/employees/{employee_id}", response_model=EmployeeResponse)
def update_employee(
	employee_id: str,
	employee: EmployeeCreate,
	_: Annotated[str, Depends(require_credentials)],
) -> EmployeeResponse:
	if not ObjectId.is_valid(employee_id):
		raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")

	try:
		document = employee_collection.find_one_and_update(
			{"_id": ObjectId(employee_id)},
			{"$set": employee.model_dump()},
			return_document=ReturnDocument.AFTER,
		)
	except PyMongoError as exc:
		raise HTTPException(
			status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
			detail="Employee database is unavailable",
		) from exc
	if document is None:
		raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")
	return serialize_employee(document)


@app.delete("/employees/{employee_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_employee(
	employee_id: str,
	_: Annotated[str, Depends(require_credentials)],
) -> None:
	if not ObjectId.is_valid(employee_id):
		raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")

	try:
		result = employee_collection.delete_one({"_id": ObjectId(employee_id)})
	except PyMongoError as exc:
		raise HTTPException(
			status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
			detail="Employee database is unavailable",
		) from exc
	if result.deleted_count == 0:
		raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")
