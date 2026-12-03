from django.contrib import admin
from .models import Vehicle, PhotoCleanup

@admin.register(Vehicle)
class VehicleAdmin(admin.ModelAdmin):
    list_display = ['id', 'owner', 'make', 'model', 'year', 'verification_status']
    def get_readonly_fields(self, request, obj=None):
        return [field.name for field in self.model._meta.fields]
    def has_add_permission(self, request):
        return False
    def has_delete_permission(self, request, obj=None):
        return False

@admin.register(PhotoCleanup)
class PhotoCleanupAdmin(admin.ModelAdmin):
    list_display = ['name', 'last_error']
    readonly_fields = ['name', 'last_error']
    actions = ['retry']
    def has_add_permission(self, request):
        return False
    def has_delete_permission(self, request, obj=None):
        return False
    @admin.action(description='Retry stored file cleanup')
    def retry(self, request, queryset):
        from .services import retry_cleanup
        for pk in queryset.values_list('pk', flat=True):
            retry_cleanup(pk)
