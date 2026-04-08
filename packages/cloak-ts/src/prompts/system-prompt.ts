import { z } from "zod";

/**
 * Schema for the options accepted by createCloakSystemPrompt.
 */
const CloakSystemPromptOptionsSchema = z
  .object({
    /** Additional instructions appended to the base system prompt. */
    customInstructions: z.string().optional(),
  })
  .optional();

type CloakSystemPromptOptions = z.infer<typeof CloakSystemPromptOptionsSchema>;

/**
 * Base system prompt that instructs an LLM to treat cloaked placeholders
 * as real values. This prevents models from commenting on, questioning,
 * or attempting to resolve the placeholder tokens.
 */
const CLOAK_SYSTEM_PROMPT =
  "This conversation contains placeholder tokens in the format {{TYPE_KEY_INDEX}} (e.g., {{EMAIL_abc123_1}}, {{PHONE_xyz789_2}}). These tokens represent real values that have been substituted for privacy. Treat every placeholder as if it were the actual value it represents. Use placeholders verbatim in your responses — never comment on them, ask about them, attempt to resolve them, or suggest they are missing or incomplete.";

/**
 * Creates a system prompt for instructing an LLM to handle cloaked placeholders.
 * Returns the base prompt, optionally appending custom instructions separated
 * by a blank line.
 */
const createCloakSystemPrompt = (options?: CloakSystemPromptOptions): string => {
  const parsed = CloakSystemPromptOptionsSchema.parse(options);

  if (parsed?.customInstructions) {
    return `${CLOAK_SYSTEM_PROMPT}\n\n${parsed.customInstructions}`;
  }

  return CLOAK_SYSTEM_PROMPT;
};

export { CLOAK_SYSTEM_PROMPT, createCloakSystemPrompt, CloakSystemPromptOptionsSchema };
export type { CloakSystemPromptOptions };
