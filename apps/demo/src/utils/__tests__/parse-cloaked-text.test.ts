import { describe, expect, it } from "vitest";
import { type TextSegment, parseCloakedText } from "../parse-cloaked-text";

describe("parseCloakedText", () => {
  describe("empty input handling", () => {
    it("should return empty result for empty string", () => {
      const result = parseCloakedText("");

      expect(result.segments).toHaveLength(0);
      expect(result.hasPlaceholders).toBe(false);
    });
  });

  describe("text without placeholders", () => {
    it("should return single text segment for plain text", () => {
      const result = parseCloakedText("Hello, world!");

      expect(result.segments).toHaveLength(1);
      expect(result.hasPlaceholders).toBe(false);
      expect(result.segments[0]).toEqual({
        type: "text",
        content: "Hello, world!",
      });
    });

    it("should handle text with special characters", () => {
      const text = "Test with special chars: @#$%^&*()[]{}";
      const result = parseCloakedText(text);

      expect(result.segments).toHaveLength(1);
      expect(result.hasPlaceholders).toBe(false);
      expect(result.segments[0]).toEqual({
        type: "text",
        content: text,
      });
    });

    it("should handle multiline text", () => {
      const text = "Line 1\nLine 2\nLine 3";
      const result = parseCloakedText(text);

      expect(result.segments).toHaveLength(1);
      expect(result.hasPlaceholders).toBe(false);
      expect(result.segments[0]).toEqual({
        type: "text",
        content: text,
      });
    });

    it("should not match invalid placeholder formats", () => {
      // Missing double braces
      const result1 = parseCloakedText("{EMAIL_abc123_1}");
      expect(result1.hasPlaceholders).toBe(false);

      // Wrong bracket type
      const result2 = parseCloakedText("[[EMAIL_abc123_1]]");
      expect(result2.hasPlaceholders).toBe(false);

      // Key too short
      const result3 = parseCloakedText("{{EMAIL_abc12_1}}");
      expect(result3.hasPlaceholders).toBe(false);

      // Key too long
      const result4 = parseCloakedText("{{EMAIL_abc1234_1}}");
      expect(result4.hasPlaceholders).toBe(false);

      // Lowercase type
      const result5 = parseCloakedText("{{email_abc123_1}}");
      expect(result5.hasPlaceholders).toBe(false);
    });
  });

  describe("single placeholder parsing", () => {
    it("should parse a single placeholder at the start of text", () => {
      const result = parseCloakedText("{{EMAIL_abc123_1}} is the email");

      expect(result.segments).toHaveLength(2);
      expect(result.hasPlaceholders).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "placeholder",
        content: "{{EMAIL_abc123_1}}",
        detectionType: "EMAIL",
        key: "abc123",
        index: 1,
      });
      expect(result.segments[1]).toEqual({
        type: "text",
        content: " is the email",
      });
    });

    it("should parse a single placeholder at the end of text", () => {
      const result = parseCloakedText("Contact: {{EMAIL_xyz789_1}}");

      expect(result.segments).toHaveLength(2);
      expect(result.hasPlaceholders).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "text",
        content: "Contact: ",
      });
      expect(result.segments[1]).toEqual({
        type: "placeholder",
        content: "{{EMAIL_xyz789_1}}",
        detectionType: "EMAIL",
        key: "xyz789",
        index: 1,
      });
    });

    it("should parse a single placeholder in the middle of text", () => {
      const result = parseCloakedText("Send to {{EMAIL_AbcXyz_1}} for help");

      expect(result.segments).toHaveLength(3);
      expect(result.hasPlaceholders).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "text",
        content: "Send to ",
      });
      expect(result.segments[1]).toEqual({
        type: "placeholder",
        content: "{{EMAIL_AbcXyz_1}}",
        detectionType: "EMAIL",
        key: "AbcXyz",
        index: 1,
      });
      expect(result.segments[2]).toEqual({
        type: "text",
        content: " for help",
      });
    });

    it("should parse a standalone placeholder", () => {
      const result = parseCloakedText("{{EMAIL_abc123_1}}");

      expect(result.segments).toHaveLength(1);
      expect(result.hasPlaceholders).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "placeholder",
        content: "{{EMAIL_abc123_1}}",
        detectionType: "EMAIL",
        key: "abc123",
        index: 1,
      });
    });
  });

  describe("multiple placeholders parsing", () => {
    it("should parse multiple placeholders of the same type", () => {
      const result = parseCloakedText("{{EMAIL_abc123_1}} and {{EMAIL_abc123_2}}");

      expect(result.segments).toHaveLength(3);
      expect(result.hasPlaceholders).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "placeholder",
        content: "{{EMAIL_abc123_1}}",
        detectionType: "EMAIL",
        key: "abc123",
        index: 1,
      });
      expect(result.segments[1]).toEqual({
        type: "text",
        content: " and ",
      });
      expect(result.segments[2]).toEqual({
        type: "placeholder",
        content: "{{EMAIL_abc123_2}}",
        detectionType: "EMAIL",
        key: "abc123",
        index: 2,
      });
    });

    it("should parse adjacent placeholders without text between", () => {
      const result = parseCloakedText("{{EMAIL_abc123_1}}{{PHONE_abc123_1}}");

      expect(result.segments).toHaveLength(2);
      expect(result.hasPlaceholders).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "placeholder",
        content: "{{EMAIL_abc123_1}}",
        detectionType: "EMAIL",
        key: "abc123",
        index: 1,
      });
      expect(result.segments[1]).toEqual({
        type: "placeholder",
        content: "{{PHONE_abc123_1}}",
        detectionType: "PHONE",
        key: "abc123",
        index: 1,
      });
    });

    it("should parse multiple different detection types", () => {
      const result = parseCloakedText(
        "Email: {{EMAIL_abc123_1}}, Phone: {{PHONE_abc123_1}}, SSN: {{SSN_abc123_1}}"
      );

      expect(result.segments).toHaveLength(6);
      expect(result.hasPlaceholders).toBe(true);

      const placeholders = result.segments.filter(
        (s): s is Extract<TextSegment, { type: "placeholder" }> => s.type === "placeholder"
      );
      expect(placeholders).toHaveLength(3);
      expect(placeholders.map((p) => p.detectionType)).toEqual(["EMAIL", "PHONE", "SSN"]);
    });
  });

  describe("detection type variations", () => {
    it("should parse underscore-containing detection types", () => {
      const result = parseCloakedText("{{CREDIT_CARD_abc123_1}}");

      expect(result.segments).toHaveLength(1);
      expect(result.hasPlaceholders).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "placeholder",
        content: "{{CREDIT_CARD_abc123_1}}",
        detectionType: "CREDIT_CARD",
        key: "abc123",
        index: 1,
      });
    });

    it("should parse various detection types", () => {
      const testCases = [
        { input: "{{EMAIL_abc123_1}}", expectedType: "EMAIL" },
        { input: "{{PHONE_abc123_1}}", expectedType: "PHONE" },
        { input: "{{SSN_abc123_1}}", expectedType: "SSN" },
        { input: "{{ADDRESS_abc123_1}}", expectedType: "ADDRESS" },
        { input: "{{NAME_abc123_1}}", expectedType: "NAME" },
      ];

      for (const { input, expectedType } of testCases) {
        const result = parseCloakedText(input);
        expect(result.hasPlaceholders).toBe(true);
        const placeholder = result.segments[0] as Extract<TextSegment, { type: "placeholder" }>;
        expect(placeholder.detectionType).toBe(expectedType);
      }
    });
  });

  describe("index variations", () => {
    it("should parse single digit indices", () => {
      const result = parseCloakedText("{{EMAIL_abc123_1}}");
      const placeholder = result.segments[0] as Extract<TextSegment, { type: "placeholder" }>;
      expect(placeholder.index).toBe(1);
    });

    it("should parse multi-digit indices", () => {
      const result = parseCloakedText("{{EMAIL_abc123_42}}");
      const placeholder = result.segments[0] as Extract<TextSegment, { type: "placeholder" }>;
      expect(placeholder.index).toBe(42);
    });

    it("should parse large indices", () => {
      const result = parseCloakedText("{{EMAIL_abc123_999}}");
      const placeholder = result.segments[0] as Extract<TextSegment, { type: "placeholder" }>;
      expect(placeholder.index).toBe(999);
    });
  });

  describe("key format variations", () => {
    it("should parse lowercase keys", () => {
      const result = parseCloakedText("{{EMAIL_abcdef_1}}");
      const placeholder = result.segments[0] as Extract<TextSegment, { type: "placeholder" }>;
      expect(placeholder.key).toBe("abcdef");
    });

    it("should parse uppercase keys", () => {
      const result = parseCloakedText("{{EMAIL_ABCDEF_1}}");
      const placeholder = result.segments[0] as Extract<TextSegment, { type: "placeholder" }>;
      expect(placeholder.key).toBe("ABCDEF");
    });

    it("should parse mixed case keys", () => {
      const result = parseCloakedText("{{EMAIL_AbCdEf_1}}");
      const placeholder = result.segments[0] as Extract<TextSegment, { type: "placeholder" }>;
      expect(placeholder.key).toBe("AbCdEf");
    });

    it("should parse numeric keys", () => {
      const result = parseCloakedText("{{EMAIL_123456_1}}");
      const placeholder = result.segments[0] as Extract<TextSegment, { type: "placeholder" }>;
      expect(placeholder.key).toBe("123456");
    });

    it("should parse alphanumeric mixed keys", () => {
      const result = parseCloakedText("{{EMAIL_a1B2c3_1}}");
      const placeholder = result.segments[0] as Extract<TextSegment, { type: "placeholder" }>;
      expect(placeholder.key).toBe("a1B2c3");
    });
  });

  describe("edge cases", () => {
    it("should handle consecutive calls without state pollution", () => {
      const result1 = parseCloakedText("{{EMAIL_abc123_1}}");
      const result2 = parseCloakedText("{{PHONE_xyz789_1}}");

      expect(result1.segments).toHaveLength(1);
      expect(result2.segments).toHaveLength(1);
      expect(
        (result1.segments[0] as Extract<TextSegment, { type: "placeholder" }>).detectionType
      ).toBe("EMAIL");
      expect(
        (result2.segments[0] as Extract<TextSegment, { type: "placeholder" }>).detectionType
      ).toBe("PHONE");
    });

    it("should handle whitespace around placeholders", () => {
      const result = parseCloakedText("   {{EMAIL_abc123_1}}   ");

      expect(result.segments).toHaveLength(3);
      expect(result.segments[0]).toEqual({ type: "text", content: "   " });
      expect(result.segments[2]).toEqual({ type: "text", content: "   " });
    });

    it("should handle newlines around placeholders", () => {
      const result = parseCloakedText("Before\n{{EMAIL_abc123_1}}\nAfter");

      expect(result.segments).toHaveLength(3);
      expect(result.segments[0]).toEqual({ type: "text", content: "Before\n" });
      expect(result.segments[2]).toEqual({ type: "text", content: "\nAfter" });
    });

    it("should preserve exact content in segments", () => {
      const text = "Contact {{EMAIL_abc123_1}} or {{EMAIL_abc123_2}} for support.";
      const result = parseCloakedText(text);

      // Reconstruct original text from segments
      const reconstructed = result.segments.map((s) => s.content).join("");
      expect(reconstructed).toBe(text);
    });
  });
});
