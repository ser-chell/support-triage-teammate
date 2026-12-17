# Northstar Commerce — Support Triage AI Teammate

A narrowly scoped enterprise AI teammate built with **`@grok/agent-sdk`**, operating natively inside Slack (`#support-triage` and `#eng-escalations`), deduplicating incoming Zendesk ticket bursts with durable `ctx.host.kv` state, diagnosing real bugs read-only against [`ser-chell/northstar-commerce`](https://github.com/ser-chell/northstar-commerce), and delegating human-approved fixes to an asynchronous **Cursor Cloud Agent** that generates a verification artifact and opens a real GitHub PR for Bugbot review.

## Architecture

```text
Zendesk Ticket Feed -> Slack #support-triage -> Scoped Agent SDK Teammate (bot/)
  ├── Track 1 (General Support): Order lookup, policy FAQ, prompt-injection refusal, KV dedupe -> Threaded Slack reply
  └── Track 2 (Support -> SDLC): Read-only code diagnosis -> Single escalation to #eng-escalations
        -> Human-in-the-loop approval ("@Support Triage approve fix")
        -> Scoped Cursor Cloud Agent (cloud__launch, autoCreatePR: true)
        -> Verification artifact + Real GitHub PR -> Bugbot review -> Human merge
```

## Key Scope Controls (Code-Enforced Least Privilege)

- **`bot/agent.ts`:** Read-only harness allowlist (`tools: ["read", "grep", "glob", "ls"]`) — no shell, no local file edits; `concurrency.maxRunningTurns: 5`; explicit `hosting.egressDomains` and `hosting.secretNames`.
- **`bot/channels/slack.ts`:** Native `slackChannel` with `policy.blockExternals: true`, channel watch pinned to `#support-triage`, and live streaming tool + reasoning cards.
- **`bot/extensions/cloud.ts`:** `cursorCloudAgents` strictly allowlisted to `https://github.com/ser-chell/northstar-commerce` (`autoCreatePR: true`) and blocked during eval runs.
- **`bot/tools/record_ticket_triage.ts` + `bot/lib/triage-policy.ts`:** Deterministic TypeScript deduplication in `ctx.host.kv` and human-approval gating around model judgment.

## Quickstart (Node 22.13+, never Bun)

```bash
npm install
cp .env.example .env.local   # fill Slack tokens + channel IDs + webhook URL
npm run demo:reset           # runs tsc --noEmit, unit tests, and agent-sdk validate
npm run dev                  # starts Socket Mode Slack teammate + Playground on :3000
npm run slides               # serves 5-slide deck on http://127.0.0.1:3040
```

## Live Demo Commands

```bash
npm run demo:seed            # seeds #product-feedback with retail requests (Use Case 2 visual)
npm run demo:storm           # fires 6 mixed Zendesk tickets into #support-triage
npm run eval                 # runs 5 parallel Agent SDK trajectory evals
```
