from django.conf import settings
from django.db import models


class Profile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    plan = models.JSONField(default=dict)


class Session(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="practice_sessions")
    question_id = models.CharField(max_length=80, blank=True)
    tech = models.CharField(max_length=40)
    stage = models.CharField(max_length=40)
    prompt = models.CharField(max_length=500)
    answer = models.TextField(blank=True)
    feedback = models.TextField(blank=True)
    confidence = models.PositiveSmallIntegerField()
    duration_seconds = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class Attempt(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="practice_attempts")
    challenge_id = models.CharField(max_length=80)
    code = models.TextField(blank=True)
    notes = models.TextField(blank=True)
    duration_seconds = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
