"""Check release decisions offline with PyYAML and no registry credentials."""
import ast
from pathlib import Path
import unittest

import yaml


WORKFLOW = Path(__file__).resolve().parents[2] / ".github/workflows/publish-image.yml"


def release(tag, *, draft=False, prerelease=False):
    return {"tag_name": tag, "draft": draft, "prerelease": prerelease}


class PublishingAcceptance(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # BaseLoader keeps GitHub Actions' "on" key as a string.
        cls.workflow = yaml.load(WORKFLOW.read_text(), Loader=yaml.BaseLoader)
        cls.jobs = cls.workflow["jobs"]

    def test_only_release_and_manual_dispatch_publish(self):
        self.assertEqual(set(self.workflow["on"]), {"release", "workflow_dispatch"})
        self.assertEqual(self.workflow["on"]["release"]["types"], ["published"])

    def test_publish_depends_on_both_native_smoke_runs(self):
        publisher, = [job for job in self.jobs.values()
                      if job.get("permissions", {}).get("packages") == "write"]
        smoke_name, = [name for name, job in self.jobs.items()
                       if any("smoke.py" in step.get("run", "") for step in job["steps"])]
        self.assertIn(smoke_name, publisher["needs"])
        smoke = self.jobs[smoke_name]
        self.assertNotEqual(smoke.get("continue-on-error"), "true")
        self.assertEqual(smoke["runs-on"], "${{ matrix.runner }}")
        self.assertCountEqual(smoke["strategy"]["matrix"]["include"], [
            {"arch": "amd64", "runner": "ubuntu-24.04"},
            {"arch": "arm64", "runner": "ubuntu-24.04-arm"},
        ])

    def test_build_checks_out_resolved_release_instead_of_dispatch_branch(self):
        checkout, = [step for job in self.jobs.values() for step in job["steps"]
                     if step.get("uses", "").startswith("actions/checkout@")]
        self.assertEqual(checkout["with"]["ref"], "${{ needs.resolve.outputs.sha }}")
        self.assertEqual(checkout["with"]["persist-credentials"], "false")

    @staticmethod
    def tags(tag, releases=(), prerelease=False):
        # Load only the workflow's tag policy, never the network or publishing commands.
        script, = [step["run"] for job in PublishingAcceptance.jobs.values() for step in job["steps"]
                   if "def image_tags(" in step.get("run", "")]
        source = script.split("<<'PY'\n", 1)[1].split("\nPY\n", 1)[0]
        tree = ast.parse(source)
        tree.body = [node for node in tree.body if isinstance(
            node, (ast.Import, ast.ImportFrom, ast.FunctionDef))]
        namespace = {}
        exec(compile(tree, str(WORKFLOW), "exec"), namespace)
        return namespace["image_tags"](tag, prerelease, releases)

    def test_original_release_can_bootstrap_an_empty_registry(self):
        self.assertCountEqual(self.tags("v0.1.0"), ["0.1.0", "0.1", "0", "latest"])

    def test_backfill_never_rolls_back_a_newer_channel(self):
        history = [release("v1.10.0"), release("v1.9.10"), release("v2.0.1")]
        self.assertCountEqual(self.tags("v1.9.2", history), ["1.9.2"])
        self.assertCountEqual(self.tags("v1.9.11", history), ["1.9.11", "1.9"])
        self.assertCountEqual(self.tags("v1.11.0", history), ["1.11.0", "1.11", "1"])

    def test_drafts_and_previews_do_not_own_stable_tags(self):
        history = [release("v3.0.0", draft=True), release("v2.0.0", prerelease=True)]
        self.assertCountEqual(self.tags("v1.2.3", history), ["1.2.3", "1.2", "1", "latest"])
        self.assertCountEqual(self.tags("v2.0.0", prerelease=True), ["2.0.0"])
        self.assertCountEqual(self.tags("v2.0.0-rc.1"), ["2.0.0-rc.1"])

    def test_non_version_input_is_rejected(self):
        for tag in ("latest", "v1.2", "v1.2.3\nnext=value", "v1.02.3"):
            with self.subTest(tag=tag), self.assertRaises(ValueError):
                self.tags(tag)
