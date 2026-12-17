import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

function loadEnvLocal(): void {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) {
    return;
  }
  const lines = readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const eq = trimmed.indexOf("=");
    if (eq === -1) {
      continue;
    }
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function postSlack(token: string, channel: string, text: string): Promise<void> {
  const res = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ channel, text, mrkdwn: true }),
  });
  const data = (await res.json()) as { ok?: boolean; error?: string };
  if (!data.ok) {
    throw new Error(`Slack chat.postMessage failed on ${channel}: ${data.error ?? "unknown"}`);
  }
}

async function main(): Promise<void> {
  loadEnvLocal();
  const token = process.env.NORTHSTAR_SLACK_BOT_TOKEN?.trim();
  const feedbackChannel = process.env.NORTHSTAR_FEEDBACK_CHANNEL_ID?.trim();

  if (!token || !feedbackChannel) {
    console.error(
      "Set NORTHSTAR_SLACK_BOT_TOKEN and NORTHSTAR_FEEDBACK_CHANNEL_ID in .env.local to seed #product-feedback.",
    );
    process.exit(1);
  }

  const samples = [
    ":bulb: *Customer Feedback (Enterprise Retail Advisory):* 14 shoppers this week asked for a *gift-receipt toggle* at checkout that hides prices on the packing slip.",
    ":bulb: *Customer Feedback (VIP Loyalty):* Silver-tier members keep asking for a live progress bar in the cart showing exact dollars left to unlock $50 free shipping (`src/services/loyalty-shipping.ts`).",
    ":bulb: *Product Ops Note:* Notice how `#product-feedback` stays isolated from `#support-triage` — a dedicated `@feedback-pm` Agent SDK teammate would own this channel with its own spec rubric and repo scope.",
  ];

  for (const text of samples) {
    await postSlack(token, feedbackChannel, text);
  }
  console.log("Seeded #product-feedback with 3 realistic retail requests.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
