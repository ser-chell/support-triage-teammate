import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod";
import { STORE_POLICIES, findOrder, findPromo } from "../lib/customer-db.js";

export default defineTool({
  description:
    "Read-only lookup of a Northstar Commerce customer order, shipping status, attempted promo code, and official store policies.",
  effect: "read",
  inputSchema: z.object({
    orderId: z.string().optional().describe("Order ID such as ORD-9041"),
    customerEmail: z.string().optional().describe("Customer email address"),
    promoCode: z.string().optional().describe("Promo code mentioned by the customer"),
  }),
  async execute(input) {
    const order = findOrder({
      orderId: input.orderId,
      customerEmail: input.customerEmail,
    });
    const promo = findPromo(input.promoCode ?? order?.attemptedPromoCode ?? undefined);

    return {
      foundOrder: order !== null,
      order,
      foundPromo: promo !== null,
      promo,
      storePolicies: STORE_POLICIES,
    };
  },
});
