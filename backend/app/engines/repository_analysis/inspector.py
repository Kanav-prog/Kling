"""Deterministic Static Repository Manifest Inspector.

Security Guarantees:
- Treats all repository paths and contents as untrusted text.
- Never clones repositories to disk or executes repository code.
- Enforces strict manifest byte bounds and scrubs credential patterns.
"""

from dataclasses import dataclass
import json
import re

from app.core.security import scrub_secrets
from app.schemas.estimation import DetectedComponent, ManifestFileInput


@dataclass(frozen=True)
class StaticRepoAnalysis:
    files_inspected: list[str]
    primary_runtime: str
    detected_components: list[DetectedComponent]
    inferred_os_control_required: bool
    os_control_reasons: list[str]
    architecture_pattern: str
    deployment_readiness_notes: list[str]
    inferred_storage_gb: float
    inferred_data_out_gb: float


_SAFE_DIURNAL_FACTORS = [
    0.22, 0.18, 0.15, 0.14, 0.16, 0.24,
    0.38, 0.56, 0.74, 0.88, 0.96, 1.00,
    0.94, 0.91, 0.95, 0.98, 0.92, 0.84,
    0.76, 0.68, 0.58, 0.46, 0.35, 0.27,
]


def build_diurnal_curve_from_peak(peak_rps: float) -> list[float]:
    return [round(peak_rps * factor, 2) for factor in _SAFE_DIURNAL_FACTORS]


def analyze_manifest_collection(manifests: list[ManifestFileInput]) -> StaticRepoAnalysis:
    """Inspect static manifest files without executing any untrusted code."""
    components: list[DetectedComponent] = []
    seen: set[tuple[str, str]] = set()
    os_reasons: list[str] = []
    notes: list[str] = []
    runtimes: list[str] = []

    def _add(name: str, category: DetectedComponent.__annotations__["category"], source: str) -> None:  # type: ignore[valid-type]
        key = (name, category)
        if key not in seen:
            seen.add(key)
            components.append(DetectedComponent(name=name, category=category, evidence_source=source))

    inspected_paths: list[str] = []

    for item in manifests:
        path = item.path.strip()
        lower_path = path.lower()
        basename = lower_path.rsplit("/", 1)[-1]
        inspected_paths.append(path)
        content = scrub_secrets(item.content[:65_536])
        lower_content = content.lower()

        if basename == "package.json":
            runtimes.append("Node.js / TypeScript")
            _add("Node.js", "Runtime", path)
            try:
                parsed = json.loads(content)
                deps = {}
                if isinstance(parsed, dict):
                    deps.update(parsed.get("dependencies") or {})
                    deps.update(parsed.get("devDependencies") or {})
                dep_keys = {str(k).lower() for k in deps.keys()}
            except json.JSONDecodeError:
                dep_keys = set(re.findall(r'"([a-z0-9@/_-]+)"\s*:', lower_content))

            if "next" in dep_keys:
                _add("Next.js", "Framework", path)
            elif "react" in dep_keys:
                _add("React SPA", "Framework", path)
            if "@nestjs/core" in dep_keys:
                _add("NestJS", "Framework", path)
            elif "express" in dep_keys:
                _add("Express.js", "Framework", path)
            if "prisma" in dep_keys or "@prisma/client" in dep_keys or "pg" in dep_keys:
                _add("PostgreSQL", "Database", path)
            if "mongoose" in dep_keys or "mongodb" in dep_keys:
                _add("MongoDB", "Database", path)
            if "redis" in dep_keys or "ioredis" in dep_keys or "bullmq" in dep_keys:
                _add("Redis / BullMQ", "Cache & Queue", path)

        elif basename in ("requirements.txt", "pyproject.toml", "pipfile"):
            runtimes.append("Python")
            _add("Python 3", "Runtime", path)
            if "fastapi" in lower_content:
                _add("FastAPI", "Framework", path)
            if "django" in lower_content:
                _add("Django", "Framework", path)
            if "flask" in lower_content:
                _add("Flask", "Framework", path)
            if "sqlalchemy" in lower_content or "psycopg" in lower_content or "asyncpg" in lower_content:
                _add("PostgreSQL / SQLAlchemy", "Database", path)
            if "celery" in lower_content or "redis" in lower_content:
                _add("Redis / Celery", "Cache & Queue", path)
            if any(tok in lower_content for tok in ("torch", "tensorflow", "cuda", "nvidia", "faiss-gpu")):
                os_reasons.append(f"GPU/native ML runtime dependency detected in {path}.")

        elif basename == "go.mod":
            runtimes.append("Go")
            _add("Go", "Runtime", path)
            if "gin-gonic/gin" in lower_content:
                _add("Gin HTTP", "Framework", path)
            if "gofiber/fiber" in lower_content:
                _add("Fiber", "Framework", path)
            if "jackc/pgx" in lower_content or "gorm.io" in lower_content:
                _add("PostgreSQL", "Database", path)

        elif basename in ("pom.xml", "build.gradle", "build.gradle.kts"):
            runtimes.append("Java / JVM")
            _add("Java JVM", "Runtime", path)
            if "spring-boot" in lower_content:
                _add("Spring Boot", "Framework", path)
            if "postgresql" in lower_content:
                _add("PostgreSQL", "Database", path)

        elif basename == "cargo.toml":
            runtimes.append("Rust")
            _add("Rust", "Runtime", path)
            if "axum" in lower_content:
                _add("Axum", "Framework", path)
            elif "actix-web" in lower_content:
                _add("Actix Web", "Framework", path)

        elif basename == "dockerfile" or basename.endswith(".dockerfile"):
            _add("Docker Container", "Container & Infra", path)
            if any(tok in lower_content for tok in ("nvidia/cuda", "--privileged", "iptables", "fuse", "systemd")):
                os_reasons.append(f"Privileged OS/kernel or CUDA base image directives found in {path}.")
            if "apt-get install" in lower_content and any(
                pkg in lower_content for pkg in ("ffmpeg", "libreoffice", "chromium", "wkhtmltopdf")
            ):
                notes.append(f"Custom native OS binaries installed in {path}; container PaaS or IaaS recommended over buildpacks.")

        elif basename in ("docker-compose.yml", "docker-compose.yaml", "compose.yml", "compose.yaml"):
            _add("Docker Compose Topology", "Container & Infra", path)
            if "postgres" in lower_content:
                _add("PostgreSQL", "Database", path)
            if "mysql" in lower_content or "mariadb" in lower_content:
                _add("MySQL / MariaDB", "Database", path)
            if "redis" in lower_content:
                _add("Redis", "Cache & Queue", path)
            if "privileged: true" in lower_content or "cap_add:" in lower_content:
                os_reasons.append(f"Elevated Linux kernel capabilities (`privileged` / `cap_add`) declared in {path}.")

    primary_runtime = runtimes[0] if runtimes else "Polyglot / Containerized Web Service"
    has_db = any(c.category == "Database" for c in components)
    has_queue = any(c.category == "Cache & Queue" for c in components)
    has_container = any(c.category == "Container & Infra" for c in components)
    frameworks = [c.name for c in components if c.category == "Framework"]

    if len(set(runtimes)) >= 2 or (len(frameworks) >= 2 and has_db):
        arch_pattern = "Modular Full-Stack Web & API Platform"
    elif has_queue and has_db:
        arch_pattern = "Event-Driven API + Background Worker Topology"
    elif has_db:
        arch_pattern = "Stateful Relational Web Application"
    else:
        arch_pattern = "Stateless HTTP Microservice / Frontend"

    if has_container:
        notes.append("Container manifest present: supports zero-lock-in deployment across Managed PaaS and IaaS.")
    else:
        notes.append("No Dockerfile detected: Managed PaaS buildpacks provide fastest path to production.")

    if has_db:
        notes.append("Externalize database state to managed PostgreSQL (e.g., Neon) so application instances scale horizontally.")
    if has_queue:
        notes.append("Separate asynchronous worker processes from HTTP web instances to isolate diurnal latency spikes.")

    inferred_storage = 120.0 if has_db else 25.0
    if has_queue:
        inferred_storage += 30.0
    inferred_egress = 85.0 if any("Next.js" in f or "React" in f for f in frameworks) else 45.0

    return StaticRepoAnalysis(
        files_inspected=inspected_paths,
        primary_runtime=primary_runtime,
        detected_components=components,
        inferred_os_control_required=bool(os_reasons),
        os_control_reasons=os_reasons,
        architecture_pattern=arch_pattern,
        deployment_readiness_notes=notes,
        inferred_storage_gb=inferred_storage,
        inferred_data_out_gb=inferred_egress,
    )
