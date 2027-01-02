import io
import tarfile
import tempfile
from pathlib import Path
import unittest
from contextlib import redirect_stdout
from unittest.mock import patch
from termux_mcp.client import GuardError, parse, clear_terminal, confirm_on_device, expand_python_script_path
from termux_mcp.packaging import PackageError, init_package, build_package

class PolicyTests(unittest.TestCase):
    def test_clear_terminal_clears_screen_and_scrollback(self):
        output = io.StringIO()
        with patch("termux_mcp.client.subprocess.run") as run, redirect_stdout(output):
            clear_terminal()
        run.assert_called_once_with(["clear"], check=False)
        self.assertEqual(output.getvalue(), "\033[3J")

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

    def test_python_script_is_tier_two(self):
        self.assertEqual(parse("python ~/tiktok_cover.py", ["python", "~/tiktok_cover.py"], 2), ["python", "~/tiktok_cover.py"])

    def test_python3_script_is_tier_two(self):
        self.assertEqual(parse("python3 ~/tiktok_cover.py", ["python3", "~/tiktok_cover.py"], 2), ["python3", "~/tiktok_cover.py"])

    def test_python_tilde_path_expands_without_a_shell(self):
        with patch("termux_mcp.client.Path.home", return_value=Path("/data/data/com.termux/files/home")):
            self.assertEqual(expand_python_script_path(["python", "~/tiktok_cover.py"]), ["python", "/data/data/com.termux/files/home/tiktok_cover.py"])

    def test_python_script_cannot_run_at_tier_one(self):
        with self.assertRaises(GuardError):
            parse("python ~/tiktok_cover.py", ["python", "~/tiktok_cover.py"], 1)

    def test_ping_is_bounded(self):
        with self.assertRaises(GuardError):
            parse("ping example.com", ["ping", "example.com"], 1)

    def test_git_push_redirects_to_git_upload(self):
        with self.assertRaisesRegex(GuardError, "git-upload"):
            parse("git push origin main", ["git", "push", "origin", "main"], 2)

    def test_tier_two_confirmation_requires_fresh_code(self):
        answers = iter(["Y", "Y 12AB34CD"])
        output = io.StringIO()
        with patch("termux_mcp.client.secrets.token_hex", return_value="12ab34cd"):
            self.assertTrue(confirm_on_device("pkg install pillow", input_fn=lambda: next(answers), output=output))
        self.assertIn("Y 12AB34CD", output.getvalue())
        self.assertIn("Nothing was approved", output.getvalue())

    def test_tier_two_confirmation_denial(self):
        output = io.StringIO()
        with patch("termux_mcp.client.secrets.token_hex", return_value="a1b2c3d4"):
            self.assertFalse(confirm_on_device("termux-mcp off", input_fn=lambda: "N", output=output))

    def test_deb_package_build(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = init_package("sample-termux-package", tmp)
            deb = build_package(root)
            self.assertTrue(deb.is_file())
            blob = deb.read_bytes()
            self.assertEqual(blob[:8], b"!<arch>\n")
            pos = 8
            members = {}
            while pos < len(blob):
                header = blob[pos:pos + 60]
                name = header[:16].decode("ascii").strip().rstrip("/")
                size = int(header[48:58].decode("ascii").strip())
                pos += 60
                members[name] = blob[pos:pos + size]
                pos += size + (size % 2)
            control = tarfile.open(fileobj=io.BytesIO(members["control.tar.gz"]), mode="r:gz")
            data = tarfile.open(fileobj=io.BytesIO(members["data.tar.gz"]), mode="r:gz")
            self.assertIn("./control", control.getnames())
            self.assertTrue(any(name.startswith("./data/data/com.termux/") for name in data.getnames()))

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
