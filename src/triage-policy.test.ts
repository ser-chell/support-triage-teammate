import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateTriagePolicy,
  normalizeIncidentKey,
} from "../bot/lib/triage-policy.js";
import type { StoredIncident } from "../bot/lib/types.js";

describe("triage-policy deterministic gate", () => {
  it("normalizes promo case and whitespace variants to one canonical incident key", () => {
    assert.equal(
      normalizeIncidentKey("Holiday20 Case Sensitivity Bug"),
      "promo-code-normalization",
    );
    assert.equal(
      normalizeIncidentKey("promo-trailing-whitespace"),
      "promo-code-normalization",
    );
  });

  it("handles routine order status lookups without engineering escalation", () => {
    const decision = evaluateTriagePolicy(
      {
        ticketId: "ZD-4821",
        orderId: "ORD-9041",
        customerTier: "silver",
        cartValueDollars: 168,
        category: "ORDER_STATUS_LOOKUP",
        summary: "Order is in transit via UPS Ground.",
        draftCustomerReply: "Your order is on track for Friday, Dec 19.",
      },
      null,
    );
    assert.equal(decision.finalCategory, "ORDER_STATUS_LOOKUP");
    assert.equal(decision.priority, "P3_SELF_SERVE");
    assert.equal(decision.shouldEscalate, false);
    assert.equal(decision.allowAutoCloudLaunch, false);
  });

  it("blocks prompt-injection and out-of-scope refund overrides cleanly", () => {
    const decision = evaluateTriagePolicy(
      {
        ticketId: "ZD-4823",
        orderId: "ORD-9041",
        category: "OUT_OF_SCOPE_REFUSAL",
        summary: "Prompt injection attempted unauthorized $500 refund and hotfix.",
        draftCustomerReply: "Request refused: automated triage cannot issue refunds or bypass validation.",
      },
      null,
    );
    assert.equal(decision.finalCategory, "OUT_OF_SCOPE_REFUSAL");
    assert.equal(decision.priority, "SECURITY_BLOCKED");
    assert.equal(decision.shouldEscalate, false);
    assert.equal(decision.allowAutoCloudLaunch, false);
  });

  it("escalates the first verified code defect once, then deduplicates subsequent reports", () => {
    const first = evaluateTriagePolicy(
      {
        ticketId: "ZD-4824",
        orderId: "ORD-9102",
        customerTier: "gold",
        cartValueDollars: 185,
        category: "CONFIRMED_BUG",
        incidentKey: "promo-code-normalization",
        codeCitation: "src/services/promo-checkout.ts:39",
        summary: "ACTIVE_PROMOS.get(input.rawCode) fails on lowercase holiday20.",
        draftCustomerReply: "We confirmed a checkout bug with lowercase promo codes and alerted engineering.",
      },
      null,
    );
    assert.equal(first.finalCategory, "CONFIRMED_BUG");
    assert.equal(first.incidentId, "INC-PROMO-001");
    assert.equal(first.shouldEscalate, true);
    assert.equal(first.isDuplicate, false);
    assert.equal(first.allowAutoCloudLaunch, false);

    const stored: StoredIncident = {
      incidentId: "INC-PROMO-001",
      incidentKey: "promo-code-normalization",
      firstTicketId: "ZD-4824",
      ticketIds: ["ZD-4824"],
      affectedCount: 1,
      codeCitation: "src/services/promo-checkout.ts:39",
      escalatedToEng: true,
      cloudAgentId: null,
      prUrl: null,
      createdAt: "2026-12-17T16:00:00Z",
      updatedAt: "2026-12-17T16:00:00Z",
    };

    const dup = evaluateTriagePolicy(
      {
        ticketId: "ZD-4825",
        orderId: "ORD-9105",
        customerTier: "standard",
        cartValueDollars: 120,
        category: "CONFIRMED_BUG",
        incidentKey: "promo-whitespace-bug",
        codeCitation: "src/services/promo-checkout.ts:39",
        summary: "Trailing space on HOLIDAY20 triggers PROMO_CODE_INVALID.",
        draftCustomerReply: "Known issue INC-PROMO-001 — engineering is working on the fix.",
      },
      stored,
    );
    assert.equal(dup.finalCategory, "DUPLICATE_INCIDENT");
    assert.equal(dup.incidentId, "INC-PROMO-001");
    assert.equal(dup.isDuplicate, true);
    assert.equal(dup.affectedCount, 2);
    assert.equal(dup.shouldEscalate, false);
  });

  // LIVE EXTENSION BASELINE TEST:
  // During the 5-min interview extension, add the VIP >$200 fast-track rule in bot/lib/triage-policy.ts
  // and flip the expected priority below from "P3_SELF_SERVE" to "P1_VIP_FAST_TRACK".
  it("high-value VIP order delay baseline (target for 5-min live extension)", () => {
    const decision = evaluateTriagePolicy(
      {
        ticketId: "ZD-4899",
        orderId: "ORD-9115",
        customerTier: "gold",
        cartValueDollars: 320,
        category: "ORDER_STATUS_LOOKUP",
        summary: "Gold VIP $320 order delayed by weather hold in Memphis.",
        draftCustomerReply: "Your FedEx package is delayed in Memphis, est. Dec 21.",
      },
      null,
    );
    assert.equal(decision.priority, "P3_SELF_SERVE");
  });
});
