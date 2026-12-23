# Spain trip · RAG in TypeScript

Use Node.js 22.23.2 or compatible Node 22. Run commands from the folder containing package.json. After unzipping, run `npm ci`. The first embedding run downloads MiniLM into .cache.

- `npm run metrics` compares three ordinary 2D vectors without using Claude.
- `npm run local` indexes the six travel documents, prints the three rankings and the prompt. No API calls to Claude.
- For generation, copy .env.example to .env if it doesn't exist. Set GEMINI_API_KEY privately. Optionally set CLAUDE_MODEL to a model ID your account supports. Run `npm start`. With a key this sends the question and selected text to Claude and uses API credits. Without a key it ends after printing the prompt.
- Change question or k in index.ts, then run `npm run ask` to reuse the table. With a key this makes a live call. Use `npm run ask -- --local` to skip it.
- After changing documents run `npm run index`. Indexing replaces the local travel_demo table in .rag-db. The start, local and test scripts also reindex.
- `npm test` checks the original six fixtures, dimensions, normalization, all three distances and prompt construction with a mock Claude response.

Each short text file is one searchable record. Use fictional data. The sample budget is ₹2,00,000. Hotel and other expenses sum to ₹2,20,000. Top-k search alone cannot establish that all expenses are present.
