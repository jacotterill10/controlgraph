"""Pure deterministic evaluator; unrecognised or stale evidence is UNKNOWN."""
from datetime import datetime, timezone, timedelta
from dataclasses import dataclass, asdict
from typing import Any
from .controls import Control

def utc_now():
    return datetime.now(timezone.utc)

def stamp(value=None):
    return (value or utc_now()).astimezone(timezone.utc).isoformat(timespec="microseconds")

def parse_time(value):
    t = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if t.tzinfo is None:
        raise ValueError("Timestamp must contain a timezone")
    return t.astimezone(timezone.utc)

@dataclass(frozen=True)
class Result:
    status: str
    observed: Any
    reason: str

    def to_dict(self):
        return asdict(self)

def evaluate(control: Control, attributes: dict | None, collected_at: str | None, now=None) -> Result:
    if attributes is None or collected_at is None:
        return Result("UNKNOWN", None, "No evidence snapshot for inventory resource.")
    now = now or utc_now()
    if now - parse_time(collected_at) > timedelta(hours=control.max_age_hours):
        return Result("UNKNOWN", attributes.get(control.key), "Evidence exceeds its freshness threshold.")
    if control.key not in attributes:
        return Result("UNKNOWN", None, "Required evidence is missing.")
    observed = attributes[control.key]
    if type(observed) is not type(control.expected):
        return Result("UNKNOWN", observed, "Evidence has an unexpected data type.")
    if observed == control.expected:
        return Result("PASS", observed, "Evidence matches the control requirement.")
    return Result("FAIL", observed, "Evidence does not meet the control requirement.")
