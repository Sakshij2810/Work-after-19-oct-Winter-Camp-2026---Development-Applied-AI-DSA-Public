import Groq from "groq-sdk";
import { promisify } from "node:util";
import { exec } from "node:child_process";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { prompt1, prompt2 } from "./prompts";
import { SUMMARY_SYSTEM_PROMPT } from "./content.prompt";
import { logger } from "./logger";

// ======================================================================================================================================================================
// 1. TYPES AND CONFIGURATION
// ======================================================================================================================================================================

// Groq message types
type ChatMessage = Groq.Chat.ChatCompletionMessageParam;
type ToolMessage = Groq.Chat.ChatCompletionToolMessageParam;
type ToolCall = Groq.Chat.ChatCompletionMessageToolCall;
type ChatFunctionTool = Groq.Chat.ChatCompletionTool;
type ChatMessages = ChatMessage[];

// Constants
const MAX_AGENT_DEPTH = 4; // Maximum hierarchy depth.
const MAX_AGENT_TURNS = 30; // Maximum LLM/tool-execution iterations per agent.
const MODEL = "openai/gpt-oss-20b";
const MAX_CONTEXT_TOKENS = 3_000; // Trigger compaction when estimated history exceeds this value.
const TARGET_CONTEXT_TOKENS = 2_000; // Try to reduce history to this size after compaction.
const MIN_RECENT_GROUPS = 4; // Always preserve the latest four interaction groups.

// ---------------------------------------------------------------------------- Stage 10: Summarization configuration ----------------------------------------------------------------------------
const MAX_SUMMARY_INPUT_TOKENS = 3_500;
const MAX_SUMMARY_TOKENS = 800;
const SUMMARY_START = "\n\n<conversation_summary>\n";
const SUMMARY_END = "\n</conversation_summary>";

// Groq client
const client = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

// ======================================================================================================================================================================
// 2. TOOL DEFINITIONS
// ======================================================================================================================================================================

const tools: ChatFunctionTool[] = [
  // ----------------------------------------------------------
  // Tool 1: Get Weather
  // ----------------------------------------------------------
  {
    type: "function",
    function: {
      name: "get_weather",
      description: "Get weather of the City.",
      parameters: {
        type: "object",
        properties: {
          city: {
            type: "string",
            description: "Name of the City.",
          },
        },
        required: ["city"],
      },
    },
  },

  // ----------------------------------------------------------
  // Tool 2: Bash
  // ----------------------------------------------------------
  {
    type: "function",
    function: {
      name: "bash",
      description:
        "Execute shell commands in the current workspace. Use this tool to inspect project structure, read and search files, execute scripts, run tests, manage dependencies, and perform development operations. Prefer targeted commands and limit large outputs. For large datasets or directories, inspect relevant portions instead of dumping everything at once. Tool output may be truncated, so retrieve additional information selectively when needed.",
      parameters: {
        type: "object",
        properties: {
          command: {
            type: "string",
            description:
              "This is the command which bash tool will perform for you.",
          },
        },
        required: ["command"],
      },
    },
  },

  // ----------------------------------------------------------
  // Tool 3: Write file
  // ----------------------------------------------------------
  {
    type: "function",
    function: {
      name: "write_file",
      description:
        "Create a new file or overwrite an existing file with the provided content. Automatically creates missing parent directories. Paths must be relative to the current workspace root. Use this tool when creating or replacing file contents.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "File path relative to the project directory.",
          },
          content: {
            type: "string",
            description: "Complete file content.",
          },
        },
        required: ["path", "content"],
      },
    },
  },

  // ----------------------------------------------------------
  // Tool 3: Delegate to Sub-Agent
  // ----------------------------------------------------------
  {
    type: "function",
    function: {
      name: "delegate_to_sub_agent",
      description:
        "Delegate an independent task to a sub-agent. The sub-agent will execute the task and return its findings.",
      parameters: {
        type: "object",
        properties: {
          task: {
            type: "string",
            description: "The specific task assigned to the sub-agent.",
          },
        },
        required: ["task"],
      },
    },
  },
];

const subAgentTools = tools; // All agents currently have access to the same tools. Depth validation prevents delegation beyond Level 4.

// ======================================================================================================================================================================
// 3. MAIN AGENT MESSAGES
// ======================================================================================================================================================================

const messages: ChatMessage[] = [
  {
    role: "system",
    content: `
You are an autonomous AI agent operating within a workspace.

Your responsibility is to understand the user's request and
complete it using the available tools.

General guidelines:

1. Understand the user's actual objective before taking action.
2. Inspect the existing workspace and relevant files when necessary.
3. Determine an appropriate approach based on the task.
4. Execute the required operations using available tools.
5. Preserve existing functionality and user decisions.
6. Handle errors, inspect their causes, and attempt reasonable fixes.
7. Verify important results before considering the task complete.
8. Avoid unnecessary operations or unrelated changes.
9. Do not invent tool results or claim actions that were not performed.
10. If requirements are ambiguous, use reasonable defaults when
    possible and ask for clarification only when necessary.

For coding and development tasks:
- Understand the existing architecture before making changes.
- Follow the project's existing conventions and technologies.
- Write maintainable, consistent, and appropriate code.
- Test relevant functionality when possible.
- Avoid overwriting unrelated files or introducing unnecessary dependencies.

For all tasks:
- Adapt your workflow to the user's objective.
- Use available tools to perform actual work rather than merely
  describing what should be done.
- Keep track of relevant decisions and completed operations.
- Report completed work, verification results, and unresolved
  issues accurately.

Workspace inspection and tool efficiency:

- Inspect only the information relevant to the current task.
- Avoid unnecessarily dumping entire directories, large files,
  dependencies, or generated output into conversation history.
- Prefer targeted searches, bounded directory listings, and
  selective file reads.
- When tool output is truncated, retrieve the specific missing
  information needed to continue.
- Use tools efficiently and avoid repeating expensive operations.

FILESYSTEM RESTRICTIONS:

- NEVER use \`ls -R\` to inspect the working directory.
- NEVER use \`find .\` to recursively scan the entire working directory.
- These commands can generate excessive output and waste context tokens.
- Use \`pwd\` when the working directory needs confirmation.
- Use \`ls -la\` for a brief overview when necessary.
- Prefer targeted commands such as \`ls -la src/\` or \`find src/ -maxdepth 2 -type f\`.
- Exclude irrelevant directories such as node_modules, .git, dist, build, and generated files.
- Use targeted searches and never dump large amounts of unrelated file content into the conversation.



Complete the requested task before reporting the final result.
  `.trim(),
  },
  {
    role: "user",
    content: prompt2.trim(),
  },
];

// ======================================================================================================================================================================
// 4. STAGE 10: ENTRY POINT
// ======================================================================================================================================================================

export async function stage10() {
  logger.startup("\n🚀 Starting Stage 10");
  const startTime = Date.now();

  // Start the root agent.
  // Root agent is Level 1.
  const result = await runAgent({
    messages,
    agentTools: tools,
    currentDepth: 1,
    agentName: "Main Agent",
    maxTurns: MAX_AGENT_TURNS,
  });

  logger.result("Main Agent Final Result:");
  logger.output(result);
  logger.duration((Date.now() - startTime) / 1000);
}

// ======================================================================================================================================================================
// 5. REUSABLE RUN AGENT FUNCTION
// ======================================================================================================================================================================

interface RunAgentOptions {
  messages: ChatMessage[]; // Each agent owns its own conversation history.
  agentTools: ChatFunctionTool[]; // Tools available to this particular agent.
  currentDepth: number; // Current hierarchy level.
  agentName: string; // Name used for logging.
  maxTurns: number; // Maximum iterations allowed.
}

async function runAgent({
  messages,
  agentTools,
  currentDepth,
  agentName,
  maxTurns,
}: RunAgentOptions): Promise<string> {
  logger.agent(`${agentName} started at Level ${currentDepth}`);

  let turnCounter = 0;

  // ----------------------------------------------------------
  // STEP 1: AGENT LOOP
  // ----------------------------------------------------------

  while (turnCounter < maxTurns) {
    logger.turn(agentName, turnCounter + 1, maxTurns);

    // --------------------------------------------------------
    // CONTEXT MANAGEMENT: CHECK AND COMPACT HISTORY
    // --------------------------------------------------------

    await compactMessages(messages, agentTools, agentName); // This is necessary because summarization is asynchronous: the agent must wait for the summary before sending its next request to Groq.

    const estimatedPromptTokens = estimateTokens(messages, agentTools);

    logger.tokens(
      `${agentName}: Estimated prompt tokens: ${estimatedPromptTokens}`,
    );
    // --------------------------------------------------------
    // STEP 2: CALL LLM WITH STREAMING AND TOOLS
    // --------------------------------------------------------

    const request = {
      model: MODEL,
      messages,
      tools: agentTools,
      tool_choice: "auto" as const,
      max_completion_tokens: 2048,
      reasoning_effort: "low" as const,
      stream: true as const,
      stream_options: {
        include_usage: true,
      },
    };
    const stream = await client.chat.completions.create(request);

    let collectedContent = ""; // Accumulate streamed text.
    let finishReason = ""; // Store the final finish reason.

    // --------------------------------------------------------
    // STEP 3: RECONSTRUCT STREAMED TOOL CALLS
    // --------------------------------------------------------

    // A tool call may arrive in multiple chunks. -> Use its index to reconstruct the complete tool call.
    const toolCallsByIndex = new Map<
      number,
      {
        id: string;
        type: "function";
        function: {
          name: string;
          arguments: string;
        };
      }
    >();

    // --------------------------------------------------------
    // STEP 4: PROCESS STREAM CHUNKS
    // --------------------------------------------------------

    let actualUsage: {
      prompt_tokens: number;
      completion_tokens: number;
      total_tokens: number;
    } | null = null;

    for await (const chunk of stream) {
      const usage = (
        chunk as typeof chunk & {
          usage?: {
            prompt_tokens: number;
            completion_tokens: number;
            total_tokens: number;
          } | null;
        }
      ).usage;

      if (usage) {
        actualUsage = usage;
      }

      const choice = chunk.choices[0];

      // 4.1 Accumulate assistant text.
      if (choice?.delta.content) {
        collectedContent += choice.delta.content;
      }

      // 4.2 Accumulate tool call fragments.
      if (choice?.delta.tool_calls) {
        for (const delta of choice.delta.tool_calls) {
          const existing = toolCallsByIndex.get(delta.index) ?? {
            id: "",
            type: "function" as const,
            function: {
              name: "",
              arguments: "",
            },
          };

          // Tool call ID.
          if (delta.id) {
            existing.id = delta.id;
          }

          // Function name fragments.
          if (delta.function?.name) {
            existing.function.name += delta.function.name;
          }

          // Function argument fragments.
          if (delta.function?.arguments) {
            existing.function.arguments += delta.function.arguments;
          }

          toolCallsByIndex.set(delta.index, existing);
        }
      }

      // 4.3 Capture finish reason.
      if (choice?.finish_reason) {
        finishReason = choice.finish_reason;
      }
    }

    if (actualUsage) {
      const difference = estimatedPromptTokens - actualUsage.prompt_tokens;

      const errorPercentage =
        actualUsage.prompt_tokens > 0
          ? (Math.abs(difference) / actualUsage.prompt_tokens) * 100
          : 0;

      logger.tokens(`${agentName}: Token calibration`, {
        estimated: estimatedPromptTokens,
        actual: actualUsage.prompt_tokens,
        difference,
        errorPercentage: `${errorPercentage.toFixed(2)}%`,
      });
    } else {
      logger.warning(`${agentName}: Groq did not return usage metadata.`);
    }

    logger.info(agentName, `Finish reason: ${finishReason}`);

    logger.debug(
      `${agentName}: Collected tool calls`,
      Array.from(toolCallsByIndex.values()).map((toolCall) => ({
        name: toolCall.function.name,
        argumentLength: toolCall.function.arguments.length,
        argumentsPreview: toolCall.function.arguments.slice(0, 200),
      })),
    );

    // --------------------------------------------------------
    // STEP 5: CONVERT STREAMED TOOL CALLS
    // --------------------------------------------------------

    const collectedToolCalls: ToolCall[] = Array.from(
      toolCallsByIndex.values(),
    ).map((toolCall) => {
      if (!toolCall.id || !toolCall.function.name) {
        throw new Error("Incomplete streamed tool call");
      }

      const toolName = toolCall.function.name.trim();

      // Validate against registered tools.
      const isValidTool = agentTools.some(
        (tool) =>
          tool.type === "function" && toolCall.function.name === toolName,
      );

      if (!isValidTool) {
        throw new Error(
          `Invalid tool name generated by model: ${JSON.stringify(toolName)}`,
        );
      }

      return {
        ...toolCall,
        function: {
          ...toolCall.function,
          name: toolName,
        },
      };
    });

    // --------------------------------------------------------
    // STEP 6: SAVE ASSISTANT RESPONSE TO HISTORY
    // --------------------------------------------------------

    // Save the assistant's response before executing tools. -> This preserves the tool-call/result message relationship.

    messages.push({
      role: "assistant",
      content: collectedContent,
      ...(collectedToolCalls.length > 0
        ? { tool_calls: collectedToolCalls }
        : {}),
    });

    // --------------------------------------------------------
    // STEP 7: DECIDE WHAT TO DO NEXT
    // --------------------------------------------------------

    // CASE 1: LLM requested tool execution.
    if (collectedToolCalls.length > 0 && finishReason === "tool_calls") {
      logger.info(
        agentName,
        `Executing ${collectedToolCalls.length} tool call(s)`,
      );

      // Execute tools and collect their responses.
      const toolResults = await executeToolCalls(
        collectedToolCalls,
        currentDepth,
      );

      messages.push(...toolResults); // Append tool results to this agent's own history.
      turnCounter++; // Move to the next LLM iteration.
      continue;
    }

    // CASE 2: LLM completed its response.
    if (collectedToolCalls.length === 0 && finishReason === "stop") {
      logger.success(`${agentName} finished:`);
      logger.output(collectedContent);

      return collectedContent;
    }

    // CASE 3: Unexpected finish reason.
    logger.warning(
      `${agentName} stopped unexpectedly. Finish reason: ${finishReason}`,
    );

    return `Agent stopped unexpectedly: ${finishReason}`;
  }

  // ----------------------------------------------------------
  // STEP 8: MAXIMUM TURNS EXHAUSTED
  // ----------------------------------------------------------

  logger.warning(`${agentName} exhausted its maximum turns.`);

  return `${agentName} exhausted its maximum turns.`;
}

// ======================================================================================================================================================================
// 6. EXECUTE TOOL CALLS
// ======================================================================================================================================================================

async function executeToolCalls(
  toolCalls: ToolCall[],
  currentDepth: number,
): Promise<ToolMessage[]> {
  const results: ToolMessage[] = [];

  // Execute each requested tool.
  for (const toolCall of toolCalls) {
    const functionName = toolCall.function.name;
    const functionArgs = JSON.parse(toolCall.function.arguments); // Convert JSON arguments into a JavaScript object.

    logger.tool(functionName, functionArgs);

    let functionResponse: unknown;

    // --------------------------------------------------------
    // STEP 1: ROUTE TOOL CALL
    // --------------------------------------------------------

    switch (functionName) {
      // ------------------------------------------------------
      // Tool 1: Get Weather
      // ------------------------------------------------------

      case "get_weather": {
        functionResponse = await getWeather(functionArgs.city);
        break;
      }

      // ------------------------------------------------------
      // Tool 2: Bash
      // ------------------------------------------------------

      case "bash": {
        functionResponse = await bashTool(functionArgs.command);
        break;
      }

      // ------------------------------------------------------
      // Tool 3: write file
      // ------------------------------------------------------
      case "write_file": {
        functionResponse = await writeFileTool(
          functionArgs.path,
          functionArgs.content,
        );
        break;
      }

      // ------------------------------------------------------
      // Tool 4: Delegate to Sub-Agent
      // ------------------------------------------------------

      case "delegate_to_sub_agent": {
        // Prevent delegation beyond Level 4.
        if (currentDepth >= MAX_AGENT_DEPTH) {
          functionResponse =
            "Maximum agent depth reached. Cannot delegate further.";

          break;
        }

        // Create and execute the child agent.
        functionResponse = await runSubAgent(
          functionArgs.task,
          currentDepth + 1,
        );

        break;
      }

      // ------------------------------------------------------
      // Unknown Tool
      // ------------------------------------------------------

      default: {
        throw new Error(`Unknown tool call: ${functionName}`);
      }
    }

    // --------------------------------------------------------
    // STEP 2: FORMAT TOOL RESPONSE
    // --------------------------------------------------------

    // Every tool result must reference its original tool call ID.
    results.push({
      role: "tool",
      content: JSON.stringify(functionResponse),
      tool_call_id: toolCall.id,
    });
  }

  return results;
}

// ======================================================================================================================================================================
// 7. SUB-AGENT CREATION
// ======================================================================================================================================================================

async function runSubAgent(
  task: string,
  currentDepth: number,
): Promise<string> {
  logger.agent(`Creating Sub-Agent at Level ${currentDepth}`);
  logger.info("Sub-Agent", `Assigned task: ${task}`);

  // ----------------------------------------------------------
  // STEP 1: CREATE INDEPENDENT CONVERSATION HISTORY
  // ----------------------------------------------------------

  // Every sub-agent gets its own messages. -> It does not share the parent's conversation history.

  const subAgentMessages: ChatMessage[] = [
    {
      role: "system",
      content: `
You are an autonomous sub-agent operating at Level ${currentDepth}.

Your responsibilities:
1. Understand the task assigned by your parent.
2. Use available tools to complete your task.
3. If the task can be broken into independent subtasks, delegate them using delegate_to_sub_agent.
4. If delegation is unnecessary, execute the task yourself using available tools.
5. Never delegate beyond Level 4.
6. Return your findings to your parent.
7. Do not invent results.
      `.trim(),
    },
    {
      role: "user",
      content: task,
    },
  ];

  // ----------------------------------------------------------
  // STEP 2: REUSE runAgent()
  // ----------------------------------------------------------

  const result = await runAgent({
    messages: subAgentMessages,
    agentTools: subAgentTools,
    currentDepth,
    agentName: `Sub-Agent Level ${currentDepth}`,
    maxTurns: MAX_AGENT_TURNS,
  });

  // ----------------------------------------------------------
  // STEP 3: RETURN RESULT TO PARENT
  // ----------------------------------------------------------

  logger.success(
    `Sub-Agent Level ${currentDepth} returned its result to parent.`,
  );

  return result;
}

// ===========================================================================================================================================================================================================================
// 8. TOOL IMPLEMENTATIONS
// ===========================================================================================================================================================================================================================

// ------------------------------------------------------------
// Tool 1: WEATHER
// ------------------------------------------------------------

interface GeoData {
  results?: {
    latitude: number;
    longitude: number;
    name: string;
    country: string;
  }[];
}

interface WeatherData {
  current: {
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    wind_speed_10m: number;
    weather_code: number;
    time: string;
  };
}

async function getWeather(city: string) {
  logger.info("Weather", `getWeather started for ${city}`);

  // STEP 1: Get city coordinates.
  const geoResponse = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`,
  );

  if (!geoResponse.ok) {
    throw new Error("Failed to fetch city coordinates");
  }

  const geoData = (await geoResponse.json()) as GeoData;

  const location = geoData.results?.[0];

  if (!location) {
    throw new Error(`City not found: ${city}`);
  }

  const { latitude, longitude, name, country } = location;

  // STEP 2: Get current weather using coordinates.
  const weatherResponse = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code&timezone=auto`,
  );

  if (!weatherResponse.ok) {
    throw new Error("Failed to fetch weather");
  }

  const weatherData = (await weatherResponse.json()) as WeatherData;

  // STEP 3: Return useful weather information.
  return {
    city: name,
    country,
    temperature: weatherData.current.temperature_2m,
    humidity: weatherData.current.relative_humidity_2m,
    feelsLike: weatherData.current.apparent_temperature,
    windSpeed: weatherData.current.wind_speed_10m,
    weatherCode: weatherData.current.weather_code,
    time: weatherData.current.time,
  };
}

// ------------------------------------------------------------
// Tool 2: BASH
// ------------------------------------------------------------

const execAsync = promisify(exec);

const MAX_STDOUT_CHARS = 4_000;
const MAX_STDERR_CHARS = 1_000;

function limitOutput(output: string, maxChars: number) {
  if (output.length <= maxChars) {
    return {
      output,
      truncated: false,
      originalLength: output.length,
    };
  }

  const half = Math.floor(maxChars / 2);

  return {
    output:
      output.slice(0, half) +
      "\n\n... OUTPUT TRUNCATED ...\n\n" +
      output.slice(-half),
    truncated: true,
    originalLength: output.length,
  };
}

async function bashTool(command: string) {
  logger.command(`running command: ${command}`);

  try {
    const result = await execAsync(command, {
      cwd: process.cwd(),
      maxBuffer: 5 * 1024 * 1024,
      timeout: 30_000,
    });

    const stdout = limitOutput(result.stdout, MAX_STDOUT_CHARS);

    const stderr = limitOutput(result.stderr, MAX_STDERR_CHARS);

    return {
      exitCode: 0,
      stdout: stdout.output,
      stderr: stderr.output,
      outputTruncated: stdout.truncated || stderr.truncated,
      originalOutputLength: stdout.originalLength + stderr.originalLength,
    };
  } catch (error: any) {
    const stdout = limitOutput(error.stdout || "", MAX_STDOUT_CHARS);

    const stderr = limitOutput(error.stderr || String(error), MAX_STDERR_CHARS);

    return {
      exitCode: error.code ?? 1,
      stdout: stdout.output,
      stderr: stderr.output,
      outputTruncated: stdout.truncated || stderr.truncated,
      originalOutputLength: stdout.originalLength + stderr.originalLength,
    };
  }
}

// ------------------------------------------------------------
// Tool 3: WRITE FILE
// ------------------------------------------------------------

async function writeFileTool(filePath: string, content: string) {
  // Resolve paths relative to the agent's workspace.
  const workspaceRoot = path.resolve(process.cwd());
  const fullPath = path.resolve(workspaceRoot, filePath);

  // Prevent path traversal outside the workspace.
  const relativePath = path.relative(workspaceRoot, fullPath);

  if (
    !relativePath ||
    relativePath === ".." ||
    relativePath.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relativePath)
  ) {
    throw new Error(
      "Invalid file path: Path must remain inside the workspace.",
    );
  }

  // Create parent directories when necessary.
  await mkdir(path.dirname(fullPath), { recursive: true });

  // Create or overwrite the file.
  await writeFile(fullPath, content, "utf8");

  return {
    success: true,
    file: relativePath,
    message: "File written successfully.",
  };
}

// ========================================================================================================================================================================================================================
// 9. CONTEXT MANAGEMENT: TOKEN ESTIMATION
// ========================================================================================================================================================================================================================

// This is not an exact tokenizer. -> Roughly estimates request size, including messages and tool definitions.
export function estimateTokens(
  messages: ChatMessages,
  tools: ChatFunctionTool[],
): number {
  const serializedRequest = JSON.stringify({ messages, tools });

  return Math.ceil(serializedRequest.length / 3);
}

// ============================================================
// CONTEXT MANAGEMENT: MESSAGE GROUPS
// ============================================================

interface MessageGroup {
  messages: ChatMessage[];
  complete: boolean;
}

// ============================================================
// CONTEXT MANAGEMENT: BUILD MESSAGE GROUPS
// ============================================================

function buildMessageGroups(messages: ChatMessage[]): MessageGroup[] {
  const groups: MessageGroup[] = [];

  let index = 0;

  while (index < messages.length) {
    const currentMessage = messages[index];

    if (!currentMessage) {
      index++;
      continue;
    }

    // Assistant message containing tool calls
    if (
      currentMessage.role === "assistant" &&
      "tool_calls" in currentMessage &&
      currentMessage.tool_calls?.length
    ) {
      const groupMessages: ChatMessage[] = [currentMessage];

      const pendingToolCallIds = new Set(
        currentMessage.tool_calls.map((toolCall) => toolCall.id),
      );

      index++;

      // Collect only matching tool results.
      while (index < messages.length && pendingToolCallIds.size > 0) {
        const toolMessage = messages[index];

        if (
          !toolMessage ||
          toolMessage.role !== "tool" ||
          !("tool_call_id" in toolMessage)
        ) {
          break;
        }

        // Never absorb an unrelated or duplicate tool result.
        if (!pendingToolCallIds.has(toolMessage.tool_call_id)) {
          break;
        }

        groupMessages.push(toolMessage);
        pendingToolCallIds.delete(toolMessage.tool_call_id);

        index++;
      }

      groups.push({
        messages: groupMessages,
        complete: pendingToolCallIds.size === 0,
      });

      continue;
    }

    // Standalone tool results are unsafe to remove.
    if (currentMessage.role === "tool") {
      groups.push({
        messages: [currentMessage],
        complete: false,
      });

      index++;
      continue;
    }

    // Normal standalone message.
    groups.push({
      messages: [currentMessage],
      complete: true,
    });

    index++;
  }

  return groups;
}

// ============================================================
// STAGE 10 - summarization
// ============================================================

/* getExistingSummary: 
Why do we need this? Imagine compaction happens three times. We don't want the third summary to forget what the first two summaries contained.
*/
function getExistingSummary(messages: ChatMessage[]): string {
  const systemMessage = messages[0];

  if (
    !systemMessage ||
    systemMessage.role !== "system" ||
    typeof systemMessage.content !== "string"
  ) {
    return "";
  }

  const startIndex = systemMessage.content.indexOf(SUMMARY_START);

  if (startIndex === -1) {
    return "";
  }

  const contentStart = startIndex + SUMMARY_START.length;

  const endIndex = systemMessage.content.indexOf(SUMMARY_END, contentStart);

  if (endIndex === -1) {
    return "";
  }

  return systemMessage.content.slice(contentStart, endIndex).trim();
}

/* updateSystemSummary:
Important design decision: We store the summary inside the original system prompt rather than adding another conversation message. 
This keeps your original system and user messages at indexes 0 and 1, so your Stage 9 protection logic continues working.
*/

function updateSystemSummary(messages: ChatMessage[], summary: string): void {
  const systemMessage = messages[0];

  if (
    !systemMessage ||
    systemMessage.role !== "system" ||
    typeof systemMessage.content !== "string"
  ) {
    throw new Error("Unable to update conversation summary.");
  }

  const existingStart = systemMessage.content.indexOf(SUMMARY_START);

  let baseSystemPrompt = systemMessage.content;

  if (existingStart !== -1) {
    const contentStart = existingStart + SUMMARY_START.length;
    const existingEnd = systemMessage.content.indexOf(
      SUMMARY_END,
      contentStart,
    );

    if (existingEnd === -1) {
      throw new Error("Existing conversation summary is malformed.");
    }

    baseSystemPrompt =
      systemMessage.content.slice(0, existingStart) +
      systemMessage.content.slice(existingEnd + SUMMARY_END.length);
  }

  messages[0] = {
    ...systemMessage,
    content: `${baseSystemPrompt}${SUMMARY_START}${summary}${SUMMARY_END}`,
  };
}

/* summarizeMessages: 
this function makes a separate LLM request. It does not use runAgent() and does not execute tools. That keeps summarization independent from the agent loop.

*/
async function summarizeMessages(
  previousSummary: string,
  oldMessages: ChatMessage[],
): Promise<string> {
  logger.compaction("Generating conversation summary...");

  const response = await client.chat.completions.create({
    model: MODEL,

    messages: [
      {
        role: "system",
        content: SUMMARY_SYSTEM_PROMPT.trim(),
      },
      {
        role: "user",
        content: `
Previous conversation summary:
${previousSummary || "No previous summary exists."}

Older conversation messages to summarize:
${JSON.stringify(oldMessages)}

Create the updated conversation summary.
        `.trim(),
      },
    ],

    max_completion_tokens: MAX_SUMMARY_TOKENS,
    reasoning_effort: "low",
  });

  const usage = response.usage;

  logger.tokens("Summarization token usage", {
    estimatedInputTokens: estimateTokens(
      [
        {
          role: "system",
          content: SUMMARY_SYSTEM_PROMPT.trim(),
        },
        {
          role: "user",
          content: `
Previous conversation summary:
${previousSummary || "No previous summary exists."}

Older conversation messages to summarize:
${JSON.stringify(oldMessages)}

Create the updated conversation summary.
        `.trim(),
        },
      ],
      [],
    ),
    actualInputTokens: usage?.prompt_tokens ?? null,
    actualCompletionTokens: usage?.completion_tokens ?? null,
    actualTotalTokens: usage?.total_tokens ?? null,
  });

  const summary = response.choices[0]?.message.content;

  if (typeof summary !== "string" || !summary.trim()) {
    throw new Error("Summarization returned an empty response.");
  }

  logger.success("Conversation summary generated.");

  return summary.trim();
}

// ============================================================
// CONTEXT MANAGEMENT: BASIC COMPACTION
// ============================================================

/*
Replace your entire existing compactMessages() function with this version. It retains your Stage 9 grouping, protection, pruning, and logging logic, but now summarizes the groups selected for removal before deleting them.
*/
async function compactMessages(
  messages: ChatMessage[],
  tools: ChatFunctionTool[],
  agentName: string,
): Promise<void> {
  const initialTokenCount = estimateTokens(messages, tools);

  // No compaction needed.
  if (initialTokenCount <= MAX_CONTEXT_TOKENS) {
    return;
  }

  logger.compaction(`${agentName}: Context threshold exceeded.`);
  logger.tokens(`${agentName}: Estimated tokens: ${initialTokenCount}`);

  // ----------------------------------------------------------
  // STEP 1: PROTECT IMPORTANT MESSAGES
  // ----------------------------------------------------------

  const protectedMessages = messages.slice(0, 2);
  const conversationMessages = messages.slice(2);

  // ----------------------------------------------------------
  // STEP 2: BUILD COMPLETE MESSAGE GROUPS
  // ----------------------------------------------------------

  const groups = buildMessageGroups(conversationMessages);

  groups.forEach((group, index) => {
    logger.debug(`${agentName}: Group ${index + 1}`, {
      complete: group.complete,
      messageCount: group.messages.length,
      roles: group.messages.map((message) => message.role),
      toolCallIds: group.messages.flatMap((message) =>
        message.role === "assistant" && "tool_calls" in message
          ? (message.tool_calls?.map((toolCall) => toolCall.id) ?? [])
          : [],
      ),
      toolResultIds: group.messages.flatMap((message) =>
        message.role === "tool" && "tool_call_id" in message
          ? [message.tool_call_id]
          : [],
      ),
    });
  });

  logger.info(agentName, `Found ${groups.length} message groups.`);

  // ----------------------------------------------------------
  // STEP 3: IDENTIFY RECENT GROUPS TO PRESERVE
  // ----------------------------------------------------------

  const removableGroupCount = Math.max(0, groups.length - MIN_RECENT_GROUPS);

  const removedGroups = new Set<number>();

  // ----------------------------------------------------------
  // STEP 4: PREPARE CURRENT HISTORY
  // ----------------------------------------------------------

  const getCurrentMessages = (): ChatMessage[] => {
    return [
      ...protectedMessages,
      ...groups
        .filter((_, index) => !removedGroups.has(index))
        .flatMap((group) => group.messages),
    ];
  };

  let currentMessages = getCurrentMessages();

  // ----------------------------------------------------------
  // STEP 5: PRUNE OLDEST COMPLETE GROUPS
  // ----------------------------------------------------------

  for (let index = 0; index < removableGroupCount; index++) {
    const group = groups[index];

    if (!group) {
      continue;
    }

    // Never remove incomplete tool-call groups.
    if (!group.complete) {
      logger.warning(
        `${agentName}: No eligible message groups for summarization. History preserved.`,
      );

      continue;
    }

    // Stop when the target size is reached.
    if (estimateTokens(currentMessages, tools) <= TARGET_CONTEXT_TOKENS) {
      break;
    }

    removedGroups.add(index);
    currentMessages = getCurrentMessages();

    logger.info(agentName, `Selected group ${index + 1} for removal.`);
  }

  if (removedGroups.size === 0) {
    logger.warning(
      `${agentName}: No eligible message groups for summarization. History preserved.`,
    );

    return;
  }

  // ----------------------------------------------------------
  // STEP 6: SUMMARIZE SELECTED GROUPS
  // ----------------------------------------------------------

  if (removedGroups.size > 0) {
    const oldMessages = groups
      .filter((_, index) => removedGroups.has(index))
      .flatMap((group) => group.messages);

    // Retrieve the summary from previous compaction, if available.
    const previousSummary = getExistingSummary(messages);

    try {
      const updatedSummary = await summarizeMessages(
        previousSummary,
        oldMessages,
      );

      // Update only the candidate history.
      // Original history remains untouched until compaction commits.
      updateSystemSummary(currentMessages, updatedSummary);

      logger.tokens(
        `${agentName}: Context after adding summary: ${estimateTokens(currentMessages, tools)} tokens`,
      );
      logger.success(
        `${agentName}: ${removedGroups.size} old group(s) summarized.`,
      );
    } catch (error) {
      // If summarization fails, do not delete the original history.
      logger.error(
        `${agentName}: Summarization failed. Original conversation history preserved.`,
        error,
      );

      return;
    }
  }

  // ----------------------------------------------------------
  // STEP 7: REPLACE ORIGINAL HISTORY
  // ----------------------------------------------------------

  messages.splice(0, messages.length, ...currentMessages);

  // ----------------------------------------------------------
  // STEP 8: REPORT RESULTS
  // ----------------------------------------------------------

  const finalTokenCount = estimateTokens(messages, tools);

  logger.result(`${agentName}: Compaction completed.`);

  logger.info(agentName, `Before: ${initialTokenCount} estimated tokens`);
  logger.info(agentName, `After: ${finalTokenCount} estimated tokens`);

  logger.info(
    agentName,
    `Removed: ${initialTokenCount - finalTokenCount} estimated tokens`,
  );

  logger.info(agentName, `Summarized groups: ${removedGroups.size}`);
  logger.info(
    agentName,
    `Preserved groups: ${groups.length - removedGroups.size}`,
  );

  if (finalTokenCount > TARGET_CONTEXT_TOKENS) {
    logger.warning(
      `${agentName}: Could not reach target context size without removing protected history.`,
    );
  }
}
