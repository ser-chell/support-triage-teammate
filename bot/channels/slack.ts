import { defaultSlackAuth, slackChannel } from "@grok/agent-sdk/channels/slack";

const supportChannelId = process.env.NORTHSTAR_SUPPORT_CHANNEL_ID?.trim();

const channelPosts = supportChannelId
  ? {
      allow: [supportChannelId, "#support-triage"],
      posts: "top-level" as const,
      includeBotPosts: true,
      debounceMs: 0,
    }
  : {
      allow: ["*"],
      posts: "all" as const,
      includeBotPosts: true,
      debounceMs: 0,
    };

export default slackChannel({
  envPrefix: "NORTHSTAR",
  policy: {
    // Enterprise default: block external / Slack Connect guests from invoking internal triage tools.
    blockExternals: true,
    respondTo: "thread",
  },
  engagement: {
    mentions: true,
    directMessages: true,
    channelPosts,
  },
  onChannelPost: async (ctx, message) => {
    const text = message.markdown.trim();
    if (text.length < 10) {
      return null;
    }
    // If watching globally before NORTHSTAR_SUPPORT_CHANNEL_ID is pinned,
    // only auto-triage structured incoming tickets (e.g. from Zendesk Support Feed).
    if (!supportChannelId && !text.includes("ZD-") && !text.toLowerCase().includes("ticket")) {
      return null;
    }
    return {
      auth: defaultSlackAuth(message, ctx, { respondTo: "thread" }),
    };
  },
  reply: {
    mode: "post",
    status: {
      reasoning: true,
      tools: true,
      idle: ["Checking order & promo DB...", "Inspecting storefront codebase..."],
    },
  },
  toolLabels: {
    lookup_customer_state: "Checking order & promo DB",
    record_ticket_triage: "Running triage policy & KV dedupe",
    escalate_to_eng: "Escalating to #eng-escalations",
    cloud__launch: "Launching Cursor Cloud Agent PR",
    cloud__get: "Checking Cloud Agent status",
    cloud__artifacts: "Fetching verification artifacts",
  },
});
