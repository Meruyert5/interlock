"""Interlock: pre-tool-call guardrails for AI agents."""

from .engine import Guard
from .errors import Blocked, CanonError, CorpusError, InterlockError, PolicyError
from .model import Decision
from .policy import Check, Policy, ToolPolicy, load_policy, policy_from_dict

__version__ = "0.1.0"

__all__ = [
    "__version__",
    "Blocked",
    "CanonError",
    "Check",
    "CorpusError",
    "Decision",
    "Guard",
    "InterlockError",
    "Policy",
    "PolicyError",
    "ToolPolicy",
    "load_policy",
    "policy_from_dict",
]
