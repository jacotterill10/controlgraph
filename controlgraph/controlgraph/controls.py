
from models import Control


CONTROL_LIBRARY = [

    Control(
        id="IAM-001",
        name="Privileged Account MFA",
        description="Privileged accounts must enforce MFA.",
        evidence_key="mfa_enabled",
        expected_value=True,
        severity="High"
    ),

    Control(
        id="CLD-001",
        name="Cloud Storage Exposure",
        description="Cloud storage must not be publicly accessible.",
        evidence_key="public_access",
        expected_value=False,
        severity="Critical"
    ),

    Control(
        id="DEV-001",
        name="Branch Protection",
        description="Production repositories must enforce branch protection.",
        evidence_key="branch_protection",
        expected_value=True,
        severity="High"
    )
]


CONTROL_SCOPE = {
    "IAM-001": "privileged_account",
    "CLD-001": "cloud_storage",
    "DEV-001": "production_repository"
}
