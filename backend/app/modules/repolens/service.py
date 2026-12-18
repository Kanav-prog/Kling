"""RepoLens untrusted GitHub & manifest inspection service.

Security Controls:
- Strict allowlist regex restricting remote fetches exclusively to `https://github.com/<owner>/<repo>`.
- Never clones repositories, runs git hooks, or executes any code.
- Enforces file count limits, byte size caps, and strict network timeouts.
"""

import base64
import re
import httpx

from app.core.config import Settings, get_settings
from app.core.errors import UntrustedRepositoryError
from app.engines.repository_analysis.inspector import (
    analyze_manifest_collection,
    build_diurnal_curve_from_peak,
)
from app.schemas.common import WorkloadInput
from app.schemas.estimation import ManifestFileInput, RepoLensRequest, RepoLensResponse
from app.services.estimation_service import evaluate_workload_estimate

_GITHUB_URL_RE = re.compile(r"^https://github\.com/([A-Za-z0-9_.-]{1,80})/([A-Za-z0-9_.-]{1,100}?)(?:\.git)?/?$")

_CANDIDATE_MANIFEST_NAMES = {
    "package.json",
    "requirements.txt",
    "pyproject.toml",
    "pipfile",
    "go.mod",
    "pom.xml",
    "build.gradle",
    "build.gradle.kts",
    "cargo.toml",
    "dockerfile",
    "docker-compose.yml",
    "docker-compose.yaml",
    "compose.yml",
    "compose.yaml",
}


def parse_github_repo_url(url: str) -> tuple[str, str]:
    match = _GITHUB_URL_RE.match(url.strip())
    if not match:
        raise UntrustedRepositoryError(
            "Invalid GitHub repository URL. Provide a public https://github.com/<owner>/<repo> URL."
        )
    owner, repo = match.group(1), match.group(2)
    if ".." in owner or ".." in repo:
        raise UntrustedRepositoryError("Path traversal segments are prohibited in repository identifiers.")
    return owner, repo


async def _fetch_github_manifests(
    owner: str,
    repo: str,
    settings: Settings,
) -> list[ManifestFileInput]:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "CLOUDWISE-RepoLens/0.1",
    }
    if settings.github_api_token:
        headers["Authorization"] = f"Bearer {settings.github_api_token}"

    timeout = httpx.Timeout(settings.repolens_http_timeout_seconds)
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=False, headers=headers) as client:
        repo_resp = await client.get(f"https://api.github.com/repos/{owner}/{repo}")
        if repo_resp.status_code == 404:
            raise UntrustedRepositoryError(
                f"Public GitHub repository '{owner}/{repo}' was not found or is private.",
                status_code=404,
            )
        if repo_resp.status_code == 403:
            raise UntrustedRepositoryError(
                "GitHub API rate limit reached. Provide manifest files directly or set GITHUB_API_TOKEN.",
                status_code=429,
            )
        if repo_resp.status_code >= 400:
            raise UntrustedRepositoryError(
                f"GitHub API returned HTTP {repo_resp.status_code} while inspecting repository metadata.",
                status_code=502,
            )

        default_branch = repo_resp.json().get("default_branch", "main")
        tree_resp = await client.get(
            f"https://api.github.com/repos/{owner}/{repo}/git/trees/{default_branch}?recursive=1"
        )
        if tree_resp.status_code >= 400:
            raise UntrustedRepositoryError("Unable to read repository file tree from GitHub API.", status_code=502)

        tree_entries = tree_resp.json().get("tree", [])
        matched_paths: list[str] = []
        for entry in tree_entries:
            if entry.get("type") != "blob":
                continue
            path = str(entry.get("path", ""))
            size = int(entry.get("size") or 0)
            if size > settings.repolens_max_manifest_bytes:
                continue
            basename = path.lower().rsplit("/", 1)[-1]
            # Restrict depth <= 2 (root or immediate frontend/backend subfolder)
            if path.count("/") <= 2 and basename in _CANDIDATE_MANIFEST_NAMES:
                matched_paths.append(path)
            if len(matched_paths) >= settings.repolens_max_files_fetched:
                break

        manifests: list[ManifestFileInput] = []
        for path in matched_paths:
            blob_resp = await client.get(f"https://api.github.com/repos/{owner}/{repo}/contents/{path}")
            if blob_resp.status_code != 200:
                continue
            payload = blob_resp.json()
            if payload.get("encoding") == "base64" and payload.get("content"):
                raw_bytes = base64.b64decode(payload["content"])[: settings.repolens_max_manifest_bytes]
                text_content = raw_bytes.decode("utf-8", errors="replace")
                manifests.append(ManifestFileInput(path=path, content=text_content))

        return manifests


async def analyze_repository(
    request: RepoLensRequest,
    settings: Settings | None = None,
) -> RepoLensResponse:
    cfg = settings or get_settings()

    if request.manifest_files:
        for mf in request.manifest_files:
            if len(mf.content.encode("utf-8")) > cfg.repolens_max_manifest_bytes:
                raise UntrustedRepositoryError(
                    f"Manifest '{mf.path}' exceeds maximum size of {cfg.repolens_max_manifest_bytes} bytes."
                )
        source_mode = "manifest_upload"
        identifier = request.github_url.strip() if request.github_url else "Direct Manifest Inspection"
        manifests = request.manifest_files[: cfg.repolens_max_files_fetched]
    elif request.github_url:
        owner, repo = parse_github_repo_url(request.github_url)
        source_mode = "github_api"
        identifier = f"{owner}/{repo}"
        try:
            manifests = await _fetch_github_manifests(owner, repo, cfg)
        except httpx.HTTPError as exc:
            raise UntrustedRepositoryError(
                "Network error while contacting GitHub REST API. You can paste repository manifests directly in Manifest Mode.",
                status_code=502,
            ) from exc
    else:
        raise UntrustedRepositoryError(
            "Provide either a public https://github.com/<owner>/<repo> URL or at least one manifest file."
        )

    static_result = analyze_manifest_collection(manifests)
    synthesized_workload = WorkloadInput(
        users=request.expected_users,
        hourly_traffic_rps=build_diurnal_curve_from_peak(request.expected_peak_rps),
        storage_gb=static_result.inferred_storage_gb,
        data_out_gb=static_result.inferred_data_out_gb,
        requires_os_control=static_result.inferred_os_control_required,
        requires_campus_data=request.requires_campus_data,
    )
    estimate = evaluate_workload_estimate(synthesized_workload)

    return RepoLensResponse(
        source_mode=source_mode,  # type: ignore[arg-type]
        repository_identifier=identifier,
        files_inspected=static_result.files_inspected,
        primary_runtime=static_result.primary_runtime,
        detected_components=static_result.detected_components,
        inferred_os_control_required=static_result.inferred_os_control_required,
        os_control_reasons=static_result.os_control_reasons,
        architecture_pattern=static_result.architecture_pattern,
        deployment_readiness_notes=static_result.deployment_readiness_notes,
        synthesized_estimate=estimate,
    )
