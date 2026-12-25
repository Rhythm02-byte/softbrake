"""Writes routing.py's answer for every input to src/lib/routing.cases.json.

Run after any change to llm-ticket-triage's routing rule:
    PYTHONPATH=../llm-ticket-triage/src python3 scripts/export_routing_cases.py
"""
import json
from pathlib import Path

from triage.routing import route

CATEGORIES = ["connectivity", "app_bug", "navigation", "account", "safety", "feedback"]
URGENCIES = ["high", "medium", "low"]

cases = [
    {"category": c, "urgency": u, "safety_terms": terms, "route": route(c, u, terms)}
    for c in CATEGORIES
    for u in URGENCIES
    for terms in ([], ["brakes"])
]
target = Path(__file__).parent.parent / "src/lib/routing.cases.json"
target.write_text(json.dumps(cases, indent=2) + "\n")
print(f"wrote {len(cases)} cases to {target}")
