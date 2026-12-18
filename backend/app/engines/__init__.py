"""CLOUDWISE Deterministic Domain Engines.

Architectural Invariant:
- All six domain engines are pure, stateless, deterministic Python modules.
- Engines never invoke LLMs or external AI APIs for numerical calculations.
- Engines depend only on `app.core.pricing_config` and `app.schemas`.
"""
