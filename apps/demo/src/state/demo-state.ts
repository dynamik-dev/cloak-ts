import { z } from "zod";

/**
 * Schema for a chat message in the conversation history.
 * Messages are stored in cloaked form to preserve privacy when sent to LLM.
 */
const ConversationMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  /** The cloaked content (what's sent to/from the LLM) */
  content: z.string(),
});
type ConversationMessage = z.infer<typeof ConversationMessageSchema>;

/**
 * Zod schema defining the demo application state.
 * This schema serves as the single source of truth for state shape and validation.
 */
const DemoStateSchema = z.object({
  /** Current text in the input field */
  inputText: z.string(),
  /** The most recent cloaked message sent to the LLM */
  cloakedText: z.string(),
  /** The most recent response from the LLM (with placeholders) */
  llmResponse: z.string(),
  /** Full conversation history in cloaked form */
  conversationHistory: z.array(ConversationMessageSchema),
  isLoading: z.boolean(),
  error: z.string().nullable(),
});

type DemoState = z.infer<typeof DemoStateSchema>;

/**
 * Creates a fresh initial state for the demo application.
 * Using a factory function ensures each call returns a new object,
 * preventing accidental state sharing between components or tests.
 */
/**
 * Sample prompt pre-loaded to demonstrate PII cloaking.
 * Contains realistic email addresses that the default email detector will replace
 * with placeholders, showing the cloak/uncloak round-trip in action.
 */
const SAMPLE_PROMPT =
  "Write a brief incident summary: On April 3rd, alice.johnson@acme-corp.com reported that " +
  "an unauthorized login from 203.0.113.42 accessed the account linked to SSN 451-23-7890. " +
  "bob.martinez@globex.io confirmed the session originated from IP 198.51.100.7. " +
  "sarah.chen@initech.net verified the affected individual's SSN 278-55-4312 and revoked access at 4:12 PM. " +
  "Include a timeline of events and recommended next steps.";

const createInitialDemoState = (): DemoState => ({
  inputText: SAMPLE_PROMPT,
  cloakedText: "",
  llmResponse: "",
  conversationHistory: [],
  isLoading: false,
  error: null,
});

/**
 * Validates that a given value conforms to the DemoState schema.
 * Returns the validated state or throws a ZodError if validation fails.
 */
const validateDemoState = (value: unknown): DemoState => {
  return DemoStateSchema.parse(value);
};

/**
 * Safely validates a value against the DemoState schema.
 * Returns a discriminated union result instead of throwing.
 */
const safeParseDemoState = (value: unknown) => {
  return DemoStateSchema.safeParse(value);
};

export {
  ConversationMessageSchema,
  DemoStateSchema,
  createInitialDemoState,
  validateDemoState,
  safeParseDemoState,
};
export type { ConversationMessage, DemoState };
