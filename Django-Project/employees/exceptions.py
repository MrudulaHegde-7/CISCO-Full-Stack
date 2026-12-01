import logging

from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler


logger = logging.getLogger(__name__)


class EmployeeNotFound(Exception):
    def __init__(self):
        super().__init__("Employee not found.")


class DuplicateEmployeeId(Exception):
    def __init__(self):
        super().__init__("An employee with this id already exists.")


class EmployeeIdMismatch(Exception):
    def __init__(self):
        super().__init__("The body id must match the URL id.")


def employee_exception_handler(exc, context):
    statuses = {EmployeeNotFound: 404, DuplicateEmployeeId: 409, EmployeeIdMismatch: 400}
    for exception_type, status in statuses.items():
        if isinstance(exc, exception_type):
            return Response({"error": str(exc)}, status=status)

    response = exception_handler(exc, context)
    if response is not None:
        if isinstance(exc, ValidationError):
            fields = response.data
            if not isinstance(fields, dict):
                fields = {"non_field_errors": fields}
            response.data = {"error": "Invalid employee details.", "fields": fields}
        else:
            response.data = {"error": str(response.data.get("detail", "Request failed."))}
        return response

    logger.error("Unexpected employee API error", exc_info=(type(exc), exc, exc.__traceback__))
    return Response({"error": "An unexpected error occurred. Please try again."}, status=500)