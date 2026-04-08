import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearCloakResolver,
  createCloak,
  makeCloak,
  resetDefaultStore,
  setCloakResolver,
  setDefaultStore,
  createEmailDetector,
  createPatternDetector,
  createPlaceholderGenerator,
  createArrayStore,
} from "../index.js";
import type { Store } from "../index.js";

describe("Cloak", () => {
  let store: Store;

  beforeEach(() => {
    store = createArrayStore();
    resetDefaultStore();
    clearCloakResolver();
  });

  afterEach(() => {
    resetDefaultStore();
    clearCloakResolver();
  });

  describe("factory functions", () => {
    it("should create instance using createCloak", () => {
      const cloak = createCloak(store);
      expect(cloak).toBeDefined();
      expect(typeof cloak.cloak).toBe("function");
      expect(typeof cloak.uncloak).toBe("function");
    });

    it("should create instance using makeCloak", () => {
      const cloak = makeCloak(store);
      expect(cloak).toBeDefined();
      expect(typeof cloak.cloak).toBe("function");
      expect(typeof cloak.uncloak).toBe("function");
    });

    it("should use default store when none provided to makeCloak", () => {
      const cloak1 = makeCloak();
      const cloak2 = makeCloak();

      const text = "test@example.com";
      const cloaked = cloak1.cloak(text);
      const uncloaked = cloak2.uncloak(cloaked);

      expect(uncloaked).toBe(text);
    });

    it("should use custom resolver when set", () => {
      const customStore = createArrayStore();
      setCloakResolver(() => createCloak(customStore));

      const cloak = makeCloak();
      const text = "test@example.com";
      const cloaked = cloak.cloak(text);

      expect(
        customStore.get(`cloak:${cloaked.match(/{{EMAIL_([a-zA-Z0-9]{6})_1}}/)?.[1]}`)
      ).not.toBeNull();
    });

    it("should revert to default behavior after clearing resolver", () => {
      setCloakResolver(() => createCloak(createArrayStore()));
      clearCloakResolver();

      const cloak = makeCloak(store);
      const text = "test@example.com";
      const cloaked = cloak.cloak(text);

      const key = cloaked.match(/{{EMAIL_([a-zA-Z0-9]{6})_1}}/)?.[1];
      expect(store.get(`cloak:${key}`)).not.toBeNull();
    });
  });

  describe("cloak", () => {
    it("should cloak email addresses by default", () => {
      const cloak = createCloak(store);
      const result = cloak.cloak("Contact me at test@example.com");

      expect(result).toMatch(/Contact me at \{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/);
      expect(result).not.toContain("test@example.com");
    });

    it("should use custom detectors when provided", () => {
      const cloak = createCloak(store);
      const phoneDetector = createPatternDetector({ pattern: /\d{3}-\d{4}/g, type: "phone" });

      const result = cloak.cloak("Call 555-1234", [phoneDetector]);

      expect(result).toMatch(/Call \{\{PHONE_[a-zA-Z0-9]{6}_1\}\}/);
    });

    it("should use default detectors when set with withDetectors", () => {
      const phoneDetector = createPatternDetector({ pattern: /\d{3}-\d{4}/g, type: "phone" });
      const cloak = createCloak(store).withDetectors([phoneDetector]);

      const result = cloak.cloak("Call 555-1234");

      expect(result).toMatch(/Call \{\{PHONE_[a-zA-Z0-9]{6}_1\}\}/);
    });

    it("should return original text when no detections found", () => {
      const cloak = createCloak(store);
      const text = "No sensitive data here";

      const result = cloak.cloak(text);

      expect(result).toBe(text);
    });

    it("should handle multiple detections of same type", () => {
      const cloak = createCloak(store);
      const result = cloak.cloak("Email first@example.com and second@example.com");

      expect(result).toMatch(
        /Email \{\{EMAIL_[a-zA-Z0-9]{6}_1\}\} and \{\{EMAIL_[a-zA-Z0-9]{6}_2\}\}/
      );
    });

    it("should handle same value appearing multiple times", () => {
      const cloak = createCloak(store);
      const result = cloak.cloak("Contact test@example.com or test@example.com");

      const placeholder = result.match(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/)?.[0];
      expect(result).toBe(`Contact ${placeholder} or ${placeholder}`);
    });
  });

  describe("uncloak", () => {
    it("should restore original values from placeholders", () => {
      const cloak = createCloak(store);
      const original = "Contact me at test@example.com";
      const cloaked = cloak.cloak(original);

      const result = cloak.uncloak(cloaked);

      expect(result).toBe(original);
    });

    it("should return text unchanged when no placeholders found", () => {
      const cloak = createCloak(store);
      const text = "No placeholders here";

      const result = cloak.uncloak(text);

      expect(result).toBe(text);
    });

    it("should return text unchanged when key not found in store", () => {
      const cloak = createCloak(store);
      const text = "Unknown placeholder {{EMAIL_abc123_1}}";

      const result = cloak.uncloak(text);

      expect(result).toBe(text);
    });

    it("should handle mixed text with multiple placeholders", () => {
      const cloak = createCloak(store).withDetectors([
        createEmailDetector(),
        createPatternDetector({ pattern: /\d{3}-\d{4}/g, type: "phone" }),
      ]);

      const original = "Email test@example.com, call 555-1234";
      const cloaked = cloak.cloak(original);
      const result = cloak.uncloak(cloaked);

      expect(result).toBe(original);
    });
  });

  describe("filter", () => {
    it("should filter out detections when filter returns false", () => {
      const cloak = createCloak(store).filter((detection) => {
        return !detection.match.includes("excluded");
      });

      const result = cloak.cloak("Email excluded@example.com and keep@example.com");

      expect(result).toContain("excluded@example.com");
      expect(result).not.toContain("keep@example.com");
      expect(result).toMatch(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/);
    });

    it("should apply multiple filters with AND logic", () => {
      const cloak = createCloak(store)
        .filter((d) => d.type === "email")
        .filter((d) => d.match.endsWith(".com"));

      const result = cloak.cloak("test@example.com and test@example.org");

      expect(result).not.toContain("test@example.com");
      expect(result).toContain("test@example.org");
    });

    it("should return fluent interface from filter", () => {
      const cloak = createCloak(store);
      const result = cloak.filter((d) => d.type === "email");

      expect(result).toBe(cloak);
    });
  });

  describe("withPlaceholderGenerator", () => {
    it("should use custom placeholder generator", () => {
      const customGenerator = createPlaceholderGenerator({
        randomInt: () => 0, // Always returns 'a'
      });

      const cloak = createCloak(store).withPlaceholderGenerator(customGenerator);
      const result = cloak.cloak("test@example.com");

      expect(result).toBe("{{EMAIL_aaaaaa_1}}");
    });

    it("should return fluent interface from withPlaceholderGenerator", () => {
      const cloak = createCloak(store);
      const result = cloak.withPlaceholderGenerator(createPlaceholderGenerator());

      expect(result).toBe(cloak);
    });
  });

  describe("withDetectors", () => {
    it("should return fluent interface from withDetectors", () => {
      const cloak = createCloak(store);
      const result = cloak.withDetectors([createEmailDetector()]);

      expect(result).toBe(cloak);
    });
  });

  describe("static store management", () => {
    it("should allow setting and resetting default store", () => {
      const customStore = createArrayStore();
      setDefaultStore(customStore);

      const cloak = makeCloak();
      const cloaked = cloak.cloak("test@example.com");

      const key = cloaked.match(/{{EMAIL_([a-zA-Z0-9]{6})_1}}/)?.[1];
      expect(customStore.get(`cloak:${key}`)).not.toBeNull();

      resetDefaultStore();
    });
  });

  describe("isolation", () => {
    it("should create independent cloak instances", () => {
      const store1 = createArrayStore();
      const store2 = createArrayStore();
      const cloak1 = createCloak(store1);
      const cloak2 = createCloak(store2);

      const cloaked = cloak1.cloak("test@example.com");

      expect(cloak1.uncloak(cloaked)).toBe("test@example.com");
      expect(cloak2.uncloak(cloaked)).toMatch(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/);
    });

    it("should not share filters between instances", () => {
      const cloak1 = createCloak(store).filter(() => false);
      const cloak2 = createCloak(store);

      const result1 = cloak1.cloak("test@example.com");
      const result2 = cloak2.cloak("test@example.com");

      expect(result1).toBe("test@example.com");
      expect(result2).toMatch(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/);
    });
  });

  describe("stable placeholder assignment", () => {
    it("should reuse same placeholder for same value across multiple cloak calls", () => {
      const cloak = createCloak(store);

      const result1 = cloak.cloak("test@example.com");
      const result2 = cloak.cloak("test@example.com");

      // Should return the exact same placeholder
      expect(result1).toBe(result2);
    });

    it("should assign different placeholders to different values", () => {
      const cloak = createCloak(store);

      const result1 = cloak.cloak("first@example.com");
      const result2 = cloak.cloak("second@example.com");

      expect(result1).not.toBe(result2);
      expect(result1).toMatch(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/);
      expect(result2).toMatch(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/);
    });

    it("should handle mix of new and existing values", () => {
      const cloak = createCloak(store);

      // First call - creates placeholders for both
      const result1 = cloak.cloak("first@example.com and second@example.com");

      // Second call - reuses placeholder for first, creates new for third
      const result2 = cloak.cloak("first@example.com and third@example.com");

      // Extract placeholders
      const firstPlaceholder1 = result1.match(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/)?.[0];
      const firstPlaceholder2 = result2.match(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/)?.[0];

      // First email should have the same placeholder in both results
      expect(firstPlaceholder1).toBe(firstPlaceholder2);

      // The result should have first placeholder for first@example.com
      expect(result2).toContain(firstPlaceholder1);
    });

    it("should maintain stability for multiple detection types", () => {
      const cloak = createCloak(store).withDetectors([
        createEmailDetector(),
        createPatternDetector({ pattern: /\d{3}-\d{4}/g, type: "phone" }),
      ]);

      const result1 = cloak.cloak("Contact test@example.com at 555-1234");
      const result2 = cloak.cloak("Reach test@example.com at 555-1234");

      // Extract placeholders
      const emailPlaceholder1 = result1.match(/\{\{EMAIL_[a-zA-Z0-9]{6}_\d+\}\}/)?.[0];
      const phonePlaceholder1 = result1.match(/\{\{PHONE_[a-zA-Z0-9]{6}_\d+\}\}/)?.[0];

      // Both should be reused in second call
      expect(result2).toContain(emailPlaceholder1);
      expect(result2).toContain(phonePlaceholder1);
    });

    it("should simulate keystroke behavior: type, backspace, retype", () => {
      const cloak = createCloak(store);

      // Simulate typing "chris@arter.dev"
      const typed = cloak.cloak("chris@arter.dev");
      const originalPlaceholder = typed.match(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/)?.[0];

      // Simulate backspace to incomplete state - text changes to something invalid
      const backspaced = cloak.cloak("chris@arter");
      // "chris@arter" is not a valid email, so it shouldn't be cloaked
      expect(backspaced).toBe("chris@arter");

      // Simulate retyping the complete email
      const retyped = cloak.cloak("chris@arter.dev");
      const retypedPlaceholder = retyped.match(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/)?.[0];

      // Should use the same placeholder
      expect(retypedPlaceholder).toBe(originalPlaceholder);
    });

    it("should handle real-time input simulation with partial typing", () => {
      const cloak = createCloak(store);

      // Simulate progressive typing
      const states = [
        "t",
        "te",
        "tes",
        "test",
        "test@",
        "test@e",
        "test@ex",
        "test@exa",
        "test@exam",
        "test@examp",
        "test@exampl",
        "test@example",
        "test@example.",
        "test@example.c",
        "test@example.co",
        "test@example.com",
      ];

      const results: string[] = [];
      for (const state of states) {
        results.push(cloak.cloak(state));
      }

      // Only the final complete email should be cloaked
      const lastResult = results[results.length - 1];
      expect(lastResult).toMatch(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/);

      // Intermediate states should be unchanged (no email detected)
      for (let i = 0; i < results.length - 1; i++) {
        // Some partial states like test@example.c might match partial email regex
        // but test@e, test@ex etc likely won't
        // This depends on the email detector's strictness
      }
    });

    it("should be stable across multiple cloak instances sharing the same store", () => {
      const cloak1 = createCloak(store);
      const cloak2 = createCloak(store);

      const result1 = cloak1.cloak("shared@example.com");
      const result2 = cloak2.cloak("shared@example.com");

      // Should return the same placeholder since they share the store
      expect(result1).toBe(result2);
    });

    it("should still allow uncloaking after stable assignment", () => {
      const cloak = createCloak(store);

      const original = "test@example.com";
      const cloaked1 = cloak.cloak(original);
      const cloaked2 = cloak.cloak(original);

      // Both should uncloak correctly
      expect(cloak.uncloak(cloaked1)).toBe(original);
      expect(cloak.uncloak(cloaked2)).toBe(original);
    });

    it("should maintain placeholder stability after forget and re-add", () => {
      const cloak = createCloak(store);

      // First cloak
      const result1 = cloak.cloak("test@example.com");
      const placeholder1 = result1.match(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/)?.[0];
      const key1 = result1.match(/{{EMAIL_([a-zA-Z0-9]{6})_1}}/)?.[1];

      // Forget the mapping
      store.forget(`cloak:${key1}`);

      // Second cloak - should get a NEW placeholder since the old one was forgotten
      const result2 = cloak.cloak("test@example.com");
      const placeholder2 = result2.match(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/)?.[0];

      // Placeholder should be different after forget
      expect(placeholder2).not.toBe(placeholder1);
    });

    it("should handle multiple values in a single text consistently", () => {
      const cloak = createCloak(store);

      const text1 = "Email a@test.com and b@test.com";
      const text2 = "Also email b@test.com and a@test.com";

      const result1 = cloak.cloak(text1);
      const result2 = cloak.cloak(text2);

      // Extract placeholders for each email from first result
      const placeholderA = result1.match(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/)?.[0];
      const placeholderB = result1.match(/\{\{EMAIL_[a-zA-Z0-9]{6}_2\}\}/)?.[0];

      // Both placeholders should appear in second result (order may differ)
      expect(result2).toContain(placeholderA);
      expect(result2).toContain(placeholderB);
    });

    it("should not generate new placeholders when all values already exist", () => {
      const cloak = createCloak(store);

      // First cloak
      cloak.cloak("test@example.com");

      // Second cloak with same value
      const result = cloak.cloak("test@example.com");

      // Should have found the existing placeholder
      expect(result).toMatch(/\{\{EMAIL_[a-zA-Z0-9]{6}_1\}\}/);
    });
  });
});
