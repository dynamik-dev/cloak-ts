import { describe, expect, it } from "vitest";
import { createEmailDetector, createPatternDetector } from "../index.js";

describe("createEmailDetector", () => {
  const detector = createEmailDetector();

  it("should detect a simple email address", () => {
    const result = detector.detect("Contact me at test@example.com");

    expect(result).toEqual([{ match: "test@example.com", type: "email" }]);
  });

  it("should detect multiple email addresses", () => {
    const result = detector.detect("Email first@example.com or second@domain.org");

    expect(result).toEqual([
      { match: "first@example.com", type: "email" },
      { match: "second@domain.org", type: "email" },
    ]);
  });

  it("should detect emails with plus signs", () => {
    const result = detector.detect("Contact user+tag@example.com");

    expect(result).toEqual([{ match: "user+tag@example.com", type: "email" }]);
  });

  it("should detect emails with dots in local part", () => {
    const result = detector.detect("Email john.doe@example.com");

    expect(result).toEqual([{ match: "john.doe@example.com", type: "email" }]);
  });

  it("should detect emails with subdomains", () => {
    const result = detector.detect("Email user@mail.example.co.uk");

    expect(result).toEqual([{ match: "user@mail.example.co.uk", type: "email" }]);
  });

  it("should return empty array for text without emails", () => {
    const result = detector.detect("No email addresses here!");

    expect(result).toEqual([]);
  });

  it("should handle text with only partial email-like strings", () => {
    const result = detector.detect("Invalid: user@ and @example.com");

    expect(result).toEqual([]);
  });

  it("should create independent detector instances", () => {
    const detector1 = createEmailDetector();
    const detector2 = createEmailDetector();

    expect(detector1).not.toBe(detector2);
    expect(detector1.detect("test@example.com")).toEqual(detector2.detect("test@example.com"));
  });
});

describe("createPatternDetector", () => {
  it("should detect matches using custom pattern", () => {
    const detector = createPatternDetector({ pattern: /API_[A-Z0-9]{8}/g, type: "api_key" });
    const result = detector.detect("Key: API_ABCD1234");

    expect(result).toEqual([{ match: "API_ABCD1234", type: "api_key" }]);
  });

  it("should detect multiple matches", () => {
    const detector = createPatternDetector({ pattern: /\d{3}-\d{4}/g, type: "phone" });
    const result = detector.detect("Call 555-1234 or 555-5678");

    expect(result).toEqual([
      { match: "555-1234", type: "phone" },
      { match: "555-5678", type: "phone" },
    ]);
  });

  it("should add global flag if not present", () => {
    const detector = createPatternDetector({ pattern: /test/, type: "word" });
    const result = detector.detect("test and test again");

    expect(result).toEqual([
      { match: "test", type: "word" },
      { match: "test", type: "word" },
    ]);
  });

  it("should return empty array when no matches found", () => {
    const detector = createPatternDetector({ pattern: /xyz123/g, type: "custom" });
    const result = detector.detect("No matches here");

    expect(result).toEqual([]);
  });

  it("should preserve original flags when adding global flag", () => {
    const detector = createPatternDetector({ pattern: /test/i, type: "word" });
    const result = detector.detect("TEST and Test");

    expect(result).toEqual([
      { match: "TEST", type: "word" },
      { match: "Test", type: "word" },
    ]);
  });

  it("should create independent detector instances", () => {
    const detector1 = createPatternDetector({ pattern: /test/g, type: "word" });
    const detector2 = createPatternDetector({ pattern: /test/g, type: "word" });

    expect(detector1).not.toBe(detector2);
  });

  it("should use provided type in detections", () => {
    const detector = createPatternDetector({ pattern: /secret_\d+/g, type: "secret_id" });
    const result = detector.detect("Found secret_123 and secret_456");

    expect(result).toEqual([
      { match: "secret_123", type: "secret_id" },
      { match: "secret_456", type: "secret_id" },
    ]);
  });
});
