"""Local mode is deliberately unprivileged and loopback-only."""
from dataclasses import dataclass
from pathlib import Path
import os
import hmac

ROOT=Path(__file__).resolve().parent.parent

@dataclass(frozen=True)
class Settings:
    database: Path = ROOT / "var" / "controlgraph-v1.sqlite3"
    seed: bool = True
    reader_key: str = ""
    operator_key: str = ""
    reviewer_key: str = ""
    anthropic_key: str = ""
    anthropic_model: str = ""

    def __post_init__(self):
        keys=(self.reader_key,self.operator_key,self.reviewer_key)
        if any(keys) and (not all(keys) or len(set(keys))!=3 or min(map(len, keys))<24):
            raise ValueError("Set three distinct role keys of at least 24 characters, or leave all unset for local demo mode.")

    @property
    def auth_enabled(self):
        return bool(self.reader_key)

    def role(self, key: str):
        if not self.auth_enabled:
            return "local"
        for name,secret in (("reader",self.reader_key),("operator",self.operator_key),("reviewer",self.reviewer_key)):
            if hmac.compare_digest(key.encode(),secret.encode()):
                return name
        return None

    @classmethod
    def from_env(cls):
        return cls(Path(os.getenv("CG_DATABASE", str(ROOT/"var"/"controlgraph-v1.sqlite3"))),
                   os.getenv("CG_SEED","1")=="1", os.getenv("CG_READER_KEY",""),
                   os.getenv("CG_OPERATOR_KEY",""), os.getenv("CG_REVIEWER_KEY",""),
                   os.getenv("ANTHROPIC_API_KEY",""),os.getenv("ANTHROPIC_MODEL",""))
