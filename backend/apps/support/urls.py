from django.urls import path

from . import views

urlpatterns = [
    path("requests/", views.requests),
    path("requests/<int:pk>/", views.detail),
    path("requests/<int:pk>/cancel/", views.cancel),
    path("chat-widget/", views.chat_widget),
    path("chat-context/", views.chat_context),
]
