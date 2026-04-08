import { beforeEach, describe, expect, it } from "vitest";
import { createArrayStore } from "../index.js";
import type { Store } from "../index.js";

describe("createArrayStore", () => {
  let store: Store;

  beforeEach(() => {
    store = createArrayStore();
  });

  describe("put", () => {
    it("should store a mapping", () => {
      const map = { "{{EMAIL_abc123_1}}": "test@example.com" };
      store.put("cloak:abc123", map);

      expect(store.get("cloak:abc123")).toEqual(map);
    });

    it("should overwrite existing mapping with same key", () => {
      const map1 = { "{{EMAIL_abc123_1}}": "first@example.com" };
      const map2 = { "{{EMAIL_abc123_1}}": "second@example.com" };

      store.put("cloak:abc123", map1);
      store.put("cloak:abc123", map2);

      expect(store.get("cloak:abc123")).toEqual(map2);
    });

    it("should store a defensive copy of the mapping", () => {
      const originalMap: Record<string, string> = { "{{EMAIL_abc123_1}}": "test@example.com" };
      store.put("cloak:abc123", originalMap);

      originalMap["{{EMAIL_abc123_2}}"] = "modified@example.com";

      const retrieved = store.get("cloak:abc123");
      expect(retrieved).not.toHaveProperty("{{EMAIL_abc123_2}}");
    });

    it("should update inverse index when storing", () => {
      const map = { "{{EMAIL_abc123_1}}": "test@example.com" };
      store.put("cloak:abc123", map);

      expect(store.getPlaceholderForValue("test@example.com")).toBe("{{EMAIL_abc123_1}}");
    });

    it("should update inverse index when overwriting", () => {
      const map1 = { "{{EMAIL_abc123_1}}": "first@example.com" };
      const map2 = { "{{EMAIL_xyz789_1}}": "second@example.com" };

      store.put("cloak:abc123", map1);
      store.put("cloak:abc123", map2);

      // Old value should no longer be in inverse index
      expect(store.getPlaceholderForValue("first@example.com")).toBeNull();
      // New value should be in inverse index
      expect(store.getPlaceholderForValue("second@example.com")).toBe("{{EMAIL_xyz789_1}}");
    });

    it("should handle multiple values in a single map", () => {
      const map = {
        "{{EMAIL_abc123_1}}": "first@example.com",
        "{{EMAIL_abc123_2}}": "second@example.com",
      };
      store.put("cloak:abc123", map);

      expect(store.getPlaceholderForValue("first@example.com")).toBe("{{EMAIL_abc123_1}}");
      expect(store.getPlaceholderForValue("second@example.com")).toBe("{{EMAIL_abc123_2}}");
    });
  });

  describe("get", () => {
    it("should return null for non-existent key", () => {
      expect(store.get("cloak:nonexistent")).toBeNull();
    });

    it("should return a copy of the stored mapping", () => {
      const originalMap = { "{{EMAIL_abc123_1}}": "test@example.com" };
      store.put("cloak:abc123", originalMap);

      const retrieved = store.get("cloak:abc123");
      expect(retrieved).not.toBe(originalMap);
      expect(retrieved).toEqual(originalMap);
    });

    it("should return independent copies on multiple gets", () => {
      store.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });

      const retrieved1 = store.get("cloak:abc123");
      const retrieved2 = store.get("cloak:abc123");

      expect(retrieved1).not.toBe(retrieved2);
      expect(retrieved1).toEqual(retrieved2);
    });
  });

  describe("forget", () => {
    it("should remove a stored mapping", () => {
      store.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });
      store.forget("cloak:abc123");

      expect(store.get("cloak:abc123")).toBeNull();
    });

    it("should not throw when forgetting non-existent key", () => {
      expect(() => store.forget("cloak:nonexistent")).not.toThrow();
    });

    it("should only remove the specified key", () => {
      store.put("cloak:key1", { "{{EMAIL_key1_1}}": "first@example.com" });
      store.put("cloak:key2", { "{{EMAIL_key2_1}}": "second@example.com" });

      store.forget("cloak:key1");

      expect(store.get("cloak:key1")).toBeNull();
      expect(store.get("cloak:key2")).toEqual({ "{{EMAIL_key2_1}}": "second@example.com" });
    });

    it("should remove inverse index entries when forgetting", () => {
      store.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });

      expect(store.getPlaceholderForValue("test@example.com")).toBe("{{EMAIL_abc123_1}}");

      store.forget("cloak:abc123");

      expect(store.getPlaceholderForValue("test@example.com")).toBeNull();
    });

    it("should only remove inverse entries for the forgotten key", () => {
      store.put("cloak:key1", { "{{EMAIL_key1_1}}": "first@example.com" });
      store.put("cloak:key2", { "{{EMAIL_key2_1}}": "second@example.com" });

      store.forget("cloak:key1");

      expect(store.getPlaceholderForValue("first@example.com")).toBeNull();
      expect(store.getPlaceholderForValue("second@example.com")).toBe("{{EMAIL_key2_1}}");
    });

    it("should handle forgetting keys with multiple values", () => {
      store.put("cloak:abc123", {
        "{{EMAIL_abc123_1}}": "first@example.com",
        "{{EMAIL_abc123_2}}": "second@example.com",
      });

      store.forget("cloak:abc123");

      expect(store.getPlaceholderForValue("first@example.com")).toBeNull();
      expect(store.getPlaceholderForValue("second@example.com")).toBeNull();
    });
  });

  describe("getPlaceholderForValue", () => {
    it("should return null for unknown values", () => {
      expect(store.getPlaceholderForValue("unknown@example.com")).toBeNull();
    });

    it("should return the correct placeholder for a known value", () => {
      store.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });

      expect(store.getPlaceholderForValue("test@example.com")).toBe("{{EMAIL_abc123_1}}");
    });

    it("should return the most recent placeholder when value is updated", () => {
      store.put("cloak:key1", { "{{EMAIL_key1_1}}": "test@example.com" });
      store.put("cloak:key2", { "{{EMAIL_key2_1}}": "test@example.com" });

      // The second put should have the same value, so inverse index points to the latest
      expect(store.getPlaceholderForValue("test@example.com")).toBe("{{EMAIL_key2_1}}");
    });

    it("should distinguish between different values", () => {
      store.put("cloak:abc123", {
        "{{EMAIL_abc123_1}}": "first@example.com",
        "{{PHONE_abc123_1}}": "555-1234",
      });

      expect(store.getPlaceholderForValue("first@example.com")).toBe("{{EMAIL_abc123_1}}");
      expect(store.getPlaceholderForValue("555-1234")).toBe("{{PHONE_abc123_1}}");
    });

    it("should handle empty string values", () => {
      store.put("cloak:abc123", { "{{EMPTY_abc123_1}}": "" });

      expect(store.getPlaceholderForValue("")).toBe("{{EMPTY_abc123_1}}");
    });

    it("should handle values with special characters", () => {
      const specialValue = "test+special@example.com";
      store.put("cloak:abc123", { "{{EMAIL_abc123_1}}": specialValue });

      expect(store.getPlaceholderForValue(specialValue)).toBe("{{EMAIL_abc123_1}}");
    });

    it("should handle unicode values", () => {
      const unicodeValue = "test@example.com";
      store.put("cloak:abc123", { "{{EMAIL_abc123_1}}": unicodeValue });

      expect(store.getPlaceholderForValue(unicodeValue)).toBe("{{EMAIL_abc123_1}}");
    });
  });

  describe("isolation", () => {
    it("should create independent stores", () => {
      const store1 = createArrayStore();
      const store2 = createArrayStore();

      store1.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });

      expect(store1.get("cloak:abc123")).not.toBeNull();
      expect(store2.get("cloak:abc123")).toBeNull();
    });

    it("should have independent inverse indexes", () => {
      const store1 = createArrayStore();
      const store2 = createArrayStore();

      store1.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });

      expect(store1.getPlaceholderForValue("test@example.com")).toBe("{{EMAIL_abc123_1}}");
      expect(store2.getPlaceholderForValue("test@example.com")).toBeNull();
    });
  });

  describe("edge cases", () => {
    it("should handle rapid successive puts with same value", () => {
      store.put("cloak:key1", { "{{EMAIL_key1_1}}": "test@example.com" });
      store.put("cloak:key2", { "{{EMAIL_key2_1}}": "test@example.com" });
      store.put("cloak:key3", { "{{EMAIL_key3_1}}": "test@example.com" });

      // Last one wins in the inverse index
      expect(store.getPlaceholderForValue("test@example.com")).toBe("{{EMAIL_key3_1}}");

      // But all forward mappings should still exist
      expect(store.get("cloak:key1")).toEqual({ "{{EMAIL_key1_1}}": "test@example.com" });
      expect(store.get("cloak:key2")).toEqual({ "{{EMAIL_key2_1}}": "test@example.com" });
      expect(store.get("cloak:key3")).toEqual({ "{{EMAIL_key3_1}}": "test@example.com" });
    });

    it("should handle large number of entries", () => {
      const entries: Record<string, string> = {};
      for (let i = 0; i < 1000; i++) {
        entries[`{{EMAIL_abc123_${i}}}`] = `user${i}@example.com`;
      }

      store.put("cloak:abc123", entries);

      // Spot check some values
      expect(store.getPlaceholderForValue("user0@example.com")).toBe("{{EMAIL_abc123_0}}");
      expect(store.getPlaceholderForValue("user500@example.com")).toBe("{{EMAIL_abc123_500}}");
      expect(store.getPlaceholderForValue("user999@example.com")).toBe("{{EMAIL_abc123_999}}");
    });

    it("should handle put with empty map", () => {
      store.put("cloak:abc123", {});

      expect(store.get("cloak:abc123")).toEqual({});
    });

    it("should clean up inverse index when overwriting with empty map", () => {
      store.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });
      expect(store.getPlaceholderForValue("test@example.com")).toBe("{{EMAIL_abc123_1}}");

      store.put("cloak:abc123", {});
      expect(store.getPlaceholderForValue("test@example.com")).toBeNull();
    });
  });
});
