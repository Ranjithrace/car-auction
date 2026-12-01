from django.urls import path
from . import views

urlpatterns = [
    path('billing/', views.billing),
    path('billing/<int:pk>/', views.billing_details),
    path('history/', views.history),
    path('history/<int:pk>/', views.payment_details),
    path('history/<int:pk>/refresh/', views.refresh),
    path('history/<int:pk>/receipt/', views.receipt),
    path('auctions/', views.auctions),
    path('checkout/', views.checkout),
    path('webhook/', views.webhook),
]
