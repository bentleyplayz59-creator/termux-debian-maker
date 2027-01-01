"""Build minimal Debian-format packages with Termux filesystem layout."""
import io, re, tarfile
from pathlib import Path

ARCHES = {"all", "aarch64", "arm", "armel", "armhf", "i686", "x86_64"}
NAME = re.compile(r"^[a-z0-9][a-z0-9+.-]+$")

class PackageError(Exception):
    pass

def init_package(name, directory="."):
    if not NAME.fullmatch(name):
        raise PackageError("Use a lowercase Debian package name.")
    root = Path(directory).expanduser() / name
    if root.exists():
        raise PackageError("Target already exists; refusing to overwrite.")
    (root / "DEBIAN").mkdir(parents=True)
    payload = root / "data/data/com.termux/files/usr/share/doc" / name
    payload.mkdir(parents=True)
    (root / "DEBIAN/control").write_text(
        f"Package: {name}\nVersion: 1.0.0\nArchitecture: all\n"
        "Maintainer: Package Maintainer <maintainer@example.invalid>\n"
        f"Description: {name} package for Termux\n", encoding="utf-8")
    (payload / "README").write_text(
        "Place package files under data/data/com.termux/files/usr/.\n", encoding="utf-8")
    return root

def _tar_bytes(folder, prefix=""):
    stream = io.BytesIO()
    with tarfile.open(fileobj=stream, mode="w:gz", format=tarfile.GNU_FORMAT) as tar:
        for path in sorted(folder.iterdir()):
            base = f"./{prefix}/" if prefix else "./"
            tar.add(path, arcname=base + path.name, recursive=True)
    return stream.getvalue()

def _ar_member(name, data):
    header = (f"{name + '/':<16}{0:<12}{0:<6}{0:<6}{0o100644:<8o}"
              f"{len(data):<10}{chr(96)}\n").encode("ascii")
    if len(header) != 60:
        raise PackageError("Invalid internal archive header.")
    return header + data + (b"\n" if len(data) % 2 else b"")

def build_package(source):
    root = Path(source).expanduser().resolve()
    control = root / "DEBIAN/control"
    data = root / "data"
    if not control.is_file() or not data.is_dir():
        raise PackageError("Expected DEBIAN/control and data/ directories.")
    fields = {}
    for line in control.read_text(encoding="utf-8").splitlines():
        if line and not line[0].isspace() and ":" in line:
            key, value = line.split(":", 1)
            fields[key.strip()] = value.strip()
    for key in ("Package", "Version", "Architecture", "Maintainer", "Description"):
        if not fields.get(key):
            raise PackageError(f"Missing control field: {key}")
    if not NAME.fullmatch(fields["Package"]):
        raise PackageError("Invalid Package field.")
    if not re.fullmatch(r"[A-Za-z0-9.+:~_-]+", fields["Version"]):
        raise PackageError("Invalid Version field.")
    if fields["Architecture"] not in ARCHES:
        raise PackageError("Unsupported Architecture: " + fields["Architecture"])
    if not any(data.iterdir()):
        raise PackageError("Package data directory is empty.")
    members = [
        ("debian-binary", b"2.0\n"),
        ("control.tar.gz", _tar_bytes(root / "DEBIAN")),
        ("data.tar.gz", _tar_bytes(data, "data")),
    ]
    output = root.parent / f"{fields['Package']}_{fields['Version']}_{fields['Architecture']}.deb"
    blob = b"!<arch>\n" + b"".join(_ar_member(name, body) for name, body in members)
    output.write_bytes(blob)
    return output
