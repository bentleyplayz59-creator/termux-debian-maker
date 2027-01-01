import tempfile
import unittest
from termux_mcp.client import GuardError, parse
from termux_mcp.packaging import PackageError, init_package, build_package

class PolicyTests(unittest.TestCase):
    def test_cat_blocked(self):
        with self.assertRaises(GuardError):
            parse("cat README.md", ["cat", "README.md"], 1)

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

    def test_git_push_redirects_to_git_upload(self):
        with self.assertRaisesRegex(GuardError, "git-upload"):
            parse("git push origin main", ["git", "push", "origin", "main"], 2)

    def test_deb_package_build(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = init_package("sample-termux-package", tmp)
            deb = build_package(root)
            self.assertTrue(deb.is_file())
            self.assertEqual(deb.read_bytes()[:8], b"!<arch>\n")

    def test_package_init_refuses_overwrite(self):
        with tempfile.TemporaryDirectory() as tmp:
            init_package("sample-termux-package", tmp)
            with self.assertRaises(PackageError):
                init_package("sample-termux-package", tmp)

    def test_ip_restricted_to_read_only_queries(self):
        with self.assertRaises(GuardError):
            parse("ip link set wlan0 up", ["ip", "link", "set", "wlan0", "up"], 1)

    def test_ifconfig_cannot_change_interface(self):
        with self.assertRaises(GuardError):
            parse("ifconfig wlan0 down", ["ifconfig", "wlan0", "down"], 1)

    def test_git_remote_write_rejected(self):
        with self.assertRaises(GuardError):
            parse("git remote add origin https://example.invalid/repo.git",
                  ["git", "remote", "add", "origin", "https://example.invalid/repo.git"], 1)

if __name__ == "__main__":
    unittest.main()
