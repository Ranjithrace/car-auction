"""Routes will be added as each API feature is implemented."""
from django.contrib import admin
from django.urls import path
urlpatterns = [path("django-admin/", admin.site.urls)]  # TODO: include /api/ app routers
