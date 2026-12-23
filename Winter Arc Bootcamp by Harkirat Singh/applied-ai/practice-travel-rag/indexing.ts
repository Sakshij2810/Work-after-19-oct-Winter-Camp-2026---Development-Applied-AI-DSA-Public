// indexing.ts :  Document ingestion and indexing

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { getFileExtension } from "./helpers.ts";
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import { generateEmbedding } from "./embedding.ts";
import * as lancedb from "@lancedb/lancedb";

// Step 1: iterate over all docmunets to fetch content
const files = await readdir("./documents");
const rows = [];

for (const filename of files.sort()) {
  const filePath = path.join("./documents", filename);
  const fileExtension = getFileExtension(filename);

  // Step 2: get content from documents
  let content;

  if (fileExtension === "pdf") {
    const pdfBuffer = await readFile(filePath);
    const parse = new PDFParse({ data: pdfBuffer });

    try {
      const parsedContent = await parse.getText();
      content = parsedContent.text;
    } finally {
      await parse.destroy();
    }
  } else if (fileExtension === "docx") {
    const docxBuffer = await readFile(filePath);
    const parse = await mammoth.extractRawText({ buffer: docxBuffer });
    content = parse.value;
  } else {
    content = await readFile(filePath, "utf-8");
  }

  content = content.trim();
  if (!content) continue;

  // Step 3:  generate Embedding of content
  const vector = await generateEmbedding(content);

  // Step 4: insert filename, content, vector into row array
  rows.push({ filename, content, vector });

  console.log(filename, vector.length, "dimensions");
}

// console.log("rows.......", rows);

// Step 5: connect with db and create table with rows data
if (!rows.length) throw new Error("Add a nonempty .txt file to documents/");

const db = await lancedb.connect("./.rag-db");
const table = await db.createTable("documents_demo", rows, {
  mode: "overwrite", // Replace the existing table with a new table containing the supplied rows.
});

console.log("Indexed", await table.countRows(), "Documents");
