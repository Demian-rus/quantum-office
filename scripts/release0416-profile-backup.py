"""Cold backup and disposable restore verification of the installed Office profile."""
import argparse
from contextlib import closing
import hashlib
import json
import os
from datetime import datetime
from pathlib import Path
import shutil
import sqlite3
import stat
import uuid
import subprocess
import tempfile


def office_closed():
    result = subprocess.run(
        ["tasklist.exe", "/FI", "IMAGENAME eq quantum-office.exe", "/FO", "CSV", "/NH"],
        capture_output=True, check=True,
    )
    if b'"quantum-office.exe"' in result.stdout.lower():
        raise RuntimeError("Quantum Office is running")


def inventory(root):
    files = {}
    folders = []
    def visit(directory):
        for item in directory.iterdir():
            if item.lstat().st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT:
                raise RuntimeError("Reparse point encountered; review backup scope")
            relative = item.relative_to(root).as_posix()
            if item.is_dir():
                folders.append(relative)
                visit(item)
            else:
                with item.open("rb") as stream:
                    hasher = hashlib.sha256()
                    for block in iter(lambda: stream.read(1024 * 1024), b""):
                        hasher.update(block)
                    digest = hasher.hexdigest()
                files[relative] = {"size": item.stat().st_size, "sha256": digest}
    visit(root)
    return {"directories": sorted(folders), "files": files}


def verify_sqlite(root):
    result = {}
    for name in ("bank", "materials", "drafts"):
        database = root / (name + ".sqlite3")
        with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)) as db:
            if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                raise RuntimeError(name + " failed integrity_check")
            if db.execute("PRAGMA foreign_key_check").fetchone() is not None:
                raise RuntimeError(name + " failed foreign_key_check")
            result[name] = {table: db.execute('SELECT count(*) FROM "' + table.replace('"', '""') + '"').fetchone()[0]
                            for table, in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    return result


def installed_version():
    command = "(Get-Item -LiteralPath (Join-Path $env:LOCALAPPDATA 'Quantum Office/quantum-office.exe') -ErrorAction Stop).VersionInfo.ProductVersion"
    return subprocess.check_output(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", command]).decode("ascii").strip()


def verify_archive(archive):
    manifest = json.loads((archive / "manifest.json").read_text(encoding="utf-8"))
    if manifest.get("format") != 1 or set(manifest["roots"]) != {"local", "roaming"}:
        raise RuntimeError("Unknown cold backup manifest")
    for key in manifest["roots"]:
        if inventory(archive / key) != manifest["inventory"][key]:
            raise RuntimeError("Archive verification failed: " + key)
    return manifest


def restore_pair(archive, manifest, destinations):
    # Prepare and verify both trees before moving either current directory.
    tag = uuid.uuid4().hex
    staged = {}
    displaced = {}
    switched = []
    for key, target in destinations.items():
        incoming = target.with_name(target.name + ".incoming-" + tag)
        shutil.copytree(archive / key, incoming)
        if inventory(incoming) != manifest["inventory"][key]:
            raise RuntimeError("Staged recovery differs: " + key)
        staged[key] = incoming
    # SQLite can create WAL/SHM even for a read-only connection. Open only
    # a disposable verifier copy; keep the two staged trees byte-exact.
    with tempfile.TemporaryDirectory(prefix="qo-sqlite-verify-") as temp:
        probe = Path(temp) / "roaming"
        shutil.copytree(staged["roaming"], probe)
        if verify_sqlite(probe) != manifest["sqliteTables"]:
            raise RuntimeError("Recovered database inventory differs")
    try:
        for key, target in destinations.items():
            if target.exists():
                retained = target.with_name(target.name + ".before-recovery-" + tag)
                target.rename(retained)
                displaced[key] = retained
            staged[key].rename(target)
            switched.append(key)
        for key, target in destinations.items():
            if inventory(target) != manifest["inventory"][key]:
                raise RuntimeError("Read-back verification failed: " + key)
    except BaseException:
        for key in reversed(list(destinations)):
            target = destinations[key]
            if key in switched:
                target.rename(staged[key])
            if key in displaced:
                displaced[key].rename(target)
        raise
    print("Retained pre-recovery directories:", *displaced.values(), sep="\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--verify", type=Path, metavar="ARCHIVE")
    mode.add_argument("--restore-0415", type=Path, metavar="ARCHIVE")
    args = parser.parse_args()
    if args.verify:
        verify_archive(args.verify)
        print("PASS archive file set and SHA-256")
        return
    office_closed()
    user_local = Path(os.environ["LOCALAPPDATA"])
    sources = {"roaming": Path(os.environ["APPDATA"]) / "com.quantumoffice.desktop",
               "local": user_local / "com.quantumoffice.desktop"}
    if args.restore_0415:
        archive = args.restore_0415.resolve(strict=True)
        manifest = verify_archive(archive)
        if manifest["roots"] != {key: str(path) for key, path in sources.items()}:
            raise RuntimeError("This backup belongs to a different profile")
        if manifest.get("applicationVersion") != "0.4.15" or installed_version() != "0.4.15":
            raise RuntimeError("Rollback requires installed Office 0.4.15 and a verified 0.4.15 backup")
        office_closed()
        restore_pair(archive, manifest, sources)
        return
    version = installed_version()
    original = {key: inventory(path) for key, path in sources.items()}
    base = user_local / "QuantumOffice-Backups"
    base.mkdir(exist_ok=True)
    name = "release-0416-" + datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    work = base / (name + ".incomplete")
    work.mkdir()
    for key, source in sources.items():
        shutil.copytree(source, work / key)
        if inventory(work / key) != original[key]:
            raise RuntimeError("Copy verification failed: " + key)
    with tempfile.TemporaryDirectory(prefix="qo-restore-", dir=base) as destination:
        restored = Path(destination)
        for key in sources:
            shutil.copytree(work / key, restored / key)
            if inventory(restored / key) != original[key]:
                raise RuntimeError("Restored file set differs: " + key)
        sql = verify_sqlite(restored / "roaming")
    office_closed()
    if any(inventory(path) != original[key] for key, path in sources.items()):
        raise RuntimeError("Source changed during backup; keep Office closed and retry")
    manifest = {"format": 1, "applicationVersion": version, "verifiedAt": datetime.now().astimezone().isoformat(),
                "roots": {k:str(v) for k,v in sources.items()}, "inventory": original, "sqliteTables": sql}
    (work / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    final = work.rename(base / name)
    print(final)
    print("Verified files:", sum(len(x["files"]) for x in original.values()))
    print("Verified bytes:", sum(f["size"] for x in original.values() for f in x["files"].values()))
    print("Restored and verified SQLite databases:", ", ".join(sql))


if __name__ == "__main__":
    main()
