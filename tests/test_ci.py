import unittest
from scripts.ci.bump_version import next_tag
from scripts.ci.check_pr import errors


class ReleaseTests(unittest.TestCase):
    def test_first_release(self):
        self.assertEqual(next_tag(["v1.2.3-beta", "backup"], "patch"), "v1.0.0")

    def test_numeric_order(self):
        tags = ["v1.10.7", "v1.9.8", "v2.0.0-rc1", "v01.99.9"]
        for bump, expected in zip(("patch", "minor", "major"), ("v1.10.8", "v1.11.0", "v2.0.0")):
            self.assertEqual(next_tag(tags, bump), expected)


class PullRequestTests(unittest.TestCase):
    def setUp(self):
        self.pr = dict(head={"ref": "fix/map-labels"}, base={"ref": "main"},
                       title="fix(map): reduce flicker",
                       body="## Summary\r\nA\r\n## Changes\nB\n## Testing\nC")

    def test_valid(self):
        self.assertEqual(errors(self.pr), [])

    def test_report_all_errors(self):
        self.pr.update(head={"ref": "foo"}, base={"ref": "dev"}, title="foo", body=None)
        self.assertEqual(len(errors(self.pr)), 6)

    def test_empty_section(self):
        self.pr["body"] = self.pr["body"].replace("B", "<!-- placeholder -->")
        self.assertIn("Changes", errors(self.pr)[0])
