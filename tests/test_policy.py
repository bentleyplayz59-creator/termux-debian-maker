import unittest
from termux_mcp.client import GuardError, blocked_reason, parse

class PolicyTests(unittest.TestCase):
    def test_cat_blocked(self):
        self.assertIsNotNone(blocked_reason("cat README.md"))
    def test_shell_syntax_rejected(self):
        with self.assertRaises(GuardError):
            parse("pwd; whoami", ["pwd;", "whoami"], 1)
    def test_tier_one(self):
        self.assertEqual(parse("pwd", ["pwd"], 1), ["pwd"])
    def test_tier_two_mismatch(self):
        with self.assertRaises(GuardError):
            parse("rm note.txt", ["rm", "note.txt"], 1)
    def test_tier_two_accepted(self):
        self.assertEqual(parse("rm note.txt", ["rm", "note.txt"], 2), ["rm", "note.txt"])
    def test_ping_is_bounded(self):
        with self.assertRaises(GuardError):
            parse("ping example.com", ["ping", "example.com"], 1)

if __name__ == "__main__":
    unittest.main()
