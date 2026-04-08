import { describe, expect, it } from "vitest";
import { CLOAK_SYSTEM_PROMPT, createCloakSystemPrompt } from "../index.js";

describe("system prompt", () => {
  describe("CLOAK_SYSTEM_PROMPT", () => {
    it("should be a non-empty string", () => {
      expect(typeof CLOAK_SYSTEM_PROMPT).toBe("string");
      expect(CLOAK_SYSTEM_PROMPT.length).toBeGreaterThan(0);
    });

    it("should mention placeholders", () => {
      expect(CLOAK_SYSTEM_PROMPT).toContain("placeholder");
    });

    it("should instruct verbatim usage", () => {
      expect(CLOAK_SYSTEM_PROMPT).toContain("verbatim");
    });

    it("should describe the {{TYPE_KEY_INDEX}} placeholder format", () => {
      expect(CLOAK_SYSTEM_PROMPT).toContain("{{TYPE_KEY_INDEX}}");
    });

    it("should include example placeholder tokens", () => {
      expect(CLOAK_SYSTEM_PROMPT).toContain("{{EMAIL_abc123_1}}");
      expect(CLOAK_SYSTEM_PROMPT).toContain("{{PHONE_xyz789_2}}");
    });

    it("should instruct the LLM not to comment on placeholders", () => {
      expect(CLOAK_SYSTEM_PROMPT).toContain("never comment on them");
    });
  });

  describe("createCloakSystemPrompt", () => {
    it("should return the base prompt when called with no arguments", () => {
      expect(createCloakSystemPrompt()).toBe(CLOAK_SYSTEM_PROMPT);
    });

    it("should return the base prompt when called with undefined", () => {
      expect(createCloakSystemPrompt(undefined)).toBe(CLOAK_SYSTEM_PROMPT);
    });

    it("should return the base prompt when called with empty options", () => {
      expect(createCloakSystemPrompt({})).toBe(CLOAK_SYSTEM_PROMPT);
    });

    it("should return the base prompt when customInstructions is undefined", () => {
      expect(createCloakSystemPrompt({ customInstructions: undefined })).toBe(
        CLOAK_SYSTEM_PROMPT
      );
    });

    it("should append custom instructions separated by a blank line", () => {
      const custom = "Always respond in French.";
      const result = createCloakSystemPrompt({ customInstructions: custom });

      expect(result).toBe(`${CLOAK_SYSTEM_PROMPT}\n\n${custom}`);
    });

    it("should start with the base prompt when custom instructions are provided", () => {
      const result = createCloakSystemPrompt({
        customInstructions: "Extra rule.",
      });

      expect(result.startsWith(CLOAK_SYSTEM_PROMPT)).toBe(true);
    });

    it("should include the custom instructions in the output", () => {
      const custom = "Never translate placeholder values.";
      const result = createCloakSystemPrompt({ customInstructions: custom });

      expect(result).toContain(custom);
    });
  });
});
