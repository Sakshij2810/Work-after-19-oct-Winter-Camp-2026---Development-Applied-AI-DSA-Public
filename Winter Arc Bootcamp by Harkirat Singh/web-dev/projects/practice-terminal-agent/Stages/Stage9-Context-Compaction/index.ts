import Groq from "groq-sdk";
import { promisify } from "node:util";
import { exec } from "node:child_process";

// ============================================================
// 1. TYPES AND CONFIGURATION
// ============================================================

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

// ---------------------------------------------------------------------------- S9: Step 1 — Add context configuration ----------------------------------------------------------------------------
const MAX_CONTEXT_TOKENS = 4_000; // Trigger compaction when estimated history exceeds this value.
const TARGET_CONTEXT_TOKENS = 2_500; // Try to reduce history to this size after compaction.
const MIN_RECENT_GROUPS = 4; // Always preserve the latest four interaction groups.

// Groq client
const client = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

// ============================================================
// 2. TOOL DEFINITIONS
// ============================================================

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
        "This is a bash tool, you can use it for file operations such as read, write, search in file.",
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

// ============================================================
// 3. MAIN AGENT MESSAGES
// ============================================================

const messages: ChatMessage[] = [
  {
    role: "system",
    content: `
You are an autonomous AI agent.

Complete the user's task yourself using the available tools.
Do not delegate to sub-agents.
Follow the user's instructions sequentially.
    `.trim(),
  },
  {
    role: "user",
    content: `
We are testing context management and compaction.

Complete these three tasks sequentially.

For each task:
1. Explain the topic.
2. Include at least 5 factual observations.
3. Write the explanation to compaction-test/task-N.txt using bash.
4. Read the file back using bash.
5. Confirm completion.

Tasks:
1. Monolithic architecture vs microservices.
2. Node.js event loop and asynchronous I/O.
3. AI agent tool-calling lifecycle.

After all tasks, inspect the files and summarize the three topics.
    `.trim(),
  },
];

// ============================================================
// 4. STAGE 9: ENTRY POINT
// ============================================================

export async function stage9() {
  console.log("\n🚀 Starting Stage 9");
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

  console.log("\n🏁 Main Agent Final Result:");
  console.log(result);
  console.log(`⏱️ Time taken: ${(Date.now() - startTime) / 1000} seconds.`);
}

// ============================================================
// 5. REUSABLE RUN AGENT FUNCTION
// ============================================================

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
  console.log(`\n🤖 ${agentName} started at Level ${currentDepth}`);

  let turnCounter = 0;

  // ----------------------------------------------------------
  // STEP 1: AGENT LOOP
  // ----------------------------------------------------------

  while (turnCounter < maxTurns) {
    console.log(`\n${agentName} - Turn ${turnCounter + 1} of ${maxTurns}`);

    // --------------------------------------------------------
    // CONTEXT MANAGEMENT: CHECK AND COMPACT HISTORY
    // --------------------------------------------------------
    const estimatedTokens = estimateTokens(messages, agentTools);

    console.log(
      `${agentName}: Current estimated context: ${estimatedTokens} tokens`,
    );

    compactMessages(messages, agentTools, agentName);

    // --------------------------------------------------------
    // STEP 2: CALL LLM WITH STREAMING AND TOOLS
    // --------------------------------------------------------

    const stream = await client.chat.completions.create({
      model: MODEL,
      messages,
      tools: agentTools,
      tool_choice: "auto",
      max_completion_tokens: 2_000,
      stream: true,
    });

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

    for await (const chunk of stream) {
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

    // --------------------------------------------------------
    // STEP 5: CONVERT STREAMED TOOL CALLS
    // --------------------------------------------------------

    const collectedToolCalls: ToolCall[] = Array.from(
      toolCallsByIndex.values(),
    ).map((toolCall) => {
      if (!toolCall.id || !toolCall.function.name) {
        throw new Error("Incomplete streamed tool call");
      }

      return toolCall;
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
      console.log(
        `${agentName}: Executing ${collectedToolCalls.length} tool call(s)`,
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
      console.log(`\n🤖 ${agentName} finished:`);
      console.log(collectedContent);

      return collectedContent;
    }

    // CASE 3: Unexpected finish reason.
    console.log(
      `${agentName} stopped unexpectedly. Finish reason: ${finishReason}`,
    );

    return `Agent stopped unexpectedly: ${finishReason}`;
  }

  // ----------------------------------------------------------
  // STEP 8: MAXIMUM TURNS EXHAUSTED
  // ----------------------------------------------------------

  console.log(`${agentName} exhausted its maximum turns.`);

  return `${agentName} exhausted its maximum turns.`;
}

// ============================================================
// 6. EXECUTE TOOL CALLS
// ============================================================

async function executeToolCalls(
  toolCalls: ToolCall[],
  currentDepth: number,
): Promise<ToolMessage[]> {
  const results: ToolMessage[] = [];

  // Execute each requested tool.
  for (const toolCall of toolCalls) {
    const functionName = toolCall.function.name;
    const functionArgs = JSON.parse(toolCall.function.arguments); // Convert JSON arguments into a JavaScript object.

    console.log(`Executing tool: ${functionName}`, functionArgs);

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
      // Tool 3: Delegate to Sub-Agent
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

// ============================================================
// 7. SUB-AGENT CREATION
// ============================================================

async function runSubAgent(
  task: string,
  currentDepth: number,
): Promise<string> {
  console.log(`\n📌 Creating Sub-Agent at Level ${currentDepth}`);
  console.log("Assigned task:", task);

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

  console.log(
    `\n📤 Sub-Agent Level ${currentDepth} returned its result to parent.`,
  );

  return result;
}

// ============================================================
// 8. TOOL IMPLEMENTATIONS
// ============================================================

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
  console.log(`🌤️ getWeather started for ${city}`);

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

async function bashTool(command: string) {
  console.log(`$ running command: ${command}`);

  try {
    const result = await execAsync(command, {
      cwd: process.cwd(),
      maxBuffer: 1024 * 1024,
      timeout: 30_000,
    });

    return {
      exitCode: 0,
      stdout: result.stdout,
      stderr: result.stderr,
    };
  } catch (error) {
    return {
      exitCode: 1,
      stdout: "",
      stderr: String(error),
    };
  }
}

// ============================================================
// 9. CONTEXT MANAGEMENT: TOKEN ESTIMATION
// ============================================================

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

    // Safety check: array index might not contain a message.
    if (!currentMessage) {
      index++;
      continue;
    }

    // --------------------------------------------------------
    // CASE 1: Assistant message containing tool calls
    // --------------------------------------------------------

    if (
      currentMessage.role === "assistant" &&
      "tool_calls" in currentMessage &&
      currentMessage.tool_calls?.length
    ) {
      const groupMessages: ChatMessage[] = [currentMessage];

      // Track every tool call that requires a response.
      const pendingToolCallIds = new Set(
        currentMessage.tool_calls.map((toolCall) => toolCall.id),
      );

      index++;

      // Collect corresponding tool results.
      while (index < messages.length && pendingToolCallIds.size > 0) {
        const toolMessage = messages[index];

        // Stop if the next message is missing or is not a tool result.
        if (
          !toolMessage ||
          toolMessage.role !== "tool" ||
          !("tool_call_id" in toolMessage)
        ) {
          break;
        }

        groupMessages.push(toolMessage);

        pendingToolCallIds.delete(toolMessage.tool_call_id);

        index++;
      }

      // Complete only when every tool call has a matching result.
      groups.push({
        messages: groupMessages,
        complete: pendingToolCallIds.size === 0,
      });

      continue;
    }

    // --------------------------------------------------------
    // CASE 2: Standalone tool result
    // --------------------------------------------------------

    if (currentMessage.role === "tool") {
      groups.push({
        messages: [currentMessage],
        complete: false,
      });

      index++;
      continue;
    }

    // --------------------------------------------------------
    // CASE 3: Normal standalone message
    // --------------------------------------------------------

    groups.push({
      messages: [currentMessage],
      complete: true,
    });

    index++;
  }

  return groups;
}

// ============================================================
// CONTEXT MANAGEMENT: BASIC COMPACTION
// ============================================================

function compactMessages(
  messages: ChatMessage[],
  tools: ChatFunctionTool[],
  agentName: string,
): void {
  const initialTokenCount = estimateTokens(messages, tools);

  // No compaction needed.
  if (initialTokenCount <= MAX_CONTEXT_TOKENS) {
    return;
  }

  console.log(`\n🧠 ${agentName}: Context threshold exceeded.`);

  console.log(`Estimated tokens: ${initialTokenCount}`);

  // ----------------------------------------------------------
  // STEP 1: PROTECT IMPORTANT MESSAGES
  // ----------------------------------------------------------

  // Our current architecture initializes every agent with:
  // messages[0] = system prompt
  // messages[1] = original user task
  //
  // Never remove these messages.

  const protectedMessages = messages.slice(0, 2);

  // Only the conversation history after the initial messages
  // is eligible for pruning.
  const conversationMessages = messages.slice(2);

  // ----------------------------------------------------------
  // STEP 2: BUILD COMPLETE MESSAGE GROUPS
  // ----------------------------------------------------------

  const groups = buildMessageGroups(conversationMessages);

  console.log(`${agentName}: Found ${groups.length} message groups.`);

  // ----------------------------------------------------------
  // STEP 3: IDENTIFY RECENT GROUPS TO PRESERVE
  // ----------------------------------------------------------

  // Keep the latest MIN_RECENT_GROUPS groups untouched.

  const removableGroupCount = Math.max(0, groups.length - MIN_RECENT_GROUPS);

  // Track which groups should be removed.
  const removedGroups = new Set<number>();

  // ----------------------------------------------------------
  // STEP 4: PRUNE OLDEST COMPLETE GROUPS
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

  for (let index = 0; index < removableGroupCount; index++) {
    const group = groups[index];

    // Safety check: group might be undefined.
    if (!group) {
      continue;
    }

    // Never remove incomplete tool-call groups.
    if (!group.complete) {
      console.log(`${agentName}: Preserving incomplete group ${index + 1}.`);

      continue;
    }

    // Stop once the target context size is reached.
    if (estimateTokens(currentMessages, tools) <= TARGET_CONTEXT_TOKENS) {
      break;
    }

    // Remove the entire group.
    removedGroups.add(index);

    currentMessages = getCurrentMessages();

    console.log(`${agentName}: Pruned message group ${index + 1}.`);
  }

  // ----------------------------------------------------------
  // STEP 5: REPLACE ORIGINAL HISTORY
  // ----------------------------------------------------------

  // Mutate the existing array instead of creating a new one.
  // This ensures runAgent() continues using the same history.

  messages.splice(0, messages.length, ...currentMessages);

  // ----------------------------------------------------------
  // STEP 6: REPORT COMPACTION RESULTS
  // ----------------------------------------------------------

  const finalTokenCount = estimateTokens(messages, tools);

  console.log(`\n📊 ${agentName}: Compaction completed.`);

  console.log(`Before: ${initialTokenCount} estimated tokens`);

  console.log(`After: ${finalTokenCount} estimated tokens`);

  console.log(
    `Removed: ${initialTokenCount - finalTokenCount} estimated tokens`,
  );

  console.log(`Preserved groups: ${groups.length - removedGroups.size}`);

  // We may not reach the target if too many messages are protected.
  if (finalTokenCount > TARGET_CONTEXT_TOKENS) {
    console.log(
      `${agentName}: Could not reach target context size without removing protected history.`,
    );
  }
}
