import { QUAL_RANK } from "./constants";
import type { EligibilityResult, Opportunity, StudentProfile } from "./types";

/* ---------- date helpers (all date-only, local time) ---------- */

export function parseDate(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function daysLeft(lastDate: string): number {
  const today = parseDate(todayISO());
  return Math.round((parseDate(lastDate).getTime() - today.getTime()) / 86_400_000);
}

/** Exact completed years of age on a given date. */
export function ageOn(dob: string, onDate: Date): number {
  const b = parseDate(dob);
  let age = onDate.getFullYear() - b.getFullYear();
  const m = onDate.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && onDate.getDate() < b.getDate())) age--;
  return age;
}

/* ---------- helpers ---------- */

const normQual = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const QUAL_LOOKUP: Record<string, number> = {
  ...Object.fromEntries(Object.entries(QUAL_RANK).map(([k, v]) => [normQual(k), v])),
  graduation: 4, postgraduate: 5, postgraduation: 5, doctorate: 6,
};

function categoryRelaxation(o: Opportunity, category: string): number {
  switch (category) {
    case "OBC-NCL": return o.relaxation_obc ?? 0;
    case "SC":
    case "ST": return o.relaxation_sc_st ?? 0;
    case "EWS": return o.relaxation_ews ?? 0;
    default: return 0;
  }
}

function genderAllowed(rule: string | null, gender: string): boolean {
  if (!rule || !rule.trim()) return true;
  const tokens = rule.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  if (tokens.some((t) => ["all", "any", "both", "everyone", "open"].includes(t))) return true;
  return tokens.includes(gender.toLowerCase());
}

/* ---------- the engine ---------- */

export function checkEligibility(p: StudentProfile, o: Opportunity): EligibilityResult {
  const passed: string[] = [];
  const failed: string[] = [];

  // 1. Age on cutoff date (or today)
  const cutoff = o.age_cutoff_date ? parseDate(o.age_cutoff_date) : parseDate(todayISO());
  const age = ageOn(p.dob, cutoff);
  const relax =
    categoryRelaxation(o, p.category) +
    (p.is_pwd ? o.relaxation_pwd ?? 0 : 0) +
    (p.gender === "Female" ? o.relaxation_female ?? 0 : 0);
  const effectiveMax = o.max_age_general !== null ? o.max_age_general + relax : null;
  let ageOk = true;
  if (o.min_age !== null && age < o.min_age) {
    ageOk = false;
    failed.push(`Too young: age ${age} on cutoff, minimum ${o.min_age}`);
  }
  if (effectiveMax !== null && age > effectiveMax) {
    ageOk = false;
    failed.push(`Over age: ${age} on cutoff, your limit is ${effectiveMax}`);
  }
  if (ageOk) passed.push(`Age ${age} on cutoff`);

  // 2. Marital status
  if (o.must_be_unmarried) {
    if (p.marital_status === "Unmarried") passed.push("Unmarried requirement met");
    else failed.push("Only for unmarried candidates");
  }

  // 3. Qualification rank + final-year rule
  const required = o.min_qualification ? QUAL_LOOKUP[normQual(o.min_qualification)] : undefined;
  const have = QUAL_RANK[p.highest_qualification];
  if (required !== undefined) {
    if (have >= required) passed.push(`${p.highest_qualification} meets ${o.min_qualification}`);
    else failed.push(`Needs ${o.min_qualification}, you have ${p.highest_qualification}`);
  }
  if (p.is_final_year) {
    if (o.final_year_eligible) passed.push("Final-year students allowed");
    else failed.push("Final-year students not allowed");
  }

  // 4. Stream
  const streams = o.accepted_streams ?? [];
  if (streams.length) {
    if (streams.includes("Any")) passed.push("Any stream accepted");
    else if (streams.includes(p.stream)) passed.push(`Stream ${p.stream} accepted`);
    else failed.push(`Needs stream: ${streams.join(", ")}`);
  }

  // 5. Percentage
  if (o.min_percentage !== null) {
    if ((p.percentage ?? 0) >= o.min_percentage) passed.push(`${p.percentage}% ≥ ${o.min_percentage}% required`);
    else failed.push(`Needs ${o.min_percentage}%, you have ${p.percentage ?? 0}%`);
  }

  // 6. Gender
  if (o.gender_eligibility && o.gender_eligibility.trim()) {
    if (genderAllowed(o.gender_eligibility, p.gender)) passed.push("Gender criteria met");
    else failed.push(`Open to ${o.gender_eligibility} only`);
  }

  // 7. Domicile
  if (o.is_all_india === true) passed.push("Open all-India");
  else if ((o.eligible_states ?? []).includes(p.domicile_state)) passed.push(`Domicile ${p.domicile_state} eligible`);
  else failed.push(`Only for ${(o.eligible_states ?? []).join(", ") || "specific states"}`);

  // 8. Entrance score requirement (GATE / CUET / CAT / AFCAT)
  const needed = ["GATE", "CUET", "CAT", "AFCAT"].filter((e) =>
    new RegExp(`\\b${e}\\b`, "i").test(o.required_exam_score ?? "")
  );
  if (needed.length) {
    const has = needed.filter((e) => p.qualified_exams.includes(e));
    if (has.length) passed.push(`${has.join(" / ")} qualified`);
    else failed.push(`Needs ${needed.join(" / ")} score`);
  }

  const eligible = failed.length === 0;
  if (eligible && passed.length) passed[0] = `Eligible • ${passed[0]}`;
  return { eligible, passed, failed };
}
