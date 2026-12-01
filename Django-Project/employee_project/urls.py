from django.urls import path
from django.views.generic import TemplateView
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from employees.views import employee_detail, employee_list


urlpatterns = [
    path("", TemplateView.as_view(template_name="employees/index.html"), name="employee-home"),
    path("employees/", employee_list, name="employee-list"),
    path("employees/<int:id>/", employee_detail, name="employee-detail"),
    path("schema/", SpectacularAPIView.as_view(), name="schema"),
    path("swagger/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
]