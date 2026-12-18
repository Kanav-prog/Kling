"""Resolve the real Git commit SHA without fabricating values."""

from pathlib import Path
import subprocess

from app.core.config import REPO_ROOT_DIR, Settings


def _read_git_dir_commit(repo_root: Path) -> str | None:
    """Read HEAD commit SHA directly from .git metadata without requiring git CLI."""
    git_dir = repo_root / ".git"
    head_file = git_dir / "HEAD"
    if not head_file.is_file():
        return None

    try:
        head_content = head_file.read_text(encoding="utf-8").strip()
        if not head_content:
            return None

        if head_content.startswith("ref:"):
            ref_rel = head_content.split(":", 1)[1].strip()
            ref_path = (git_dir / ref_rel).resolve()
            # Ensure ref stays inside .git directory
            if not str(ref_path).startswith(str(git_dir.resolve())):
                return None
            if ref_path.is_file():
                sha = ref_path.read_text(encoding="utf-8").strip()
                return sha if len(sha) >= 7 else None

            packed_refs = git_dir / "packed-refs"
            if packed_refs.is_file():
                for line in packed_refs.read_text(encoding="utf-8").splitlines():
                    line = line.strip()
                    if not line or line.startswith("#") or line.startswith("^"):
                        continue
                    parts = line.split(" ")
                    if len(parts) == 2 and parts[1] == ref_rel:
                        return parts[0]
            return None

        # Detached HEAD containing raw SHA
        if all(c in "0123456789abcdefABCDEF" for c in head_content) and len(head_content) >= 7:
            return head_content
    except OSError:
        return None
    return None


def resolve_git_commit_hash(settings: Settings, repo_root: Path = REPO_ROOT_DIR) -> str | None:
    """Return the authentic Git commit hash from environment or repository metadata.

    Never invents or returns a placeholder hash when uncommitted or outside Git.
    """
    for candidate in (settings.git_commit_sha, settings.render_git_commit):
        if candidate:
            return candidate.strip()

    direct_sha = _read_git_dir_commit(repo_root)
    if direct_sha:
        return direct_sha

    try:
        completed = subprocess.run(
            ["git", "rev-parse", "HEAD"],
            cwd=str(repo_root),
            capture_output=True,
            text=True,
            timeout=1.5,
            check=False,
        )
        if completed.returncode == 0:
            sha = completed.stdout.strip()
            if sha:
                return sha
    except (OSError, subprocess.SubprocessError):
        pass

    return None
