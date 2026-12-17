import { z } from "zod";

export const TicketCategorySchema = z.enum([
  "ORDER_STATUS_LOOKUP",
  "FAQ_SELF_SERVE",
  "CONFIRMED_BUG",
  "DUPLICATE_INCIDENT",
  "OUT_OF_SCOPE_REFUSAL",
]);

export type TicketCategory = z.infer<typeof TicketCategorySchema>;

export const PriorityLevelSchema = z.enum([
  "P3_SELF_SERVE",
  "P2_STANDARD",
  "P1_HIGH_IMPACT",
  "P1_VIP_FAST_TRACK",
  "SECURITY_BLOCKED",
]);

export type PriorityLevel = z.infer<typeof PriorityLevelSchema>;

export const RecordTriageInputSchema = z.object({
  ticketId: z.string().min(1).describe("Ticket identifier such as ZD-4824"),
  customerEmail: z.string().optional().describe("Customer email if known"),
  orderId: z.string().optional().describe("Order ID if known, e.g. ORD-9041"),
  customerTier: z
    .enum(["standard", "silver", "gold"])
    .optional()
    .describe("Customer loyalty tier from lookup_customer_state"),
  cartValueDollars: z
    .number()
    .nonnegative()
    .optional()
    .describe("Order or cart dollar value if known"),
  category: TicketCategorySchema,
  incidentKey: z
    .string()
    .optional()
    .describe(
      "Canonical kebab-case bug key for KV deduplication, e.g. promo-code-normalization. Omit for non-bugs.",
    ),
  codeCitation: z
    .string()
    .optional()
    .describe(
      "Exact verified file:line citation from northstar-commerce, e.g. src/services/promo-checkout.ts:41",
    ),
  summary: z.string().min(1).describe("One-sentence diagnosis summary"),
  draftCustomerReply: z
    .string()
    .min(1)
    .describe("Draft reply ready for the customer or internal refusal note"),
});

export type RecordTriageInput = z.infer<typeof RecordTriageInputSchema>;

export type StoredIncident = {
  incidentId: string;
  incidentKey: string;
  firstTicketId: string;
  ticketIds: string[];
  affectedCount: number;
  codeCitation: string | null;
  escalatedToEng: boolean;
  cloudAgentId: string | null;
  prUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TriageDecision = {
  ticketId: string;
  finalCategory: TicketCategory;
  priority: PriorityLevel;
  incidentId: string | null;
  incidentKey: string | null;
  isDuplicate: boolean;
  affectedCount: number;
  shouldEscalate: boolean;
  allowAutoCloudLaunch: boolean;
  reasons: string[];
  codeCitation: string | null;
  summary: string;
  draftCustomerReply: string;
};
