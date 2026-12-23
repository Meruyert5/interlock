"""Interlock errors."""

from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from .model import Decision


class InterlockError(Exception):
    """Base class for every error Interlock raises on purpose."""


class PolicyError(InterlockError):
    """A policy file is missing, malformed, or internally inconsistent."""


class CanonError(InterlockError):
    """A value cannot be canonicalised and must fail closed."""


class CorpusError(InterlockError):
    """A case corpus file is malformed."""


class Blocked(InterlockError):
    """Raised by ``Guard.require`` when a tool call is not allowed."""

    def __init__(self, decision: Decision) -> None:
        self.decision = decision
        super().__init__(decision.message())
