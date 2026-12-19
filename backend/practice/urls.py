from django.urls import path
from . import views

urlpatterns = [
    path("health/", views.health),
    path("auth/register/", views.register),
    path("auth/login/", views.login),
    path("auth/delete/", views.delete_account),
    path("catalog/", views.catalog),
    path("state/", views.state),
    path("plan/", views.plan),
    path("sessions/", views.sessions),
    path("attempts/", views.attempts),
]
