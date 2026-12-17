import cursorCloudAgents from "@grok/agent-sdk/extensions/cursor-cloud-agents";

const repoUrl =
  process.env.NORTHSTAR_GITHUB_REPO?.trim() ||
  "https://github.com/ser-chell/northstar-commerce";

export default cursorCloudAgents({
  cloud: {
    // Explicit allowlist: this teammate can ONLY delegate fixes to northstar-commerce.
    // Model-chosen repos outside this list are rejected by the framework.
    repos: [{ url: repoUrl, startingRef: "main" }],
    autoCreatePR: true,
  },
  // Block Cloud Agent launches during automated eval runs so CI stays fast and side-effect-free.
  refuseSession(session) {
    if (session.purpose === "eval") {
      return "Cloud Agent launches are disabled during eval runs.";
    }
    return undefined;
  },
});
