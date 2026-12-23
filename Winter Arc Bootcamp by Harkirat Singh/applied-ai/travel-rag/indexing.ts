import { readdir, readFile } from "node:fs/promises"
import * as lancedb from "@lancedb/lancedb"
import { generateEmbedding } from "./embedding.ts"

const files = await readdir("./documents")
const rows = []
for (const filename of files.sort()) {
  if (!filename.endsWith(".txt")) continue
  const content = (await readFile("./documents/" + filename, "utf8")).trim()
  if (!content) continue
  const vector = await generateEmbedding(content)
  rows.push({ filename, content, vector })
  console.log(filename, vector.length, "dimensions")
}

if (!rows.length) throw new Error("Add a nonempty .txt file to documents/")
const db = await lancedb.connect("./.rag-db")
const table = await db.createTable("travel_demo", rows, { mode: "overwrite" })
console.log("Indexed", await table.countRows(), "documents")
