SECRET_KEY = "local-development-only-not-for-production"
DEBUG = True
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]
ROOT_URLCONF = "employee_project.urls"
INSTALLED_APPS = [
	"django.contrib.staticfiles",
	"rest_framework",
	"drf_spectacular",
	"drf_spectacular_sidecar",
	"employees",
]
MIDDLEWARE = ["django.middleware.common.CommonMiddleware"]
USE_TZ = True
STATIC_URL = "/static/"
TEMPLATES = [
	{
		"BACKEND": "django.template.backends.django.DjangoTemplates",
		"APP_DIRS": True,
	},
]
REST_FRAMEWORK = {
	"DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
	"EXCEPTION_HANDLER": "employees.exceptions.employee_exception_handler",
	"DEFAULT_AUTHENTICATION_CLASSES": [],
	"DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
	"UNAUTHENTICATED_USER": None,
}
SPECTACULAR_SETTINGS = {
	"TITLE": "Employee API",
	"DESCRIPTION": "Employee GET and POST endpoints backed by an in-memory list.",
	"VERSION": "1.0.0",
	"SWAGGER_UI_DIST": "SIDECAR",
	"SWAGGER_UI_FAVICON_HREF": "SIDECAR",
}