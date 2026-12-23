import assert from "node:assert/strict";
import * as lancedb from "@lancedb/lancedb";
import { generateEmbedding } from "../embedding.ts";

const db = await lancedb.connect("./.rag-db");
const table = await db.openTable("travel_demo");
assert.equal(await table.countRows(), 6);
const q = await generateEmbedding(
  "What was my budget for Spain and how much did I actually spend?",
);
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.00001);
assert.equal(q.length, 384);
near(Math.hypot(...q), 1);
for (const metric of ["cosine", "l2", "dot"] as const) {
  const hits = await table
    .vectorSearch(q)
    .distanceType(metric)
    .limit(3)
    .toArray();
  assert.deepEqual(
    hits.map((h) => h.filename),
    ["spain-budget.txt", "spain-expenses.txt", "spain-hotel.txt"],
  );
  for (const h of hits) {
    const v = Array.from(h.vector as Iterable<number>);
    const dot = q.reduce((sum, x, i) => sum + x * v[i], 0);
    near(Math.hypot(...v), 1);
    near(h._distance, metric === "l2" ? 2 - 2 * dot : 1 - dot);
  }
}
process.env.GEMINI_API_KEY = "test-only";
let sent = false;
globalThis.fetch = async (input, init) => {
  const req = new Request(input, init);
  const body = await req.json();
  const prompt = body.messages[0].content;
  assert.ok(req.url.endsWith("/v1/messages"));
  assert.match(prompt, /spain-budget.txt/);
  assert.match(prompt, /spain-expenses.txt/);
  assert.match(prompt, /spain-hotel.txt/);
  assert.doesNotMatch(prompt, /dubai-trip/);
  sent = true;
  return Response.json({
    content: [{ type: "text", text: "Mock Claude request passed." }],
  });
};
await import("../index.ts");
assert.ok(sent);
