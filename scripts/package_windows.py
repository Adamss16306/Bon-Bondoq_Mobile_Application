"""Create a self-contained Windows x64 classroom ZIP from npm run build:hosted."""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen
from subprocess import run
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
MOBILE = ROOT / "mobile"
DIST = MOBILE / "dist"
NODE = "node-v24.24.0-win-x64"
# https://nodejs.org/dist/v24.24.0/SHASUMS256.txt
DIGEST = "97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc"
OUTPUT = DIST / "Bon-Bondoq-Windows-x64.zip"


def main():
    web = DIST / "web"
    if not (web / "index.html").exists() or not (DIST / "server.cjs").exists():
        raise SystemExit("Run npm run build:hosted in mobile first.")
    cached = DIST / (NODE + ".zip")
    if cached.is_file():
        runtime = cached.read_bytes()
    else:
        with urlopen(f"https://nodejs.org/dist/v24.24.0/{NODE}.zip", timeout=120) as response:
            runtime = response.read()
    if sha256(runtime).hexdigest() != DIGEST:
        raise SystemExit("Unexpected Node.js archive checksum")
    run(["node", "-e", 'require("esbuild").buildSync({entryPoints:["node_modules/qrcode/lib/browser.js"],'
         'bundle:true,platform:"node",outfile:"dist/qr.cjs"})'], cwd=MOBILE, check=True)
    with ZipFile(OUTPUT, "w", ZIP_DEFLATED, compresslevel=6) as out:
        with ZipFile(BytesIO(runtime)) as node:
            out.writestr("app/node.exe", node.read(NODE + "/node.exe"))
            out.writestr("licenses/Node.txt", node.read(NODE + "/LICENSE"))
        out.write(ROOT / "scripts/windows/Start-Classroom.cmd", "Start-Classroom.cmd")
        out.write(DIST / "qr.cjs", "app/qr.cjs")
        out.write(ROOT / "scripts/windows/Start.cmd", "Start.cmd")
        out.write(ROOT / "scripts/windows/desktop.cjs", "app/desktop.cjs")
        out.write(ROOT / "scripts/windows/Readme.txt", "Readme.txt")
        out.write(DIST / "server.cjs", "app/server.cjs")
        for path in sorted(web.rglob("*")):
            if not path.is_file():
                continue
            if path.suffix not in {".html", ".js", ".css", ".ttf", ".png", ".jpg", ".mp4", ".ico"}:
                if path == web / "metadata.json":
                    continue
                raise SystemExit(f"Unexpected web asset: {path.name}")
            out.write(path, "app/web/" + path.relative_to(web).as_posix())
        out.write(ROOT / "docs/LEAFLET-LICENSE.txt", "licenses/Leaflet.txt")
        modules = MOBILE / "node_modules"
        # Include package and font notices separately from the served web root.
        for manifest in sorted(modules.glob("**/package.json")):
            folder = manifest.parent
            if folder.parent.name != "node_modules" and not folder.parent.name.startswith("@"):
                continue
            for item in folder.iterdir():
                if item.is_file() and item.name.lower().startswith(("license", "licence", "notice")):
                    out.write(item, "licenses/packages/" + item.relative_to(modules).as_posix())
    with ZipFile(OUTPUT) as archive:
        assert archive.testzip() is None
        assert archive.read("app/web/index.html") == (web / "index.html").read_bytes()
        assert sum(name.endswith(".mp4") for name in archive.namelist()) == 2
    print(OUTPUT.name, OUTPUT.stat().st_size, sha256(OUTPUT.read_bytes()).hexdigest())


if __name__ == "__main__":
    main()
