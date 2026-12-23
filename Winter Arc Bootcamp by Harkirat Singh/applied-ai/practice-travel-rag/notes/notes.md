1. node --env-file-if-exists=.env --import tsx index.ts
   ----> The order is:

1) --env-file-if-exists=.env : tells Node.js to read the .env file from your project directory.
2) Node loads the variables into process.env.
3) --import tsx : loads the TypeScript execution support.
4) Node executes index.ts.

Q. There are 3 common ways to access environment variables stored in a .env file.

1. --env-file -> Node.js loads the specified file; errors if missing.
2. dotenv -> Third-party package loads the file into process.env.
3. --env-file-if-exists -> Node.js loads the file if present; continues if missing.

Important interview clarification: These are three commonly used approaches/options, but technically there are only two loading mechanisms here: Node.js native environment-file loading and the dotenv package. Both expose values through process.env.

Interview-ready answer

"I generally use two approaches to load .env variables in Node.js. First, Node.js provides native support through --env-file or --env-file-if-exists. Second, we can use the dotenv package and call dotenv.config(). In both cases, variables become accessible through process.env. In production, environment variables are usually configured through the deployment platform rather than relying on a local .env file."
