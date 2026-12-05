"""Routes will be added as each API feature is implemented."""
from django.contrib import admin
from django.urls import path, include
urlpatterns = [path("django-admin/", admin.site.urls)]  # TODO: include /api/ app routers
urlpatterns += [path('api/payments/', include('apps.payments.urls'))]

urlpatterns += [path('api/accounts/', include('apps.accounts.urls'))]

urlpatterns += [path('api/auctions/', include('apps.auctions.urls'))]

urlpatterns += [path('api/vehicles/', include('apps.vehicles.urls'))]
urlpatterns += [path('api/support/', include('apps.support.urls'))]
urlpatterns += [path('api/bids/', include('apps.bidding.urls'))]
urlpatterns += [path('api/viewings/', include('apps.viewings.urls'))]
