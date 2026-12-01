from . import repository
from .exceptions import EmployeeIdMismatch
from .serializers import EmployeeSerializer


def validate_employee(data):
    serializer = EmployeeSerializer(data=data)
    serializer.is_valid(raise_exception=True)
    return dict(serializer.validated_data)


def list_employees():
    return repository.list_employees()


def get_employee(employee_id):
    return repository.get_employee(employee_id)


def create_employee(data):
    return repository.create_employee(validate_employee(data))


def update_employee(employee_id, data):
    repository.get_employee(employee_id)
    employee = validate_employee(data)
    if employee["id"] != employee_id:
        raise EmployeeIdMismatch()
    return repository.update_employee(employee_id, employee)


def delete_employee(employee_id):
    repository.delete_employee(employee_id)