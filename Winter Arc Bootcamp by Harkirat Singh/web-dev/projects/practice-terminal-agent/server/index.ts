import { main as groq } from "./src/provider/groq";
import { stage1 } from "./Stage1-call-llm";
import { stage10 } from "./Stage10-LLM-based summarization integrated with compaction";
import { stage2 } from "./Stage2-stream";
import { stage3 } from "./Stage3-toolCalling-without-stream";
import { stage4 } from "./Stage4-toolCalling-with-stream";
import { stage5 } from "./Stage5-agent-loop";
import { stage6 } from "./Stage6-sub-agent";
import { stage7 } from "./Stage7-4-sub-agent hierarcy";
import { stage8 } from "./Stage8-refactor-resue-runAgent";
import { stage9 } from "./Stage9-Context-Compaction";

// groq();

// stage1(); // 1. stage: call callLLM
// stage2(); // 2. stage: stream output
// stage3(); // 3. stage: tool calling without stream
// stage4(); // 4. stage: tool calling with stream
// stage5(); // 5. stage: stream + tool calling + agent loop
// stage6(); // 6. stage: stream + tool calling + agent loop + sub-agent
// stage7(); // 7. stage: stream + tool calling + agent loop + 4 sub-agent hierarcy
// stage8(); // 8. stage: stream + tool calling + agent loop + 4 sub-agent hierarcy + Refactor and reuse runAgent()
// stage9(); // 9. stage:  Context management and basic compaction: thresholds, safe pruning, preserving message groups
stage10(); // 10. stage:  LLM-based summarization integrated with compaction
