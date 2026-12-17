import { defineAgent } from "@grok/agent-sdk";

const modelId = process.env.DEMO_MODEL?.trim() || "grok-4.7";
const repoDir =
  process.env.NORTHSTAR_REPO_DIR?.trim() ||
  "/Users/mitchlacsamana/dev/northstar-commerce";

export default defineAgent({
  name: "support-triage-teammate",
  description:
    "Scoped Northstar Commerce support triage AI teammate: inspects read-only order state and storefront code, deduplicates ticket bursts in KV, escalates confirmed bugs once, and hands human-approved fixes to a scoped Cursor Cloud Agent.",
  model:
    modelId === "grok-4.7"
      ? {
          id: "grok-4.7",
          params: [
            { id: "reasoning_effort", value: "high" },
            { id: "fast", value: "true" },
          ],
        }
      : modelId,
  // Code-enforced least privilege: read-only harness tools ONLY.
  // No shell, no local file edits, no delete, no task subagents.
  // Any actual code change must go through the scoped cursor-cloud-agents extension
  // pinned to ser-chell/northstar-commerce after explicit human approval in Slack.
  tools: ["read", "grep", "glob", "ls"],
  local: {
    workspaceDir: repoDir,
  },
  concurrency: {
    maxRunningTurns: 5,
  },
  hosting: {
    egressDomains: ["api.cursor.com"],
    secretNames: [
      "NORTHSTAR_SLACK_BOT_TOKEN",
      "NORTHSTAR_SLACK_APP_TOKEN",
      "NORTHSTAR_ENG_CHANNEL_ID",
    ],
  },
});
