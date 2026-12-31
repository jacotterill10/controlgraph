"""Versioned canonical control catalogue. Topic mappings are illustrative."""
from dataclasses import dataclass, asdict

@dataclass(frozen=True)
class Control:
    id: str
    version: str
    name: str
    domain: str
    resource_type: str
    key: str
    expected: bool
    severity: str
    owner: str
    intent: str
    remediation: str
    mappings: tuple[str, str, str]
    max_age_hours: int = 24

    def to_dict(self):
        return asdict(self)

def c(id, name, domain, kind, key, expected, severity, owner, intent, remediation, mapping):
    return Control(id, "1.0", name, domain, kind, key, expected, severity, owner, intent, remediation, mapping)

IDENTITY = ("Identity and access", "Logical access", "Identity management")
DATA = ("Information protection", "Logical access", "Data protection")
DEV = ("Secure development", "Change management", "Platform security")
LOGS = ("Logging and monitoring", "Monitoring", "Continuous monitoring")

CONTROLS = (
    c("IAM-001","Privileged account MFA","Identity","privileged_account","mfa_enabled",True,"High","Identity engineering",
      "Synthetic or manually attested privileged accounts require MFA enforcement.",
      "Verify enforcement at the identity provider and remediate unprotected access.",IDENTITY),
    c("CLD-001","Cloud storage exposure","Cloud","cloud_storage","public_access",False,"Critical","Cloud platform",
      "Synthetic or manually attested storage must not be publicly accessible.",
      "Validate effective permissions and remove public access grants.",DATA),
    c("DEV-001","Branch protection","Engineering","production_repository","branch_protection",True,"High","Developer experience",
      "Production default branches must be reported as protected. This does not test all rule contents or bypasses.",
      "Configure protected branch rules and independently verify review and bypass settings.",DEV),
    c("IAM-002","Access review current","Identity","service_identity","review_current",True,"Medium","Identity engineering",
      "Service identities should have a current access review.",
      "Review existing grants, ownership, expiry and business need.",IDENTITY),
    c("CLD-002","Storage encryption","Cloud","cloud_storage","encrypted",True,"High","Cloud platform",
      "Storage should use encryption at rest based on provided evidence.",
      "Enable approved encryption and validate key management.",DATA),
    c("DEV-002","Secret scanning enabled","Engineering","production_repository","secret_scanning",True,"High","Developer experience",
      "Production repositories should have secret scanning enabled where supported.",
      "Enable scanning and establish triage. Confirm coverage and feature availability.",DEV),
    c("AI-001","Model access restricted","AI systems","model_endpoint","restricted_access",True,"High","AI platform",
      "Model endpoints must have restricted access based on attested configuration.",
      "Verify authentication, authorisation and network boundaries.",IDENTITY),
    c("AI-002","Inference audit logging","AI systems","model_endpoint","audit_logging",True,"Medium","AI platform",
      "Model endpoints should emit approved audit events without unnecessary sensitive prompt logging.",
      "Verify event coverage, retention and redaction.",LOGS),
    c("AWS-001","Bucket policy not public","Cloud","aws_s3_bucket","policy_public",False,"High","Cloud platform",
      "S3 GetBucketPolicyStatus must report that the bucket policy is not public. This does not prove effective access.",
      "Review the bucket policy, ACLs, access points and account-level restrictions.",DATA),
    c("AWS-002","Bucket-level public access block","Cloud","aws_s3_bucket","public_access_block_all",True,"High","Cloud platform",
      "All four bucket-level Block Public Access settings must be enabled.",
      "Enable bucket-level controls where appropriate and assess account/organisation settings.",DATA),
    c("AWS-003","IAM user MFA device enrolled","Identity","aws_iam_user","mfa_device_enrolled",True,"High","Identity engineering",
      "Explicitly scoped IAM users must have an enrolled MFA device. Enrollment alone does not prove enforcement.",
      "Enroll a device and validate effective authentication enforcement independently.",IDENTITY),
)
BY_ID = {x.id:x for x in CONTROLS}
FRAMEWORKS = ("ISO 27001", "SOC 2", "NIST CSF 2.0")
RESOURCE_TYPES = sorted({x.resource_type for x in CONTROLS})
