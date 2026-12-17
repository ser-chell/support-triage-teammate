import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { normalizeIncidentKey } from "../lib/triage-policy.js";
import type { StoredIncident } from "../lib/types.js";

const EscalateInputSchema = z.object({
  incidentKey: z.string().min(1).describe("Canonical incident key from record_ticket_triage"),
  incidentId: z.string().min(1).describe("Incident ID such as INC-PROMO-001"),
  ticketId: z.string().min(1).describe("Originating ticket ID"),
  title: z.string().min(1).describe("Short engineering incident title"),
  codeCitation: z.string().min(1).describe("Verified file:line root cause in northstar-commerce"),
  rootCauseSummary: z.string().min(1).describe("Concise technical explanation of the defect"),
  proposedFix: z.string().min(1).describe("Brief summary of the code fix and test needed"),
});

export default defineTool({
  description:
    "Posts a single deduplicated engineering escalation card to #eng-escalations for a confirmed bug so a human can approve launching a Cursor Cloud Agent PR. Only call when record_ticket_triage returns shouldEscalate=true.",
  effect: "write",
  inputSchema: EscalateInputSchema,
  async execute(input, ctx) {
    const normalizedKey = normalizeIncidentKey(input.incidentKey) ?? input.incidentKey;
    const kvKey = `incident:${normalizedKey}`;

    if (ctx.session.purpose === "eval") {
      return {
        posted: false,
        suppressedDuplicate: false,
        mode: "eval-dry-run",
        incidentId: input.incidentId,
        channel: "#eng-escalations",
        messageTs: null,
      };
    }

    const raw = await ctx.host.kv.get(kvKey);
    const existing =
      raw && typeof raw === "object" && "incidentId" in raw
        ? (raw as StoredIncident)
        : null;

    if (existing?.escalatedToEng) {
      return {
        posted: false,
        suppressedDuplicate: true,
        mode: "kv-dedupe-guard",
        incidentId: existing.incidentId,
        channel: "#eng-escalations",
        messageTs: null,
      };
    }

    const engChannelId = process.env.NORTHSTAR_ENG_CHANNEL_ID?.trim();
    const botToken = process.env.NORTHSTAR_SLACK_BOT_TOKEN?.trim();

    const messageText = [
      `:rotating_light: *Confirmed Bug Escalation — ${input.incidentId}: ${input.title}*`,
      `• *Trigger Ticket:* \`${input.ticketId}\` (affected shoppers: ${existing?.affectedCount ?? 1})`,
      `• *Verified Code Root Cause:* \`${input.codeCitation}\``,
      `• *Diagnosis:* ${input.rootCauseSummary}`,
      `• *Proposed Fix:* ${input.proposedFix}`,
      `• *Human-in-the-Loop Gate:* Reply \`@Support Triage approve fix\` in this thread to launch a scoped Cursor Cloud Agent PR against \`ser-chell/northstar-commerce\` (with verification artifact + Bugbot review).`,
    ].join("\n");

    let posted = false;
    let messageTs: string | null = null;
    let mode = "local-preview";

    if (engChannelId && botToken) {
      const client = await ctx.host.slack.getClient();
      const resp = await client.chat.postMessage({
        channel: engChannelId,
        text: messageText,
        mrkdwn: true,
      });
      posted = resp.ok === true;
      messageTs = typeof resp.ts === "string" ? resp.ts : null;
      mode = "slack-live";
    }

    if (existing) {
      await ctx.host.kv.put(kvKey, {
        ...existing,
        escalatedToEng: true,
        updatedAt: ctx.now().toISOString(),
      });
    }

    return {
      posted,
      suppressedDuplicate: false,
      mode,
      incidentId: input.incidentId,
      channel: engChannelId || "#eng-escalations",
      messageTs,
    };
  },
});
