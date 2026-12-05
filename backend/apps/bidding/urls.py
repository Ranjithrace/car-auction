from django.urls import path

from . import views

urlpatterns = [
    path("watchlist/", views.watchlist),
    path("watchlist/<int:pk>/", views.watch),
    path("history/", views.history),
    path("auctions/<int:pk>/", views.bid),
]
