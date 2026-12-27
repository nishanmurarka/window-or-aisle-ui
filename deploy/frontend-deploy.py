#!/usr/bin/python3 -I
"""Install as /usr/local/sbin/window-or-aisle-deploy-ui, owned by root."""
import fcntl
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import signal
import stat
import subprocess
import sys
import tarfile
import tempfile
from urllib.parse import quote
import uuid

BASE = Path("/var/www/window-or-aisle")
RELEASES = BASE / "releases"
CURRENT = BASE / "current"
HOST = "windoworaisle.duckdns.org"
MAX_BYTES = 100 * 1024 * 1024
MAX_FILES = 5000


def safe_directory(path):
    info = path.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != 0 or info.st_mode & 0o022:
        raise RuntimeError(f"{path} must be a root-owned, non-writable-by-others directory.")


def validate_dist(path):
    index = path / "index.html"
    if not index.is_file() or not index.stat().st_size:
        raise RuntimeError("Build is missing index.html.")
    assets = sorted((path / "assets").glob("*.js"))
    if not assets:
        raise RuntimeError("Build is missing Vite JavaScript assets.")
    return index, assets[0]


def extract_dist(stream, stage):
    """Only regular files/directories; never use extractall on the privileged account."""
    total = 0
    with tarfile.open(fileobj=stream, mode="r|gz") as archive:
        for count, member in enumerate(archive, start=1):
            if count > MAX_FILES:
                raise RuntimeError("Build archive exceeds file count limit.")
            rel = PurePosixPath(member.name)
            if rel.is_absolute() or ".." in rel.parts or "\\" in member.name:
                raise RuntimeError("Unsafe archive path.")
            if not member.isdir() and not member.isfile():
                raise RuntimeError("Only regular files and directories are permitted.")
            dest = stage.joinpath(*rel.parts)
            if member.isdir():
                dest.mkdir(parents=True, exist_ok=True, mode=0o755)
                continue
            if not rel.parts or member.size < 0:
                raise RuntimeError("Invalid archive member.")
            total += member.size
            if total > MAX_BYTES:
                raise RuntimeError("Build archive exceeds 100 MiB.")
            dest.parent.mkdir(parents=True, exist_ok=True, mode=0o755)
            with archive.extractfile(member) as source, dest.open("xb") as target:
                shutil.copyfileobj(source, target)
            dest.chmod(0o644)
            if dest.stat().st_size != member.size:
                raise RuntimeError("Truncated archive member.")


def verify_served(release):
    for path in validate_dist(release):
        relative = "/" if path.name == "index.html" else "/" + quote(path.relative_to(release).as_posix())
        response = subprocess.run(
            ["/usr/bin/curl", "--noproxy", "*", "--fail", "--silent", "--show-error",
             "--max-time", "15", "--resolve", f"{HOST}:443:127.0.0.1",
             f"https://{HOST}{relative}"],
            check=True, stdout=subprocess.PIPE,
        )
        if response.stdout != path.read_bytes():
            raise RuntimeError(f"Caddy is not serving the expected file: {relative}")


def check_current():
    safe_directory(BASE)
    safe_directory(RELEASES)
    if not CURRENT.is_symlink():
        raise RuntimeError("Caddy's current release must be a symbolic link.")
    previous = CURRENT.resolve(strict=True)
    if previous.parent != RELEASES.resolve():
        raise RuntimeError("Current release must be inside the releases directory.")
    verify_served(previous)
    return previous


def switch_to(release):
    temp = BASE / (".current-" + uuid.uuid4().hex)
    try:
        temp.symlink_to(release, target_is_directory=True)
        os.replace(temp, CURRENT)
    finally:
        if temp.is_symlink():
            temp.unlink()


def deploy(sha):
    previous = check_current()
    stage = Path(tempfile.mkdtemp(prefix=".stage-", dir=RELEASES))
    release = RELEASES / f"{sha}-{uuid.uuid4().hex[:8]}"
    try:
        extract_dist(sys.stdin.buffer, stage)
        validate_dist(stage)
        stage.chmod(0o755)
        stage.rename(release)
        switch_to(release)
        verify_served(release)
    except BaseException:
        if CURRENT.resolve() == release:
            print("Frontend health check failed; restoring previous release.", file=sys.stderr)
            switch_to(previous)
            verify_served(previous)
            print("Frontend rollback succeeded.", file=sys.stderr)
        if release.exists() and CURRENT.resolve() != release:
            shutil.rmtree(release)
        raise
    finally:
        if stage.exists():
            shutil.rmtree(stage)
    print(f"Frontend deployment succeeded: {sha}")


def interrupted(signum, _frame):
    raise InterruptedError(f"Deployment interrupted (signal {signum})")


def main():
    if os.geteuid() != 0:
        raise RuntimeError("Run as root.")
    if len(sys.argv) != 2 or not (sys.argv[1] == "--check" or re.fullmatch(r"[0-9a-f]{40}", sys.argv[1])):
        raise RuntimeError("Usage: deploy-ui --check or deploy-ui COMMIT_SHA (tar.gz on stdin)")
    os.umask(0o022)
    for sig in (signal.SIGHUP, signal.SIGTERM, signal.SIGINT):
        signal.signal(sig, interrupted)
    with open("/run/lock/window-or-aisle-ui-deploy.lock", "a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if sys.argv[1] == "--check":
            check_current()
            print("Frontend deployment prerequisite check passed.")
        else:
            deploy(sys.argv[1])


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"Frontend deployment failed: {error}", file=sys.stderr)
        sys.exit(1)
