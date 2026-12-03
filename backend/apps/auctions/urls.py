from django.urls import path
from . import views
urlpatterns = [
    path('', views.listing), path('mine/', views.mine), path('vehicles/', views.vehicles),
    path('cancellation-requests/', views.requests),
    path('cancellation-requests/<int:pk>/review/', views.review),
    path('<int:pk>/', views.detail), path('<int:pk>/publish/', views.publish),
    path('<int:pk>/cancel/', views.cancel),
]
