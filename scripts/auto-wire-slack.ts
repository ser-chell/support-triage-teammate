import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const envPath = resolve(process.cwd(), ".env.local");

function parseEnv(content: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    out[k] = v;
  }
  return out;
}

async function slackApi<T>(token: string, method: string, body?: Record<string, unknown>): Promise<T> {
  const url = body ? `https://slack.com/api/${method}` : `https://slack.com/api/${method}`;
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: {
      authorization: `Bearer ${token}`,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = (await res.json()) as { ok?: boolean; error?: string } & T;
  if (!data.ok) {
    throw new Error(`Slack ${method} failed: ${data.error ?? "unknown"}`);
  }
  return data;
}

async function main(): Promise<void> {
  if (!existsSync(envPath)) {
    throw new Error("Missing .env.local — fill NORTHSTAR_SLACK_BOT_TOKEN, NORTHSTAR_SLACK_APP_TOKEN, and ZENDESK_FEED_WEBHOOK_URL first.");
  }
  const raw = readFileSync(envPath, "utf8");
  const env = parseEnv(raw);
  const token = env.NORTHSTAR_SLACK_BOT_TOKEN;
  if (!token || !token.startsWith("xoxb-")) {
    throw new Error("NORTHSTAR_SLACK_BOT_TOKEN must start with xoxb- in .env.local");
  }

  const list = await slackApi<{
    channels: Array<{ id: string; name: string; is_member?: boolean }>;
  }>(token, "conversations.list?types=public_channel,private_channel&limit=200");

  const byName = new Map(list.channels.map((c) => [c.name, c]));
  const targets = [
    { name: "support-triage", envKey: "NORTHSTAR_SUPPORT_CHANNEL_ID" },
    { name: "eng-escalations", envKey: "NORTHSTAR_ENG_CHANNEL_ID" },
    { name: "product-feedback", envKey: "NORTHSTAR_FEEDBACK_CHANNEL_ID" },
  ];

  let updated = raw.trimEnd();
  for (const t of targets) {
    const ch = byName.get(t.name);
    if (!ch) {
      console.warn(`Warning: channel #${t.name} not found in workspace.`);
      continue;
    }
    if (!ch.is_member) {
      try {
        await slackApi(token, "conversations.join", { channel: ch.id });
        console.log(`Joined #${t.name} (${ch.id})`);
      } catch (err) {
        console.warn(`Could not auto-join #${t.name} (${ch.id}): ${String(err)} — run /invite @Support Triage in #${t.name}.`);
      }
    } else {
      console.log(`Already in #${t.name} (${ch.id})`);
    }

    const line = `${t.envKey}=${ch.id}`;
    const re = new RegExp(`^${t.envKey}=.*$`, "m");
    if (re.test(updated)) {
      updated = updated.replace(re, line);
    } else {
      updated += `\n${line}`;
    }
  }

  writeFileSync(envPath, updated + "\n", { mode: 0o600 });
  console.log("Updated .env.local with discovered channel IDs.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
