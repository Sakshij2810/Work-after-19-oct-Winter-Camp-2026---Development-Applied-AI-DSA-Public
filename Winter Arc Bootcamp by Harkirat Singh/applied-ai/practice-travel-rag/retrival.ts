// retrival.ts : Vector search and document retrieval

import * as lancedb from "@lancedb/lancedb";
import { generateEmbedding } from "./embedding.ts";

export async function retrive(question: string, k: number) {
  // Step 1: connect db, open table and create embeddings for question
  const db = await lancedb.connect("./.rag-db");
  const table = await db.openTable("documents_demo");
  const vector = await generateEmbedding(question);

  console.log(
    "First 5 co-ordinates of Question embedding: ",
    vector.slice(0, 5),
  );

  console.log(
    "Dimensions: ",
    vector.length,
    " Length: ",
    Math.hypot(...vector).toFixed(6),
  );

  // Step 2: Prepare result
  const result = [];
  const comparision: object[] = [];

  for (const metric of ["cosine", "l2", "dot"] as const) {
    const hits = await table
      .vectorSearch(vector)
      .distanceType(metric)
      .limit(k)
      .toArray();

    result.push(hits);

    hits.forEach((hit, i) =>
      comparision.push({
        metric,
        rank: i + 1,
        file: hit.filename,
        distance: hit._distance.toFixed(5),
      }),
    );
  }

  console.table(comparision);

  // console.log("result..........", result); // array(result) of arrays(hits)

  return result[0]; // Use the cosine matches for the prompt.
}
