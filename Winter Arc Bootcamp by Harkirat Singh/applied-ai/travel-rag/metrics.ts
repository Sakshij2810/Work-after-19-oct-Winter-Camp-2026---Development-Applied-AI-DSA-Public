import * as lancedb from "@lancedb/lancedb"

const db = await lancedb.connect("memory://")
const table = await db.createTable("arrows", [
  { name: "A", vector: [6, 8] },
  { name: "B", vector: [3, 3] },
  { name: "C", vector: [0, 15] }
])

const query = [3, 4]
for (const metric of ["cosine", "l2", "dot"] as const) {
  const hits = await table.vectorSearch(query).distanceType(metric).limit(3).toArray()
  console.log(metric, hits.map(h => h.name).join(" > "))
}
