from django.urls import path
from . import views
urlpatterns = [
    path('', views.listing), path('mine/', views.mine), path('pending/', views.pending),
    path('<int:pk>/', views.detail), path('<int:pk>/photos/', views.photos),
    path('<int:pk>/photos/<int:photo_id>/', views.photo),
    path('<int:pk>/photos/<int:photo_id>/image/', views.image),
    path('<int:pk>/vin-import/', views.lookup), path('<int:pk>/verification/', views.verification),
]
