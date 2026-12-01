from threading import RLock

from .exceptions import DuplicateEmployeeId, EmployeeNotFound


employees = []
_lock = RLock()


def list_employees():
    with _lock:
        return [employee.copy() for employee in employees]


def get_employee(employee_id):
    with _lock:
        for employee in employees:
            if employee["id"] == employee_id:
                return employee.copy()
    raise EmployeeNotFound()


def create_employee(employee):
    with _lock:
        if any(existing["id"] == employee["id"] for existing in employees):
            raise DuplicateEmployeeId()
        employees.append(employee.copy())
        return employee.copy()


def update_employee(employee_id, employee):
    with _lock:
        for index, existing in enumerate(employees):
            if existing["id"] == employee_id:
                employees[index] = employee.copy()
                return employee.copy()
    raise EmployeeNotFound()


def delete_employee(employee_id):
    with _lock:
        for index, employee in enumerate(employees):
            if employee["id"] == employee_id:
                del employees[index]
                return
    raise EmployeeNotFound()