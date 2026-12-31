
from models import Control, Evidence, Assessment, Status


def evaluate_control(
    control: Control,
    evidence: Evidence
) -> Assessment:

    # Check whether the required evidence exists
    if control.evidence_key not in evidence.attributes:

        return Assessment(
            control_id=control.id,
            resource_id=evidence.resource_id,
            status=Status.UNKNOWN,
            expected=control.expected_value,
            observed=None,
            reason="Required evidence is missing.",
            severity=control.severity
        )

    # Retrieve the observed configuration
    observed = evidence.attributes[control.evidence_key]

    # Validate the evidence data type
    if type(observed) is not type(control.expected_value):

        status = Status.UNKNOWN
        reason = "Evidence has an unexpected data type."

    # Compare the observed and expected values
    elif observed == control.expected_value:

        status = Status.PASS
        reason = "Evidence matches the control requirement."

    else:

        status = Status.FAIL
        reason = "Evidence does not meet the control requirement."

    # Return the structured assessment
    return Assessment(
        control_id=control.id,
        resource_id=evidence.resource_id,
        status=status,
        expected=control.expected_value,
        observed=observed,
        reason=reason,
        severity=control.severity
    )
