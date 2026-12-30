
import json
from pathlib import Path

from models import Evidence, Status
from controls import CONTROL_LIBRARY, CONTROL_SCOPE
from engine import evaluate_control


def load_evidence():

    path = Path(__file__).parent / "data" / "evidence.json"

    with path.open() as file:
        raw_data = json.load(file)

    return [
        Evidence(**item)
        for item in raw_data
    ]


def run_assessments():

    evidence_list = load_evidence()
    results = []

    for control in CONTROL_LIBRARY:

        required_type = CONTROL_SCOPE[control.id]

        for evidence in evidence_list:

            if evidence.resource_type == required_type:

                result = evaluate_control(control, evidence)
                results.append(result)

    return results


def generate_report(results):

    print("\nCONTROLGRAPH — ASSURANCE REPORT")
    print("=" * 60)

    for result in results:

        print(f"\nControl:  {result.control_id}")
        print(f"Resource: {result.resource_id}")
        print(f"Status:   {result.status.value}")
        print(f"Expected: {result.expected}")
        print(f"Observed: {result.observed}")
        print(f"Reason:   {result.reason}")

    passed = sum(r.status == Status.PASS for r in results)
    failed = sum(r.status == Status.FAIL for r in results)
    unknown = sum(r.status == Status.UNKNOWN for r in results)

    total = len(results)

    pass_rate = (passed / total * 100) if total else 0

    print("\n" + "=" * 60)
    print(f"Total assessments: {total}")
    print(f"Passed: {passed}")
    print(f"Failed: {failed}")
    print(f"Unknown: {unknown}")
    print(f"Assessment pass rate: {pass_rate:.1f}%")


if __name__ == "__main__":

    results = run_assessments()
    generate_report(results)
