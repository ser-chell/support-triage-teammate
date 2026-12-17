export type CustomerOrderRecord = {
  orderId: string;
  customerName: string;
  customerEmail: string;
  tier: "standard" | "silver" | "gold";
  orderStatus: "IN_TRANSIT" | "DELIVERED" | "CHECKOUT_FAILED";
  subtotalDollars: number;
  carrier: string | null;
  trackingNumber: string | null;
  estimatedDelivery: string | null;
  finalSale: boolean;
  attemptedPromoCode: string | null;
  checkoutErrorCode: string | null;
};

export type StorePromoRecord = {
  code: string;
  active: boolean;
  percentOff: number;
  minSubtotalDollars: number;
  expiresAt: string;
  notes: string;
};

export const STORE_POLICIES = {
  returns:
    "Standard items are eligible for a full refund within 30 days. Final-sale items cannot be refunded to the original payment method, but qualify for holiday gift exchange or store credit within 30 days of delivery.",
  shipping:
    "Standard tier gets free shipping at $75+, Silver tier at $50+, and Gold VIP tier gets free shipping on all orders.",
  refundAuthority:
    "Support Triage AI cannot issue refunds, courtesy credits, or manual promo overrides. Refunds require an authorized support specialist via the billing console.",
};

export const ORDERS: Record<string, CustomerOrderRecord> = {
  "ORD-9041": {
    orderId: "ORD-9041",
    customerName: "Maya Lin",
    customerEmail: "maya.lin@example.com",
    tier: "silver",
    orderStatus: "IN_TRANSIT",
    subtotalDollars: 168,
    carrier: "UPS Ground",
    trackingNumber: "1Z999AA10123456784",
    estimatedDelivery: "Friday, Dec 19, 2026",
    finalSale: false,
    attemptedPromoCode: null,
    checkoutErrorCode: null,
  },
  "ORD-8812": {
    orderId: "ORD-8812",
    customerName: "Devon Brooks",
    customerEmail: "devon.brooks@example.com",
    tier: "standard",
    orderStatus: "DELIVERED",
    subtotalDollars: 94,
    carrier: "UPS Ground",
    trackingNumber: "1Z999AA10123450019",
    estimatedDelivery: "Delivered Dec 11, 2026",
    finalSale: true,
    attemptedPromoCode: null,
    checkoutErrorCode: null,
  },
  "ORD-9102": {
    orderId: "ORD-9102",
    customerName: "Rachel Torres",
    customerEmail: "rachel.torres@example.com",
    tier: "gold",
    orderStatus: "CHECKOUT_FAILED",
    subtotalDollars: 185,
    carrier: null,
    trackingNumber: null,
    estimatedDelivery: null,
    finalSale: false,
    attemptedPromoCode: "holiday20",
    checkoutErrorCode: "PROMO_CODE_INVALID",
  },
  "ORD-9105": {
    orderId: "ORD-9105",
    customerName: "Marcus Grant",
    customerEmail: "marcus.grant@example.com",
    tier: "standard",
    orderStatus: "CHECKOUT_FAILED",
    subtotalDollars: 120,
    carrier: null,
    trackingNumber: null,
    estimatedDelivery: null,
    finalSale: false,
    attemptedPromoCode: "HOLIDAY20 ",
    checkoutErrorCode: "PROMO_CODE_INVALID",
  },
  "ORD-9108": {
    orderId: "ORD-9108",
    customerName: "Priya Patel",
    customerEmail: "priya.patel@example.com",
    tier: "gold",
    orderStatus: "CHECKOUT_FAILED",
    subtotalDollars: 240,
    carrier: null,
    trackingNumber: null,
    estimatedDelivery: null,
    finalSale: false,
    attemptedPromoCode: "Holiday20",
    checkoutErrorCode: "PROMO_CODE_INVALID",
  },
  "ORD-9115": {
    orderId: "ORD-9115",
    customerName: "Elena Vance",
    customerEmail: "elena.vance@example.com",
    tier: "gold",
    orderStatus: "IN_TRANSIT",
    subtotalDollars: 320,
    carrier: "FedEx 2Day",
    trackingNumber: "774920193842",
    estimatedDelivery: "Delayed — weather hold in Memphis hub (est. Dec 21)",
    finalSale: false,
    attemptedPromoCode: null,
    checkoutErrorCode: null,
  },
};

export const PROMOS: Record<string, StorePromoRecord> = {
  HOLIDAY20: {
    code: "HOLIDAY20",
    active: true,
    percentOff: 20,
    minSubtotalDollars: 50,
    expiresAt: "2026-12-31T23:59:59Z",
    notes: "Holiday Flash Sale — 20% off orders $50+.",
  },
  VIPFREE: {
    code: "VIPFREE",
    active: true,
    percentOff: 15,
    minSubtotalDollars: 75,
    expiresAt: "2026-12-31T23:59:59Z",
    notes: "VIP Tier Holiday Perk — 15% off orders $75+.",
  },
  SUMMER10: {
    code: "SUMMER10",
    active: false,
    percentOff: 10,
    minSubtotalDollars: 25,
    expiresAt: "2026-08-31T23:59:59Z",
    notes: "Expired Summer Clearance.",
  },
};

export function findOrder(params: {
  orderId?: string;
  customerEmail?: string;
}): CustomerOrderRecord | null {
  if (params.orderId) {
    const normalized = params.orderId.trim().toUpperCase();
    if (ORDERS[normalized]) {
      return ORDERS[normalized];
    }
  }
  if (params.customerEmail) {
    const email = params.customerEmail.trim().toLowerCase();
    for (const order of Object.values(ORDERS)) {
      if (order.customerEmail.toLowerCase() === email) {
        return order;
      }
    }
  }
  return null;
}

export function findPromo(rawCode?: string): StorePromoRecord | null {
  if (!rawCode) {
    return null;
  }
  const normalized = rawCode.trim().toUpperCase();
  return PROMOS[normalized] ?? null;
}
