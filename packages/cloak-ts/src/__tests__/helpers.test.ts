import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  resetDefaultStore,
  createPatternDetector,
  cloak,
  uncloak,
  createArrayStore,
} from "../index.js";

describe("helper functions", () => {
  beforeEach(() => {
    resetDefaultStore();
  });

  afterEach(() => {
    resetDefaultStore();
  });

  describe("cloak", () => {
    it("should cloak text using default detectors and store", () => {
      const result = cloak("test@example.com");

      expect(result).toMatch(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/);
    });

    it("should cloak text using custom detectors", () => {
      const phoneDetector = createPatternDetector({ pattern: /\d{3}-\d{4}/g, type: "phone" });
      const result = cloak("Call 555-1234", [phoneDetector]);

      expect(result).toMatch(/Call \{\{PHONE_[a-zA-Z0-9]{6}_1\}\}/);
    });

    it("should cloak text using custom store", () => {
      const customStore = createArrayStore();
      const cloaked = cloak("test@example.com", undefined, customStore);

      const key = cloaked.match(/{{EMAIL_([a-zA-Z0-9]{6})_1}}/)?.[1];
      expect(customStore.get(`cloak:${key}`)).not.toBeNull();
    });

    it("should handle text with no sensitive data", () => {
      const text = "No sensitive data here";
      const result = cloak(text);

      expect(result).toBe(text);
    });

    it("should handle empty string", () => {
      const result = cloak("");

      expect(result).toBe("");
    });

    it("should cloak multiple emails in text", () => {
      const result = cloak("Email first@example.com and second@example.com");

      expect(result).toMatch(
        /Email \{\{EMAIL_[a-zA-Z0-9]{6}_1\}\} and \{\{EMAIL_[a-zA-Z0-9]{6}_2\}\}/
      );
    });
  });

  describe("uncloak", () => {
    it("should uncloak text using default store", () => {
      const original = "test@example.com";
      const cloaked = cloak(original);
      const result = uncloak(cloaked);

      expect(result).toBe(original);
    });

    it("should uncloak text using custom store", () => {
      const customStore = createArrayStore();
      const original = "test@example.com";
      const cloaked = cloak(original, undefined, customStore);
      const result = uncloak(cloaked, customStore);

      expect(result).toBe(original);
    });

    it("should not uncloak when using different store", () => {
      const store1 = createArrayStore();
      const store2 = createArrayStore();

      const cloaked = cloak("test@example.com", undefined, store1);
      const result = uncloak(cloaked, store2);

      // Should remain cloaked because store2 doesn't have the mapping
      expect(result).toMatch(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/);
    });

    it("should return unchanged text when no placeholders", () => {
      const text = "No placeholders here";
      const result = uncloak(text);

      expect(result).toBe(text);
    });

    it("should handle empty string", () => {
      const result = uncloak("");

      expect(result).toBe("");
    });
  });

  describe("round-trip", () => {
    it("should successfully cloak and uncloak complex text", () => {
      const original = "Contact john.doe@company.com or jane+support@service.co.uk for help";
      const cloaked = cloak(original);
      const result = uncloak(cloaked);

      expect(result).toBe(original);
    });

    it("should handle text with no sensitive data", () => {
      const original = "No sensitive data here";
      const cloaked = cloak(original);
      const result = uncloak(cloaked);

      expect(cloaked).toBe(original);
      expect(result).toBe(original);
    });

    it("should handle text with multiple occurrences of same email", () => {
      const original = "Contact test@example.com or test@example.com";
      const cloaked = cloak(original);
      const result = uncloak(cloaked);

      expect(result).toBe(original);
    });

    it("should handle multiple rounds of cloak/uncloak", () => {
      const original = "test@example.com";

      const cloaked1 = cloak(original);
      const uncloaked1 = uncloak(cloaked1);

      const cloaked2 = cloak(uncloaked1);
      const uncloaked2 = uncloak(cloaked2);

      expect(uncloaked1).toBe(original);
      expect(uncloaked2).toBe(original);
    });
  });
});
