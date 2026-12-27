"""Check the actual Compose expansion offline with Docker Compose v2 or later."""
import json
import os
from pathlib import Path
import subprocess
import unittest


class ComposeAcceptance(unittest.TestCase):
    @staticmethod
    def service(image="", code=""):
        result = subprocess.check_output(
            ["docker", "compose", "--env-file", os.devnull, "-f", "docker-compose.yml",
             "config", "--format", "json"],
            cwd=Path(__file__).resolve().parents[2],
            env={**os.environ, "OWNCHAT_IMAGE": image, "OWNCHAT_SETUP_CODE": code},
        )
        return json.loads(result)["services"]["ownchat"]

    def test_prebuilt_image_and_local_access_by_default(self):
        service = self.service()
        self.assertEqual(service["image"], "ghcr.io/pong1013/ownchat:latest")
        self.assertNotIn("build", service)
        self.assertFalse(service["environment"].get("OWNCHAT_SETUP_CODE"))
        port, = service["ports"]
        self.assertEqual((port["host_ip"], str(port["published"]), port["target"]),
                         ("127.0.0.1", "3000", 3035))
        volume, = service["volumes"]
        self.assertEqual((volume["type"], volume["source"], volume["target"]),
                         ("volume", "ownchat-data", "/app/data"))

    def test_original_release_can_supply_its_required_code(self):
        image = "ghcr.io/pong1013/ownchat:0.1.0"
        service = self.service(image, "test-override")
        self.assertEqual(service["image"], image)
        self.assertEqual(service["environment"]["OWNCHAT_SETUP_CODE"], "test-override")
