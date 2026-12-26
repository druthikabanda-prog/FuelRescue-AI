"""
Rule-based AI triage prototype for FuelRescue AI.

HONESTY NOTE:
This module intentionally implements a transparent, deterministic rule-based
classifier (Rule-Based Classifier v1.0). No machine learning model has been
trained and no validation accuracy metric is claimed. The `BaseRequestClassifier`
abstract base class allows a trained ML / LLM service to be dropped in later
without changing API contracts or frontend consumers.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any


CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "medical_escalate": [
        "injured", "injury", "accident", "crash", "bleeding", "unconscious",
        "chest pain", "fainted", "ambulance", "medical", "hurt", "collision", "fire", "smoke",
    ],
    "fuel_delivery": [
        "fuel", "petrol", "diesel", "gas", "tank empty", "empty tank", "out of fuel",
        "ran out", "reserve", "mileage", "dry tank", "refuel", "fuel gauge",
    ],
    "battery_jump": [
        "battery", "dead battery", "jump start", "jumpstart", "won't start", "wont start",
        "no crank", "ev charge", "drained", "charger", "low charge", "power dead",
    ],
    "flat_tyre": [
        "tyre", "tire", "puncture", "flat", "burst", "spare wheel", "rim", "air leak", "blowout",
    ],
    "towing": [
        "tow", "towing", "stuck", "ditch", "mud", "cliff", "stranded badly", "axle", "transmission",
        "can't move", "immobilized", "breakdown recovery", "flatbed",
    ],
    "engine_issue": [
        "engine", "overheat", "overheating", "radiator", "coolant", "stall", "stalled",
        "check engine", "belt", "alternator", "spark", "weird noise", "oil leak", "brake",
    ],
    "lockout": [
        "locked out", "key inside", "keys lost", "lockout", "lost key", "trunk locked",
    ],
}

CRITICAL_TERMS = [
    "accident", "crash", "injured", "bleeding", "fire", "smoke", "highway lane",
    "middle of road", "fast traffic", "medical", "unconscious", "collision", "children",
]
HIGH_URGENCY_TERMS = [
    "night", "dark", "alone", "isolated", "deserted", "no signal", "rain", "storm",
    "pregnant", "elderly", "senior", "bridge", "tunnel", "expressway", "nh-163", "highway",
    "overheat", "brake", "empty tank", "zero fuel", "0 km",
]
LOW_URGENCY_TERMS = [
    "parking", "home", "campus", "driveway", "safe spot", "garage", "tomorrow", "later",
]

CATEGORY_LABELS = {
    "fuel_delivery": "Fuel Delivery",
    "flat_tyre": "Flat Tyre / Puncture",
    "battery_jump": "Battery Jump / EV Assist",
    "engine_issue": "Engine / Mechanical Issue",
    "towing": "Towing / Recovery",
    "lockout": "Vehicle Lockout",
    "medical_escalate": "Safety / Medical Escalation",
    "other": "General Roadside Assistance",
}


class BaseRequestClassifier(ABC):
    """Pluggable interface so a future trained ML model can replace the rule engine."""

    source_id: str = "unknown"
    display_label: str = "Unknown Classifier"

    @abstractmethod
    def classify(
        self,
        description: str,
        selected_category: str | None = None,
        vehicle_type: str | None = None,
        location_label: str | None = None,
        comm_scenario: str = "internet_available",
    ) -> dict[str, Any]:
        raise NotImplementedError


class RuleBasedRequestClassifier(BaseRequestClassifier):
    source_id = "rule_based_v1"
    display_label = "Rule-Based Classifier v1.0 (Human-in-the-Loop)"

    def classify(
        self,
        description: str,
        selected_category: str | None = None,
        vehicle_type: str | None = None,
        location_label: str | None = None,
        comm_scenario: str = "internet_available",
    ) -> dict[str, Any]:
        text = (description or "").strip().lower()
        matched_rules: list[str] = []
        missing_flags: list[str] = []

        # 1. Category scoring via transparent keyword hits
        scores: dict[str, int] = {}
        for cat, keywords in CATEGORY_KEYWORDS.items():
            hits = [kw for kw in keywords if kw in text]
            if hits:
                scores[cat] = len(hits)
                matched_rules.append(f"Category '{cat}' matched keywords: {', '.join(hits[:4])}")

        if scores:
            # Prefer safety/medical escalation immediately if detected
            if "medical_escalate" in scores:
                suggested_category = "medical_escalate"
            else:
                suggested_category = max(scores.items(), key=lambda item: item[1])[0]
        elif selected_category and selected_category in CATEGORY_LABELS:
            suggested_category = selected_category
            matched_rules.append(
                f"No text keywords matched; fell back to traveller-selected category '{selected_category}'."
            )
        else:
            suggested_category = "other"
            matched_rules.append("No keywords matched; assigned fallback category 'other'.")

        # 2. Priority rule evaluation
        critical_hits = [kw for kw in CRITICAL_TERMS if kw in text]
        high_hits = [kw for kw in HIGH_URGENCY_TERMS if kw in text]
        low_hits = [kw for kw in LOW_URGENCY_TERMS if kw in text]

        if suggested_category == "medical_escalate" or critical_hits:
            priority = "critical"
            matched_rules.append(
                f"Priority elevated to CRITICAL ({', '.join(critical_hits[:3]) or 'safety escalation category'})."
            )
        elif high_hits or comm_scenario == "no_gateway":
            priority = "high"
            reasons = high_hits[:3] + (["no_gateway connectivity risk"] if comm_scenario == "no_gateway" else [])
            matched_rules.append(f"Priority set to HIGH ({', '.join(reasons)}).")
        elif low_hits:
            priority = "low"
            matched_rules.append(f"Priority set to LOW (safe environment cues: {', '.join(low_hits[:2])}).")
        elif suggested_category in ("fuel_delivery", "towing", "engine_issue"):
            priority = "medium"
            matched_rules.append(f"Default priority MEDIUM for category '{suggested_category}'.")
        else:
            priority = "low"
            matched_rules.append(f"Default priority LOW for category '{suggested_category}'.")

        # 3. Incomplete information flags
        if len(text) < 20:
            missing_flags.append("Description is very brief (< 20 chars); ask for specific symptoms.")
        if not vehicle_type:
            missing_flags.append("Vehicle type not specified.")
        if not location_label or len(location_label.strip()) < 4:
            missing_flags.append("Location landmark missing or too generic.")
        if suggested_category == "fuel_delivery" and not any(
            tok in text for tok in ["petrol", "diesel", "ev", "litre", "liter", "fuel type"]
        ):
            missing_flags.append("Fuel type (petrol/diesel) or rough quantity not mentioned.")
        if selected_category and scores and selected_category != suggested_category:
            missing_flags.append(
                f"Mismatch: traveller selected '{selected_category}', text cues suggest '{suggested_category}'."
            )

        needs_human_review = bool(
            priority in ("critical", "high")
            or len(missing_flags) > 0
            or (selected_category and selected_category != suggested_category)
            or suggested_category == "other"
        )

        cat_label = CATEGORY_LABELS.get(suggested_category, suggested_category)
        veh_label = (vehicle_type or "unspecified vehicle").replace("_", " ")
        loc_text = location_label or "unspecified location"

        summary_parts = [
            f"[Rule-Based Triage] {cat_label} request for a {veh_label} near {loc_text}.",
            f"Suggested priority: {priority.upper()}.",
        ]
        if comm_scenario == "gateway_reachable":
            summary_parts.append("Connectivity mode: Simulated LoRa gateway relay.")
        elif comm_scenario == "no_gateway":
            summary_parts.append("Connectivity alert: No gateway reachable (offline/delivery risk).")
        if missing_flags:
            summary_parts.append(f"Needs clarification on {len(missing_flags)} item(s).")
        if suggested_category == "medical_escalate":
            summary_parts.append(
                "Prototype reminder: Do NOT dispatch real emergency services; flag for human review."
            )

        return {
            "suggested_category": suggested_category,
            "suggested_priority": priority,
            "classification_source": self.source_id,
            "classification_label": self.display_label,
            "matched_rules": matched_rules,
            "missing_info_flags": missing_flags,
            "needs_human_review": needs_human_review,
            "confidence_note": (
                "Deterministic keyword & context rules (not a trained ML probability score). "
                "Always confirm with human operator review."
            ),
            "operator_summary": " ".join(summary_parts),
        }


# Active classifier instance — swap cleanly with an ML adapter later.
active_classifier: BaseRequestClassifier = RuleBasedRequestClassifier()
