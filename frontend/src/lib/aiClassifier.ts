/**
 * Frontend mirror of the transparent Rule-Based Classifier v1.0.
 * Primary path calls FastAPI POST /api/ai/classify; this local function provides
 * instant live feedback while typing (zero ML claims).
 */
import type { AIClassificationResult, CommScenario, Priority } from "@/types";

const KEYWORDS: Record<string, string[]> = {
  medical_escalate: [
    "injured", "injury", "accident", "crash", "bleeding", "unconscious",
    "chest pain", "fainted", "ambulance", "medical", "hurt", "collision", "fire", "smoke",
  ],
  fuel_delivery: [
    "fuel", "petrol", "diesel", "gas", "tank empty", "empty tank", "out of fuel",
    "ran out", "reserve", "mileage", "dry tank", "refuel",
  ],
  battery_jump: [
    "battery", "dead battery", "jump start", "jumpstart", "won't start", "wont start",
    "no crank", "ev charge", "drained", "charger", "low charge",
  ],
  flat_tyre: [
    "tyre", "tire", "puncture", "flat", "burst", "spare wheel", "rim", "air leak", "blowout",
  ],
  towing: [
    "tow", "towing", "stuck", "ditch", "mud", "cliff", "axle", "transmission",
    "can't move", "immobilized", "flatbed",
  ],
  engine_issue: [
    "engine", "overheat", "overheating", "radiator", "coolant", "stall", "stalled",
    "check engine", "oil leak", "brake",
  ],
  lockout: ["locked out", "key inside", "keys lost", "lockout", "lost key", "trunk locked"],
};

const CRITICAL_TERMS = ["accident", "crash", "injured", "bleeding", "fire", "smoke", "highway lane", "medical", "collision"];
const HIGH_TERMS = ["night", "dark", "alone", "isolated", "deserted", "no signal", "rain", "storm", "nh-163", "highway", "overheat", "brake", "empty tank"];
const LOW_TERMS = ["parking", "home", "campus", "driveway", "safe spot", "garage"];

export function classifyLocallyRuleBased(
  description: string,
  selectedCategory?: string,
  vehicleType?: string,
  locationLabel?: string,
  commScenario: CommScenario = "internet_available"
): AIClassificationResult {
  const text = (description || "").trim().toLowerCase();
  const matchedRules: string[] = [];
  const missingFlags: string[] = [];
  const scores: Record<string, number> = {};

  for (const [cat, kws] of Object.entries(KEYWORDS)) {
    const hits = kws.filter((kw) => text.includes(kw));
    if (hits.length > 0) {
      scores[cat] = hits.length;
      matchedRules.push(`Category '${cat}' matched: ${hits.slice(0, 4).join(", ")}`);
    }
  }

  let suggestedCategory = "other";
  if (Object.keys(scores).length > 0) {
    suggestedCategory = scores.medical_escalate
      ? "medical_escalate"
      : Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
  } else if (selectedCategory) {
    suggestedCategory = selectedCategory;
    matchedRules.push(`Fallback to selected category '${selectedCategory}'.`);
  }

  const critHits = CRITICAL_TERMS.filter((t) => text.includes(t));
  const highHits = HIGH_TERMS.filter((t) => text.includes(t));
  const lowHits = LOW_TERMS.filter((t) => text.includes(t));

  let priority: Priority = "medium";
  if (suggestedCategory === "medical_escalate" || critHits.length > 0) {
    priority = "critical";
    matchedRules.push(`Critical escalation (${critHits.slice(0, 3).join(", ") || "safety category"}).`);
  } else if (highHits.length > 0 || commScenario === "no_gateway") {
    priority = "high";
    matchedRules.push(`High urgency (${[...highHits.slice(0, 2), ...(commScenario === "no_gateway" ? ["offline risk"] : [])].join(", ")}).`);
  } else if (lowHits.length > 0) {
    priority = "low";
    matchedRules.push(`Low urgency (safe spot cues: ${lowHits.slice(0, 2).join(", ")}).`);
  } else if (!["fuel_delivery", "towing", "engine_issue"].includes(suggestedCategory)) {
    priority = "low";
  }

  if (text.length < 20) missingFlags.push("Brief description (< 20 chars); add symptoms or landmarks.");
  if (!vehicleType) missingFlags.push("Vehicle type not selected.");
  if (!locationLabel || locationLabel.trim().length < 4) missingFlags.push("Landmark / location label is missing.");
  if (
    suggestedCategory === "fuel_delivery" &&
    !["petrol", "diesel", "ev", "litre", "liter"].some((w) => text.includes(w))
  ) {
    missingFlags.push("Specify fuel type (petrol/diesel) or approximate litres.");
  }
  if (selectedCategory && Object.keys(scores).length > 0 && selectedCategory !== suggestedCategory) {
    missingFlags.push(`Mismatch: selected '${selectedCategory}', description suggests '${suggestedCategory}'.`);
  }

  const needsHumanReview =
    priority === "critical" || priority === "high" || missingFlags.length > 0 || suggestedCategory === "other";

  return {
    suggested_category: suggestedCategory,
    suggested_priority: priority,
    classification_source: "rule_based_v1",
    classification_label: "Rule-Based Classifier v1.0 (Not a Trained ML Model)",
    matched_rules: matchedRules,
    missing_info_flags: missingFlags,
    needs_human_review: needsHumanReview,
    confidence_note: "Deterministic keyword & context rules. Always review with a human operator.",
    operator_summary: `[Rule-Based Triage] ${suggestedCategory.replace(/_/g, " ")} for ${(vehicleType || "vehicle").replace(/_/g, " ")} near ${locationLabel || "unspecified location"}. Priority: ${priority.toUpperCase()}.`,
  };
}
