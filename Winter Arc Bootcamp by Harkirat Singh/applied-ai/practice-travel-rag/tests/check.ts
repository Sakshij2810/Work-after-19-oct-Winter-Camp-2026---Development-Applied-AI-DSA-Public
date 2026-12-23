import assert from "node:assert/strict";
import * as lancedb from "@lancedb/lancedb";
import { generateEmbedding } from "../embedding.ts";

// Step 1: Verify indexing
const db = await lancedb.connect("./.rag-db");
const table = await db.openTable("documents_demo");

assert.equal(await table.countRows(), 11);

// Step 2: Verify query embedding
const q = await generateEmbedding(
  "What was my budget for Spain and how much did I actually spend?",
);

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.00001);

assert.equal(q.length, 384);
near(Math.hypot(...q), 1);

// Step 3: Verify vector search using different metrics
const expectedFiles = [
  "spain-budget.txt",
  "spain-expenses.txt",
  "spain-hotel.txt",
];

for (const metric of ["cosine", "l2", "dot"] as const) {
  const hits = await table
    .vectorSearch(q)
    .distanceType(metric)
    .limit(3)
    .toArray();

  assert.deepEqual(
    hits.map((h) => h.filename),
    expectedFiles,
  );

  for (const h of hits) {
    const v = Array.from(h.vector as Iterable<number>);
    const dot = q.reduce((sum, x, i) => sum + x * v[i], 0);

    near(Math.hypot(...v), 1);

    if (metric === "cosine") {
      near(h._distance, 1 - dot);
    }

    if (metric === "l2") {
      near(h._distance, 2 - 2 * dot);
    }
  }
}

// Step 4: Mock Gemini API request
process.env.GEMINI_API_KEY = "test-only";

let sent = false;

globalThis.fetch = async (input, init) => {
  const req = new Request(input, init);
  const body = await req.json();

  const prompt = body.contents
    .flatMap((item: any) => item.parts)
    .map((part: any) => part.text)
    .join("\n");

  assert.ok(req.url.includes(":generateContent"));

  assert.match(prompt, /spain-budget.txt/);
  assert.match(prompt, /spain-expenses.txt/);
  assert.match(prompt, /spain-hotel.txt/);

  assert.doesNotMatch(prompt, /dubai-trip/);

  sent = true;

  return Response.json({
    candidates: [
      {
        content: {
          role: "model",
          parts: [
            {
              text: "Mock Gemini request passed.",
            },
          ],
        },
        finishReason: "STOP",
      },
    ],
  });
};

// Step 5: Execute index.ts
await import("../index.ts");

assert.ok(sent, "Gemini API request was not sent");

console.log("All RAG pipeline tests passed!");
