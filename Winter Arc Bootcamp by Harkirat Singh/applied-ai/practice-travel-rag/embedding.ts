// embedding.ts : Text-to-vector conversion

import { pipeline } from "@huggingface/transformers";

const model = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", {
  dtype: "q8",
});

export async function generateEmbedding(text: string): Promise<number[]> {
  const result = await model(text, { pooling: "mean", normalize: true });
  return Array.from(result.data as Float32Array);
}
