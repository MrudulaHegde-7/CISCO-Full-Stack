from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import JSONParser
from rest_framework.response import Response

from . import services
from .serializers import EmployeeErrorSerializer, EmployeeSerializer


error_schema = EmployeeErrorSerializer


@extend_schema_view(
    get=extend_schema(
        summary="List employees",
        responses={200: EmployeeSerializer(many=True), 500: error_schema},
    ),
    post=extend_schema(
        summary="Add an employee",
        request={"application/json": EmployeeSerializer},
        responses={201: EmployeeSerializer, 400: error_schema, 409: error_schema, 415: error_schema, 500: error_schema},
    ),
)
@api_view(["GET", "POST"])
@parser_classes([JSONParser])
def employee_list(request):
    if request.method == "GET":
        return Response(services.list_employees())
    return Response(services.create_employee(request.data), status=201)


@extend_schema_view(
    get=extend_schema(
        summary="Get an employee by ID",
        responses={200: EmployeeSerializer, 404: error_schema, 500: error_schema},
    ),
    put=extend_schema(
        summary="Update an employee by ID",
        description="Provide all five fields. The body ID must match the URL ID.",
        request={"application/json": EmployeeSerializer},
        responses={200: EmployeeSerializer, 400: error_schema, 404: error_schema, 415: error_schema, 500: error_schema},
    ),
    delete=extend_schema(
        summary="Delete an employee by ID",
        responses={204: None, 404: error_schema, 500: error_schema},
    ),
)
@api_view(["GET", "PUT", "DELETE"])
@parser_classes([JSONParser])
def employee_detail(request, id: int):
    if request.method == "GET":
        return Response(services.get_employee(id))
    if request.method == "DELETE":
        services.delete_employee(id)
        return Response(status=204)
    return Response(services.update_employee(id, request.data))