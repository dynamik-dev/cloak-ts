import { describe, expect, it } from "vitest";
import { createPlaceholderGenerator } from "../index.js";
import type { Detection } from "../index.js";

describe("createPlaceholderGenerator", () => {
  const createGeneratorWithFixedKey = (key: string) => {
    let index = 0;
    return createPlaceholderGenerator({
      randomInt: () => {
        const char = key[index % key.length]!;
        index++;
        const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        return chars.indexOf(char);
      },
    });
  };

  describe("generate", () => {
    it("should generate placeholders with correct format", () => {
      const generator = createGeneratorWithFixedKey("aaaaaa");
      const detections: Detection[] = [{ match: "test@example.com", type: "email" }];

      const result = generator.generate(detections);

      expect(result.key).toBe("aaaaaa");
      expect(result.map).toEqual({
        "{{EMAIL_aaaaaa_1}}": "test@example.com",
      });
    });

    it("should increment index for multiple detections of same type", () => {
      const generator = createGeneratorWithFixedKey("bbbbbb");
      const detections: Detection[] = [
        { match: "first@example.com", type: "email" },
        { match: "second@example.com", type: "email" },
      ];

      const result = generator.generate(detections);

      expect(result.map).toEqual({
        "{{EMAIL_bbbbbb_1}}": "first@example.com",
        "{{EMAIL_bbbbbb_2}}": "second@example.com",
      });
    });

    it("should handle multiple detection types", () => {
      const generator = createGeneratorWithFixedKey("cccccc");
      const detections: Detection[] = [
        { match: "test@example.com", type: "email" },
        { match: "555-1234", type: "phone" },
      ];

      const result = generator.generate(detections);

      expect(result.map).toEqual({
        "{{EMAIL_cccccc_1}}": "test@example.com",
        "{{PHONE_cccccc_1}}": "555-1234",
      });
    });

    it("should deduplicate identical matches", () => {
      const generator = createGeneratorWithFixedKey("dddddd");
      const detections: Detection[] = [
        { match: "test@example.com", type: "email" },
        { match: "test@example.com", type: "email" },
      ];

      const result = generator.generate(detections);

      expect(Object.keys(result.map)).toHaveLength(1);
      expect(result.map).toEqual({
        "{{EMAIL_dddddd_1}}": "test@example.com",
      });
    });

    it("should uppercase the type in placeholder", () => {
      const generator = createGeneratorWithFixedKey("eeeeee");
      const detections: Detection[] = [{ match: "test@example.com", type: "Email" }];

      const result = generator.generate(detections);

      expect(result.map).toHaveProperty("{{EMAIL_eeeeee_1}}");
    });

    it("should return empty map for no detections", () => {
      const generator = createGeneratorWithFixedKey("ffffff");
      const result = generator.generate([]);

      expect(result.map).toEqual({});
    });

    it("should generate unique keys for each call", () => {
      const generator = createPlaceholderGenerator();
      const detections: Detection[] = [{ match: "test@example.com", type: "email" }];

      const result1 = generator.generate(detections);
      const result2 = generator.generate(detections);

      expect(result1.key).not.toBe(result2.key);
    });
  });

  describe("replace", () => {
    it("should replace original values with placeholders", () => {
      const generator = createPlaceholderGenerator();
      const text = "Contact me at test@example.com";
      const map = { "{{EMAIL_abc123_1}}": "test@example.com" };

      const result = generator.replace(text, map);

      expect(result).toBe("Contact me at {{EMAIL_abc123_1}}");
    });

    it("should replace all occurrences of same value", () => {
      const generator = createPlaceholderGenerator();
      const text = "Email test@example.com or test@example.com";
      const map = { "{{EMAIL_abc123_1}}": "test@example.com" };

      const result = generator.replace(text, map);

      expect(result).toBe("Email {{EMAIL_abc123_1}} or {{EMAIL_abc123_1}}");
    });

    it("should handle multiple different placeholders", () => {
      const generator = createPlaceholderGenerator();
      const text = "Email first@example.com and second@example.com";
      const map = {
        "{{EMAIL_abc123_1}}": "first@example.com",
        "{{EMAIL_abc123_2}}": "second@example.com",
      };

      const result = generator.replace(text, map);

      expect(result).toBe("Email {{EMAIL_abc123_1}} and {{EMAIL_abc123_2}}");
    });

    it("should return original text when map is empty", () => {
      const generator = createPlaceholderGenerator();
      const text = "No placeholders here";

      const result = generator.replace(text, {});

      expect(result).toBe(text);
    });
  });

  describe("parse", () => {
    it("should parse placeholders and group by key", () => {
      const generator = createPlaceholderGenerator();
      const text = "Contact {{EMAIL_abc123_1}} or {{PHONE_abc123_1}}";

      const result = generator.parse(text);

      expect(result).toEqual({
        abc123: ["{{EMAIL_abc123_1}}", "{{PHONE_abc123_1}}"],
      });
    });

    it("should handle multiple keys", () => {
      const generator = createPlaceholderGenerator();
      const text = "{{EMAIL_abc123_1}} and {{EMAIL_xyz789_1}}";

      const result = generator.parse(text);

      expect(result).toEqual({
        abc123: ["{{EMAIL_abc123_1}}"],
        xyz789: ["{{EMAIL_xyz789_1}}"],
      });
    });

    it("should return empty object for text without placeholders", () => {
      const generator = createPlaceholderGenerator();
      const text = "Just regular text";

      const result = generator.parse(text);

      expect(result).toEqual({});
    });

    it("should handle multiple placeholders with same key", () => {
      const generator = createPlaceholderGenerator();
      const text = "{{EMAIL_abc123_1}} and {{EMAIL_abc123_2}}";

      const result = generator.parse(text);

      expect(result).toEqual({
        abc123: ["{{EMAIL_abc123_1}}", "{{EMAIL_abc123_2}}"],
      });
    });

    it("should handle placeholders with underscores in type", () => {
      const generator = createPlaceholderGenerator();
      const text = "{{API_KEY_abc123_1}}";

      const result = generator.parse(text);

      expect(result).toEqual({
        abc123: ["{{API_KEY_abc123_1}}"],
      });
    });
  });

  describe("isolation", () => {
    it("should create independent generator instances", () => {
      const generator1 = createPlaceholderGenerator();
      const generator2 = createPlaceholderGenerator();

      expect(generator1).not.toBe(generator2);
    });
  });
});
