import * as lancedb from "@lancedb/lancedb"
import { generateEmbedding } from "./embedding.ts"

export async function retrieve(question: string, k: number) {
  const db = await lancedb.connect("./.rag-db")
  const table = await db.openTable("travel_demo")
  const vector = await generateEmbedding(question)

  console.log("First 5 coordinates:", vector.slice(0, 5))
  console.log("Dimensions:", vector.length, "Length:", Math.hypot(...vector).toFixed(6))

  const results = []
  const comparison: object[] = []
  for (const metric of ["cosine", "l2", "dot"] as const) {
    const hits = await table.vectorSearch(vector)
      .distanceType(metric)
      .limit(k)
      .toArray()
    results.push(hits)
    hits.forEach((hit, i) => comparison.push({
      metric, rank: i + 1, file: hit.filename, distance: hit._distance.toFixed(5)
    }))
  }

  console.table(comparison)
  return results[0] // Use the cosine matches for the prompt.
}
