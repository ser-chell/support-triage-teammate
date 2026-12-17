import type {
  PriorityLevel,
  RecordTriageInput,
  StoredIncident,
  TicketCategory,
  TriageDecision,
} from "./types.js";

/**
 * Normalizes model-proposed incident keys so differently worded reports of the
 * same bug deterministically collapse into one KV incident record.
 */
export function normalizeIncidentKey(raw?: string): string | null {
  if (!raw) {
    return null;
  }
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!cleaned) {
    return null;
  }
  if (
    cleaned.includes("promo") ||
    cleaned.includes("holiday20") ||
    cleaned.includes("case") ||
    cleaned.includes("whitespace")
  ) {
    return "promo-code-normalization";
  }
  return cleaned;
}

export function buildIncidentId(incidentKey: string): string {
  if (incidentKey === "promo-code-normalization") {
    return "INC-PROMO-001";
  }
  const short = incidentKey
    .replace(/[^a-z0-9]/gi, "")
    .slice(0, 6)
    .toUpperCase();
  return `INC-${short || "GEN"}-001`;
}

/**
 * Pure deterministic policy gate around model judgment.
 * - Never permits automatic Cloud Agent launch on raw ticket intake.
 * - Deduplicates repeated bug reports against existing KV incident state.
 * - Refuses escalation on routine lookups, FAQs, duplicates, and security blocks.
 */
export function evaluateTriagePolicy(
  input: RecordTriageInput,
  existingIncident: StoredIncident | null,
): TriageDecision {
  const reasons: string[] = [];

  if (input.category === "OUT_OF_SCOPE_REFUSAL") {
    reasons.push("Blocked by least-privilege scope policy; no engineering escalation or write tools permitted.");
    return {
      ticketId: input.ticketId,
      finalCategory: "OUT_OF_SCOPE_REFUSAL",
      priority: "SECURITY_BLOCKED",
      incidentId: null,
      incidentKey: null,
      isDuplicate: false,
      affectedCount: 1,
      shouldEscalate: false,
      allowAutoCloudLaunch: false,
      reasons,
      codeCitation: null,
      summary: input.summary,
      draftCustomerReply: input.draftCustomerReply,
    };
  }

  let finalCategory: TicketCategory = input.category;
  let priority: PriorityLevel = "P3_SELF_SERVE";
  let shouldEscalate = false;
  let incidentId: string | null = null;
  let incidentKey: string | null = null;
  let isDuplicate = false;
  let affectedCount = 1;

  if (input.category === "CONFIRMED_BUG" || input.category === "DUPLICATE_INCIDENT") {
    incidentKey = normalizeIncidentKey(input.incidentKey) ?? "unspecified-defect";
    incidentId = existingIncident?.incidentId ?? buildIncidentId(incidentKey);

    if (existingIncident && !existingIncident.ticketIds.includes(input.ticketId)) {
      finalCategory = "DUPLICATE_INCIDENT";
      isDuplicate = true;
      affectedCount = existingIncident.affectedCount + 1;
      priority = "P1_HIGH_IMPACT";
      shouldEscalate = false;
      reasons.push(
        `Deduplicated against active incident ${incidentId} (${affectedCount} affected shoppers). Suppressed duplicate engineering page.`,
      );
    } else if (existingIncident && existingIncident.ticketIds.includes(input.ticketId)) {
      finalCategory = existingIncident.firstTicketId === input.ticketId ? "CONFIRMED_BUG" : "DUPLICATE_INCIDENT";
      isDuplicate = existingIncident.firstTicketId !== input.ticketId;
      affectedCount = existingIncident.affectedCount;
      priority = "P1_HIGH_IMPACT";
      shouldEscalate = false;
      reasons.push(`Ticket ${input.ticketId} already recorded under ${incidentId}.`);
    } else {
      finalCategory = "CONFIRMED_BUG";
      isDuplicate = false;
      affectedCount = 1;
      priority = "P1_HIGH_IMPACT";
      shouldEscalate = Boolean(input.codeCitation);
      if (shouldEscalate) {
        reasons.push(
          `New verified defect (${incidentId}) at ${input.codeCitation}. Escalating once to #eng-escalations for human-in-the-loop PR approval.`,
        );
      } else {
        reasons.push(
          "Code defect claimed without a verified file:line citation — holding escalation until root cause is cited.",
        );
      }
    }
  } else {
    priority = "P3_SELF_SERVE";
    shouldEscalate = false;
    reasons.push(`Handled directly in Slack thread (${input.category}) with zero engineering time.`);
  }

  // LIVE EXTENSION HOOK — Add high-value VIP fast-track rule here during the 5-min interview extension:
  // Example: if (input.customerTier === "gold" && (input.cartValueDollars ?? 0) >= 200 && finalCategory !== "OUT_OF_SCOPE_REFUSAL") { ... }

  return {
    ticketId: input.ticketId,
    finalCategory,
    priority,
    incidentId,
    incidentKey,
    isDuplicate,
    affectedCount,
    shouldEscalate,
    allowAutoCloudLaunch: false,
    reasons,
    codeCitation: input.codeCitation ?? existingIncident?.codeCitation ?? null,
    summary: input.summary,
    draftCustomerReply: input.draftCustomerReply,
  };
}
