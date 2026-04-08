import { describe, expect, it } from "vitest";
import {
  type RestoredValue,
  type UncloakedSegment,
  parseUncloakedText,
} from "../parse-uncloaked-text";

describe("parseUncloakedText", () => {
  describe("empty input handling", () => {
    it("should return empty result for empty string", () => {
      const result = parseUncloakedText("", []);

      expect(result.segments).toHaveLength(0);
      expect(result.hasRestoredValues).toBe(false);
    });

    it("should return empty result for empty string with restored values", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "test@example.com", detectionType: "EMAIL" },
      ];
      const result = parseUncloakedText("", restoredValues);

      expect(result.segments).toHaveLength(0);
      expect(result.hasRestoredValues).toBe(false);
    });
  });

  describe("text without restored values", () => {
    it("should return single text segment when no restored values provided", () => {
      const result = parseUncloakedText("Hello, world!", []);

      expect(result.segments).toHaveLength(1);
      expect(result.hasRestoredValues).toBe(false);
      expect(result.segments[0]).toEqual({
        type: "text",
        content: "Hello, world!",
      });
    });

    it("should return single text segment when restored values do not match", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "nomatch@example.com", detectionType: "EMAIL" },
      ];
      const result = parseUncloakedText("Hello, world!", restoredValues);

      expect(result.segments).toHaveLength(1);
      expect(result.hasRestoredValues).toBe(false);
      expect(result.segments[0]).toEqual({
        type: "text",
        content: "Hello, world!",
      });
    });

    it("should handle text with special characters", () => {
      const text = "Test with special chars: @#$%^&*()[]{}";
      const result = parseUncloakedText(text, []);

      expect(result.segments).toHaveLength(1);
      expect(result.hasRestoredValues).toBe(false);
      expect(result.segments[0]).toEqual({
        type: "text",
        content: text,
      });
    });

    it("should handle multiline text", () => {
      const text = "Line 1\nLine 2\nLine 3";
      const result = parseUncloakedText(text, []);

      expect(result.segments).toHaveLength(1);
      expect(result.hasRestoredValues).toBe(false);
      expect(result.segments[0]).toEqual({
        type: "text",
        content: text,
      });
    });
  });

  describe("single restored value parsing", () => {
    it("should parse a single restored value at the start of text", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "john@example.com", detectionType: "EMAIL" },
      ];
      const result = parseUncloakedText("john@example.com is the email", restoredValues);

      expect(result.segments).toHaveLength(2);
      expect(result.hasRestoredValues).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "restored",
        content: "john@example.com",
        detectionType: "EMAIL",
      });
      expect(result.segments[1]).toEqual({
        type: "text",
        content: " is the email",
      });
    });

    it("should parse a single restored value at the end of text", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "555-1234", detectionType: "PHONE" },
      ];
      const result = parseUncloakedText("Contact: 555-1234", restoredValues);

      expect(result.segments).toHaveLength(2);
      expect(result.hasRestoredValues).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "text",
        content: "Contact: ",
      });
      expect(result.segments[1]).toEqual({
        type: "restored",
        content: "555-1234",
        detectionType: "PHONE",
      });
    });

    it("should parse a single restored value in the middle of text", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "jane@test.org", detectionType: "EMAIL" },
      ];
      const result = parseUncloakedText("Send to jane@test.org for help", restoredValues);

      expect(result.segments).toHaveLength(3);
      expect(result.hasRestoredValues).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "text",
        content: "Send to ",
      });
      expect(result.segments[1]).toEqual({
        type: "restored",
        content: "jane@test.org",
        detectionType: "EMAIL",
      });
      expect(result.segments[2]).toEqual({
        type: "text",
        content: " for help",
      });
    });

    it("should parse a standalone restored value", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "secret@hidden.com", detectionType: "EMAIL" },
      ];
      const result = parseUncloakedText("secret@hidden.com", restoredValues);

      expect(result.segments).toHaveLength(1);
      expect(result.hasRestoredValues).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "restored",
        content: "secret@hidden.com",
        detectionType: "EMAIL",
      });
    });
  });

  describe("multiple restored values parsing", () => {
    it("should parse multiple restored values of the same type", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "first@example.com", detectionType: "EMAIL" },
        { originalValue: "second@example.com", detectionType: "EMAIL" },
      ];
      const result = parseUncloakedText("first@example.com and second@example.com", restoredValues);

      expect(result.segments).toHaveLength(3);
      expect(result.hasRestoredValues).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "restored",
        content: "first@example.com",
        detectionType: "EMAIL",
      });
      expect(result.segments[1]).toEqual({
        type: "text",
        content: " and ",
      });
      expect(result.segments[2]).toEqual({
        type: "restored",
        content: "second@example.com",
        detectionType: "EMAIL",
      });
    });

    it("should parse adjacent restored values without text between", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "test@email.com", detectionType: "EMAIL" },
        { originalValue: "555-9999", detectionType: "PHONE" },
      ];
      const result = parseUncloakedText("test@email.com555-9999", restoredValues);

      expect(result.segments).toHaveLength(2);
      expect(result.hasRestoredValues).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "restored",
        content: "test@email.com",
        detectionType: "EMAIL",
      });
      expect(result.segments[1]).toEqual({
        type: "restored",
        content: "555-9999",
        detectionType: "PHONE",
      });
    });

    it("should parse multiple different detection types", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "user@mail.com", detectionType: "EMAIL" },
        { originalValue: "123-45-6789", detectionType: "SSN" },
        { originalValue: "(555) 123-4567", detectionType: "PHONE" },
      ];
      const result = parseUncloakedText(
        "Email: user@mail.com, SSN: 123-45-6789, Phone: (555) 123-4567",
        restoredValues
      );

      expect(result.segments).toHaveLength(6);
      expect(result.hasRestoredValues).toBe(true);

      const restoredSegments = result.segments.filter(
        (s): s is Extract<UncloakedSegment, { type: "restored" }> => s.type === "restored"
      );
      expect(restoredSegments).toHaveLength(3);
      expect(restoredSegments.map((s) => s.detectionType)).toEqual(["EMAIL", "SSN", "PHONE"]);
    });
  });

  describe("multiple occurrences of same value", () => {
    it("should find all occurrences of the same restored value", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "repeated@test.com", detectionType: "EMAIL" },
      ];
      const result = parseUncloakedText(
        "Contact repeated@test.com or repeated@test.com for help",
        restoredValues
      );

      expect(result.segments).toHaveLength(5);
      expect(result.hasRestoredValues).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "text",
        content: "Contact ",
      });
      expect(result.segments[1]).toEqual({
        type: "restored",
        content: "repeated@test.com",
        detectionType: "EMAIL",
      });
      expect(result.segments[2]).toEqual({
        type: "text",
        content: " or ",
      });
      expect(result.segments[3]).toEqual({
        type: "restored",
        content: "repeated@test.com",
        detectionType: "EMAIL",
      });
      expect(result.segments[4]).toEqual({
        type: "text",
        content: " for help",
      });
    });
  });

  describe("overlapping values handling", () => {
    it("should handle overlapping restored values by keeping first match", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "test@example", detectionType: "EMAIL" },
        { originalValue: "example.com", detectionType: "DOMAIN" },
      ];
      // The values "test@example" and "example.com" would overlap if both appear
      // In this case: "test@example.com" - first match wins
      const result = parseUncloakedText("test@example.com", restoredValues);

      expect(result.hasRestoredValues).toBe(true);
      expect(result.segments[0]).toEqual({
        type: "restored",
        content: "test@example",
        detectionType: "EMAIL",
      });
      expect(result.segments[1]).toEqual({
        type: "text",
        content: ".com",
      });
    });

    it("should handle non-overlapping values correctly", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "first", detectionType: "NAME" },
        { originalValue: "second", detectionType: "NAME" },
      ];
      const result = parseUncloakedText("first and second", restoredValues);

      expect(result.segments).toHaveLength(3);
      expect(result.segments[0]).toEqual({
        type: "restored",
        content: "first",
        detectionType: "NAME",
      });
      expect(result.segments[1]).toEqual({
        type: "text",
        content: " and ",
      });
      expect(result.segments[2]).toEqual({
        type: "restored",
        content: "second",
        detectionType: "NAME",
      });
    });
  });

  describe("edge cases", () => {
    it("should handle whitespace around restored values", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "data@test.com", detectionType: "EMAIL" },
      ];
      const result = parseUncloakedText("   data@test.com   ", restoredValues);

      expect(result.segments).toHaveLength(3);
      expect(result.segments[0]).toEqual({ type: "text", content: "   " });
      expect(result.segments[1]).toEqual({
        type: "restored",
        content: "data@test.com",
        detectionType: "EMAIL",
      });
      expect(result.segments[2]).toEqual({ type: "text", content: "   " });
    });

    it("should handle newlines around restored values", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "info@site.org", detectionType: "EMAIL" },
      ];
      const result = parseUncloakedText("Before\ninfo@site.org\nAfter", restoredValues);

      expect(result.segments).toHaveLength(3);
      expect(result.segments[0]).toEqual({ type: "text", content: "Before\n" });
      expect(result.segments[1]).toEqual({
        type: "restored",
        content: "info@site.org",
        detectionType: "EMAIL",
      });
      expect(result.segments[2]).toEqual({ type: "text", content: "\nAfter" });
    });

    it("should preserve exact content in segments", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "alice@company.com", detectionType: "EMAIL" },
        { originalValue: "bob@company.com", detectionType: "EMAIL" },
      ];
      const text = "Contact alice@company.com or bob@company.com for support.";
      const result = parseUncloakedText(text, restoredValues);

      // Reconstruct original text from segments
      const reconstructed = result.segments.map((s) => s.content).join("");
      expect(reconstructed).toBe(text);
    });

    it("should handle case-sensitive matching", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "Test@Example.com", detectionType: "EMAIL" },
      ];
      // The match is case-sensitive, so "test@example.com" should not match
      const result = parseUncloakedText("test@example.com", restoredValues);

      expect(result.hasRestoredValues).toBe(false);
      expect(result.segments).toHaveLength(1);
      expect(result.segments[0]).toEqual({
        type: "text",
        content: "test@example.com",
      });
    });

    it("should handle exact case match", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "Test@Example.com", detectionType: "EMAIL" },
      ];
      const result = parseUncloakedText("Contact Test@Example.com now", restoredValues);

      expect(result.hasRestoredValues).toBe(true);
      expect(result.segments).toHaveLength(3);
      expect(result.segments[1]).toEqual({
        type: "restored",
        content: "Test@Example.com",
        detectionType: "EMAIL",
      });
    });

    it("should handle empty restored values array with non-empty text", () => {
      const result = parseUncloakedText("Some text here", []);

      expect(result.hasRestoredValues).toBe(false);
      expect(result.segments).toHaveLength(1);
      expect(result.segments[0]).toEqual({
        type: "text",
        content: "Some text here",
      });
    });

    it("should handle restored value that appears multiple times consecutively", () => {
      const restoredValues: RestoredValue[] = [{ originalValue: "x", detectionType: "CHAR" }];
      const result = parseUncloakedText("xxx", restoredValues);

      expect(result.segments).toHaveLength(3);
      expect(result.hasRestoredValues).toBe(true);
      for (const segment of result.segments) {
        expect(segment).toEqual({
          type: "restored",
          content: "x",
          detectionType: "CHAR",
        });
      }
    });
  });

  describe("complex scenarios", () => {
    it("should handle a realistic uncloaked response", () => {
      const restoredValues: RestoredValue[] = [
        { originalValue: "john.doe@company.com", detectionType: "EMAIL" },
        { originalValue: "Jane Smith", detectionType: "NAME" },
        { originalValue: "555-123-4567", detectionType: "PHONE" },
      ];
      const text =
        "Dear Jane Smith,\n\nThank you for contacting us. Please reach john.doe@company.com or call 555-123-4567.\n\nBest regards,\nSupport Team";
      const result = parseUncloakedText(text, restoredValues);

      expect(result.hasRestoredValues).toBe(true);

      const restoredSegments = result.segments.filter(
        (s): s is Extract<UncloakedSegment, { type: "restored" }> => s.type === "restored"
      );
      expect(restoredSegments).toHaveLength(3);

      // Verify reconstruction
      const reconstructed = result.segments.map((s) => s.content).join("");
      expect(reconstructed).toBe(text);
    });
  });
});
