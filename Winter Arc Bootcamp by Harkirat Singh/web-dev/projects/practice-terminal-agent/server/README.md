# server

To install dependencies:

```bash
bun install
```

To run:

```bash
bun run index.ts
```

To type check:

```bash
bun check
```

Run `bun fmt` to format the code.

This project was created using `bun init` in bun v1.4.4. [Bun](https://bun.com) is a fast all-in-one JavaScript runtime.

1. ✅ stage: call callLLM.
2. ✅ stage: stream output.
3. ✅ stage: tool calling without stream.
4. ✅ stage: tool calling with stream.
5. ✅ stage: stream + tool calling + agent loop.
6. ✅ stage: stream + tool calling + agent loop + sub-agent
7. ✅ stage: stream + tool calling + agent loop + 4 sub-agent hierarcy
8. ✅ stage: stream + tool calling + agent loop + 4 sub-agent hierarcy + Refactor and reuse runAgent()
9. stage: Context management and basic compaction: thresholds, safe pruning, preserving message groups
10. stage: LLM-based summarization integrated with compaction
