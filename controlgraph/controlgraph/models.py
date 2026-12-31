
from dataclasses import dataclass
from enum import Enum
from typing import Any


class Status(Enum):
    PASS = "PASS"
    FAIL = "FAIL"
    UNKNOWN = "UNKNOWN"


@dataclass
class Control:
    id: str
    name: str
    description: str
    evidence_key: str
    expected_value: Any
    severity: str


@dataclass
class Evidence:
    resource_id: str
    resource_type: str
    attributes: dict


@dataclass
class Assessment:
    control_id: str
    resource_id: str
    status: Status
    expected: Any
    observed: Any
    reason: str
    severity: str
