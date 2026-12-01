import math

from rest_framework import serializers


class StrictIntegerField(serializers.IntegerField):
    def to_internal_value(self, data):
        if type(data) is not int:
            self.fail("invalid")
        return super().to_internal_value(data)


class StrictSalaryField(serializers.FloatField):
    def to_internal_value(self, data):
        if type(data) not in (int, float):
            self.fail("invalid")
        try:
            value = super().to_internal_value(data)
        except OverflowError:
            self.fail("invalid")
        if not math.isfinite(value):
            raise serializers.ValidationError("Salary must be a finite number.")
        return value


class StrictTextField(serializers.CharField):
    def to_internal_value(self, data):
        if not isinstance(data, str):
            self.fail("invalid")
        return super().to_internal_value(data)


class EmployeeSerializer(serializers.Serializer):
    id = StrictIntegerField(min_value=1)
    name = StrictTextField(max_length=200)
    age = StrictIntegerField(min_value=0)
    salary = StrictSalaryField(min_value=0)
    designation = StrictTextField(max_length=200)


class EmployeeErrorSerializer(serializers.Serializer):
    error = serializers.CharField()
    fields = serializers.DictField(
        child=serializers.ListField(child=serializers.CharField()), required=False
    )