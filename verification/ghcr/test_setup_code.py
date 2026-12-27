"""Exercise the setup flow through the startup output, mounted data and HTTP API."""
from contextlib import contextmanager, redirect_stderr, redirect_stdout
from io import StringIO
import os
from pathlib import Path
import re
import stat
import sys
import tempfile
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "chatbot-server"))
from main import create_app


class SetupCodeAcceptance(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.file = Path(directory.name) / "setup-code"

    @contextmanager
    def start(self, **extra):
        env = {"OWNCHAT_DATA_DIR": str(self.file.parent), **extra}
        output = StringIO()
        with patch.dict(os.environ, env, clear=True), redirect_stdout(output), redirect_stderr(output):
            with TestClient(create_app()) as client:
                yield client, output.getvalue()

    def generated_code(self, output):
        matches = re.findall(r"Setup Code: (\S+)", output)
        self.assertEqual(len(matches), 1)
        code = matches[0]
        self.assertTrue(self.file.read_text().strip() == code)
        self.assertEqual(stat.S_IMODE(self.file.stat().st_mode), 0o600)
        return code

    @staticmethod
    def claim(client, code):
        return client.post("/api/auth/setup", json={
            "email": "admin@example.test", "password": "owner-test-password", "setup_code": code,
        })

    def test_generated_code_is_specific_to_one_installation(self):
        with self.start() as (client, output):
            code = self.generated_code(output)
            self.assertFalse(code in client.get("/api/auth/status").text)
            self.assertEqual(self.claim(client, "invalid").status_code, 403)

        with tempfile.TemporaryDirectory() as other:
            with self.start(OWNCHAT_DATA_DIR=other) as (client, output):
                self.assertFalse(code in output)
                self.assertEqual(self.claim(client, code).status_code, 403)
        with self.start() as (client, _):
            self.assertEqual(self.claim(client, code).json()["role"], "admin")

    def test_environment_takes_precedence_without_printing_either_code(self):
        with self.start() as (_, output):
            previous = self.generated_code(output)
        override = "explicit-test-code"
        with self.start(OWNCHAT_SETUP_CODE=override) as (client, output):
            self.assertFalse(previous in output or override in output)
            self.assertEqual(self.claim(client, previous).status_code, 403)
            self.assertEqual(self.claim(client, override).status_code, 200)
            self.assertFalse(self.file.exists())

    def test_google_owner_also_consumes_the_code(self):
        identity = {"email": "owner@example.test", "sub": "test-sub"}
        with self.start(OWNCHAT_GOOGLE_CLIENT_ID="test-client") as (client, output):
            code = self.generated_code(output)
            with patch("main.verify_google_identity", return_value=identity):
                response = client.post("/api/auth/google", json={
                    "credential": "test-credential", "setup_code": code,
                })
            self.assertEqual(response.json()["role"], "admin")
            self.assertFalse(self.file.exists())
        with self.start() as (client, output):
            self.assertFalse(code in output or "Setup Code:" in output)
            self.assertTrue(client.get("/api/auth/status").json()["initialized"])
            self.assertEqual(self.claim(client, code).status_code, 409)
