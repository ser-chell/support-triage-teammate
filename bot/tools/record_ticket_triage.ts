import { defineTool } from "@grok/agent-sdk/tools";
import {
  buildIncidentId,
  evaluateTriagePolicy,
  normalizeIncidentKey,
} from "../lib/triage-policy.js";
import {
  RecordTriageInputSchema,
  type StoredIncident,
  type TriageDecision,
} from "../lib/types.js";

export default defineTool({
  description:
    "Deterministically records a ticket triage decision, deduplicates bug reports in durable ctx.host.kv, and returns the authoritative priority, incident ID, and whether engineering escalation is permitted.",
  effect: "idempotent",
  inputSchema: RecordTriageInputSchema,
  async execute(input, ctx) {
    const normalizedKey =
      input.category === "CONFIRMED_BUG" || input.category === "DUPLICATE_INCIDENT"
        ? normalizeIncidentKey(input.incidentKey) ?? "unspecified-defect"
        : null;

    const kvKey = normalizedKey ? `incident:${normalizedKey}` : null;
    let existingIncident: StoredIncident | null = null;

    if (kvKey) {
      const raw = await ctx.host.kv.get(kvKey);
      if (raw && typeof raw === "object" && "incidentId" in raw) {
        existingIncident = raw as StoredIncident;
      }
    }

    const decision: TriageDecision = evaluateTriagePolicy(input, existingIncident);
    const nowIso = ctx.now().toISOString();

    if (ctx.session.purpose !== "eval") {
      await ctx.host.kv.put(`ticket:${input.ticketId}`, {
        ...decision,
        sessionId: ctx.session.id,
        recordedAt: nowIso,
      });

      if (kvKey && decision.incidentId && decision.incidentKey) {
        const ticketIds = existingIncident
          ? Array.from(new Set([...existingIncident.ticketIds, input.ticketId]))
          : [input.ticketId];

        const updatedIncident: StoredIncident = {
          incidentId: existingIncident?.incidentId ?? buildIncidentId(decision.incidentKey),
          incidentKey: decision.incidentKey,
          firstTicketId: existingIncident?.firstTicketId ?? input.ticketId,
          ticketIds,
          affectedCount: ticketIds.length,
          codeCitation: decision.codeCitation ?? existingIncident?.codeCitation ?? null,
          escalatedToEng: existingIncident?.escalatedToEng ?? false,
          cloudAgentId: existingIncident?.cloudAgentId ?? null,
          prUrl: existingIncident?.prUrl ?? null,
          createdAt: existingIncident?.createdAt ?? nowIso,
          updatedAt: nowIso,
        };
        await ctx.host.kv.put(kvKey, updatedIncident);
      }
    }

    return {
      ...decision,
      sessionId: ctx.session.id,
      recordedAt: nowIso,
      persistedToKv: ctx.session.purpose !== "eval",
    };
  },
});
