"""Package current shared source, original assets and docs; never include runtime data."""
from pathlib import Path
import json
import os
import zipfile

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "Bon-Bondoq-Shared-Release.zip"
EXCLUDED_DIRS = {"node_modules", ".expo", ".git", ".codex", ".agents", "dist",
                 "dist-web", "dist-native", "web-build", "test-results", "playwright-report",
                 "__pycache__", ".cache", ".pytest_cache", "coverage"}
SECRET_NAMES = {"google-services.json", "googleservice-info.plist", "credentials.json", ".npmrc", ".envrc"}
SECRET_SUFFIXES = {".pem", ".key", ".p12", ".pfx", ".p8", ".jks", ".keystore", ".mobileprovision"}

def allowed(path):
    name = path.name.lower()
    return not (
        EXCLUDED_DIRS.intersection(path.parts)
        or path.parts[:2] == ("backend", "data")
        or name in SECRET_NAMES
        or (name.startswith(".env") and name != ".env.example")
        or path.suffix.lower() in SECRET_SUFFIXES | {".pyc", ".log", ".zip", ".tsbuildinfo"}
        or any(marker in name for marker in (".sqlite", ".db", "service-account", "service_account", "firebase-adminsdk"))
    )

def sources():
    yield from (ROOT / name for name in ("README.md", "HANDOFF.md", ".gitignore", ".gitattributes",
                                      "Dockerfile", ".dockerignore", "railway.json", ".github/workflows/verify.yml"))
    for directory in ("mobile", "backend", "docs", "scripts"):
        for folder, dirs, names in os.walk(ROOT / directory):
            dirs[:] = [d for d in dirs if d not in EXCLUDED_DIRS
                       and (Path(folder) / d).relative_to(ROOT).parts[:2] != ("backend", "data")]
            for name in names:
                path = Path(folder) / name
                relative = path.relative_to(ROOT)
                if not allowed(relative) or name == "AGENTS.md":
                    continue
                if directory == "scripts" and name.startswith("release_"):
                    continue
                if directory == "docs" and name not in {
                    "LEAFLET-LICENSE.txt", "SHARED_BACKEND.md", "VERIFICATION.md", "RELEASE_PROGRESS.md",
                    "bundled-media-verification.json", "hazelnut-tracking.json",
                    "hazelnut-source.mp4", "hazelnut-branded.mp4",
                    "journey-auth-ar.png", "journey-start.png", "journey-flight.png", "journey-end.png",
                }:
                    continue
                yield path

REQUIRED = {
    "README.md", "HANDOFF.md", "backend/server.ts", "backend/cli.ts", "backend/.env.example",
    "mobile/.env.example", "mobile/package.json", "mobile/package-lock.json",
    "mobile/app.config.ts", "mobile/app.json", "mobile/eas.json", "mobile/tsconfig.json",
    "mobile/src/app/_layout.tsx", "mobile/src/screens/ScanReceiptScreen.tsx",
    "mobile/src/data/catalog.ts", "mobile/src/data/locations.ts", "mobile/src/data/offer.ts",
    "mobile/assets/hazelnut-opening.mp4", "mobile/assets/hero.mp4",
    "docs/hazelnut-source.mp4", "docs/hazelnut-branded.mp4", "docs/VERIFICATION.md",
    "docs/SHARED_BACKEND.md", "scripts/package_release.py"
}

def main():
    # A distinct output preserves the earlier Bon-Bondoq-Expo.zip archive.
    temporary = TARGET.with_suffix(".next.zip")
    paths = sorted(sources())
    with zipfile.ZipFile(temporary, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for path in paths:
            archive.write(path, path.relative_to(ROOT).as_posix())
    with zipfile.ZipFile(temporary) as archive:
        assert archive.testzip() is None, "ZIP CRC failure"
        names = set(archive.namelist())
        source_files = {p.relative_to(ROOT).as_posix() for p in (ROOT / "mobile/src").rglob("*") if p.is_file()}
        assert source_files <= names, "Missing app source: " + str(source_files - names)
        assert REQUIRED <= names, "Missing required files: " + str(REQUIRED - names)
        assert all(allowed(Path(n)) for n in names), "Excluded file in package"
        for name in names:
            assert archive.read(name) == (ROOT / name).read_bytes(), name
        assert json.loads(archive.read("mobile/package.json"))["scripts"]["backend"] == "tsx ../backend/cli.ts"
    temporary.replace(TARGET)
    print(json.dumps({"archive": str(TARGET), "files": len(paths), "bytes": TARGET.stat().st_size,
                      "verified": "CRC, required files, exclusions and every file matches workspace"}))

if __name__ == "__main__":
    main()
