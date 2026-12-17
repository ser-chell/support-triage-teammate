import { defineHook } from "@grok/agent-sdk/hooks";

export default defineHook({
  events: {
    async "action.result"(event, ctx) {
      if (ctx.session.purpose === "eval") {
        return;
      }
      const key = `tool-count:${ctx.session.id}`;
      const prior = await ctx.host.kv.get(key);
      const count = (typeof prior === "number" ? prior : 0) + 1;
      await ctx.host.kv.put(key, count);

      const status = event.data.isError ? "ERROR" : "OK";
      console.error(
        `[audit] session=${ctx.session.id} tool=${event.data.toolName} status=${status} calls=${count}`,
      );
    },

    async "turn.completed"(event, ctx) {
      if (ctx.session.purpose === "eval") {
        return;
      }
      const countKey = `tool-count:${ctx.session.id}`;
      const storedCount = await ctx.host.kv.get(countKey);
      const calls = typeof storedCount === "number" ? storedCount : 0;
      await ctx.host.kv.delete(countKey);

      const usage = event.data.usage;
      const record = {
        sessionId: ctx.session.id,
        status: "completed",
        toolCalls: calls,
        inputTokens: usage?.inputTokens ?? null,
        outputTokens: usage?.outputTokens ?? null,
        cacheReadTokens: usage?.cacheReadTokens ?? null,
        reasoningTokens: usage?.reasoningTokens ?? null,
        completedAt: new Date().toISOString(),
      };
      await ctx.host.kv.put(`audit:${ctx.session.id}`, record);
      console.error(
        `[audit] session=${ctx.session.id} turn=completed tools=${calls} in=${record.inputTokens ?? "n/a"} out=${record.outputTokens ?? "n/a"} cached=${record.cacheReadTokens ?? "n/a"}`,
      );
    },

    async "turn.failed"(event, ctx) {
      if (ctx.session.purpose === "eval") {
        return;
      }
      await ctx.host.kv.delete(`tool-count:${ctx.session.id}`);
      console.error(
        `[audit] session=${ctx.session.id} turn=failed status=${event.data.status ?? "error"} code=${event.data.code ?? "unknown"} message=${event.data.message}`,
      );
    },
  },
});
