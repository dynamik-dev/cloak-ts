/**
 * Strip `<think>...</think>` tags from LLM responses.
 *
 * Some models (e.g., qwen3, DeepSeek, Qwen via OpenRouter) output their reasoning
 * process wrapped in think tags before providing the actual answer. This function
 * removes those blocks to return only the final response content.
 *
 * Handles:
 * - Multiple think blocks
 * - Multiline content inside think tags
 * - Leading/trailing whitespace after stripping
 */
const stripThinkingTags = (content: string): string => {
  const stripped = content.replace(/<think>[\s\S]*?<\/think>/g, "");
  return stripped.trim();
};

export { stripThinkingTags };
