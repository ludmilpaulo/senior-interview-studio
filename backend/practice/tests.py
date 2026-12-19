import json
from django.test import TestCase
from django.contrib.auth import get_user_model
from .models import Session, Attempt


class ApiTests(TestCase):
    def post(self, path, data, token=None, method="post"):
        headers = {"HTTP_AUTHORIZATION": "Bearer " + token} if token else {}
        return getattr(self.client, method)("/api/" + path, data=json.dumps(data),
                                            content_type="application/json", **headers)

    def register(self, username):
        res = self.post("auth/register/", {"username": username, "password": "Strong-test-passphrase-458!"})
        self.assertEqual(res.status_code, 201, res.content)
        return res.json()["token"]

    def test_auth_and_user_isolation(self):
        first = self.register("first")
        second = self.register("second")
        data = {"question_id": "react-state", "tech": "React", "stage": "Fundamentals",
                "prompt": "Where should state live?", "answer": "Local first",
                "feedback": "Discuss server state", "confidence": 4, "duration_seconds": 120}
        res = self.post("sessions/", data, first)
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(Session.objects.count(), 1)
        other = self.client.get("/api/state/", HTTP_AUTHORIZATION="Bearer " + second)
        self.assertEqual(other.json()["sessions"], [])
        own = self.client.get("/api/state/", HTTP_AUTHORIZATION="Bearer " + first)
        self.assertEqual(own.json()["sessions"][0]["confidence"], 4)
        self.assertEqual(self.client.get("/api/state/").status_code, 401)

    def test_login_plan_and_challenge(self):
        token = self.register("learner")
        bad = self.post("auth/login/", {"username": "learner", "password": "incorrect"})
        self.assertEqual(bad.status_code, 401)
        good = self.post("auth/login/", {"username": "learner", "password": "Strong-test-passphrase-458!"})
        self.assertEqual(good.status_code, 200)
        plan = {"role": "Backend Engineer", "focus": "Backend", "notes": "API design",
                "priorities": {"Django": 5}, "confidence": {"Django": 40}}
        self.assertEqual(self.post("plan/", plan, token, method="put").status_code, 200)
        res = self.post("attempts/", {"challenge_id": "orders", "code": "pass", "notes": "test rollback",
                                      "duration_seconds": 60}, token)
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(Attempt.objects.count(), 1)
        state = self.client.get("/api/state/", HTTP_AUTHORIZATION="Bearer " + token).json()
        self.assertEqual(state["plan"]["priorities"]["Django"], 5)
        self.assertEqual(state["attempts"][0]["challenge_id"], "orders")

    def test_rejects_invalid_data(self):
        token = self.register("learner")
        self.assertEqual(self.post("sessions/", {"tech": "React", "stage": "Fundamentals",
            "prompt": "Test", "confidence": 9}, token).status_code, 400)
        self.assertEqual(self.post("attempts/", {"challenge_id": "missing"}, token).status_code, 400)
        self.assertEqual(self.post("plan/", {"role": "", "focus": "Backend"}, token, method="put").status_code, 400)

    def test_token_invalidated_on_password_change(self):
        token = self.register("learner")
        user = get_user_model().objects.get(username="learner")
        user.set_password("Another-strong-password-19!")
        user.save()
        self.assertEqual(self.client.get("/api/state/", HTTP_AUTHORIZATION="Bearer " + token).status_code, 401)

    def test_catalog_requires_auth_and_returns_server_content(self):
        token = self.register("catalog-user")
        self.assertEqual(self.client.get("/api/catalog/").status_code, 401)
        result = self.client.get("/api/catalog/", HTTP_AUTHORIZATION="Bearer " + token)
        self.assertEqual(result.status_code, 200)
        data = result.json()
        self.assertIn("React", data["technologies"])
        self.assertTrue(data["questions"])
        self.assertTrue(data["challenges"])
        self.assertEqual(data["focus_presets"]["Backend"]["Django"], 5)

    def test_account_deletion_requires_password_and_removes_owned_records(self):
        token = self.register("delete-user")
        other = self.register("keep-user")
        self.assertEqual(self.post("auth/delete/", {"password": "wrong"}, token).status_code, 400)
        self.assertEqual(self.post("auth/delete/", {"password": "Strong-test-passphrase-458!"}, token).status_code, 200)
        self.assertEqual(self.client.get("/api/state/", HTTP_AUTHORIZATION="Bearer " + token).status_code, 401)
        self.assertEqual(self.client.get("/api/state/", HTTP_AUTHORIZATION="Bearer " + other).status_code, 200)
        self.assertFalse(get_user_model().objects.filter(username="delete-user").exists())
