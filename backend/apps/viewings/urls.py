from django.urls import path

from . import views

urlpatterns = [
    path("mine/", views.mine),
    path("incoming/", views.incoming),
    path("auctions/<int:pk>/", views.create),
    path("<int:pk>/respond/", views.response),
]
