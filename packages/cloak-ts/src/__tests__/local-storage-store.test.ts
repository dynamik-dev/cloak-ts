import { beforeEach, describe, expect, it, vi } from "vitest";
import { createLocalStorageStore } from "../index.js";
import type { Store } from "../index.js";
import {
  INVERSE_INDEX_KEY,
  getLocalStorage,
  hashValue,
} from "../stores/local-storage-store.js";

/**
 * Creates a mock Storage implementation for testing.
 */
const createMockStorage = (): Storage => {
  const data = new Map<string, string>();

  return {
    get length(): number {
      return data.size;
    },
    clear: vi.fn(() => {
      data.clear();
    }),
    getItem: vi.fn((key: string): string | null => {
      return data.get(key) ?? null;
    }),
    key: vi.fn((index: number): string | null => {
      const keys = Array.from(data.keys());
      return keys[index] ?? null;
    }),
    removeItem: vi.fn((key: string): void => {
      data.delete(key);
    }),
    setItem: vi.fn((key: string, value: string): void => {
      data.set(key, value);
    }),
  };
};

describe("createLocalStorageStore", () => {
  let mockStorage: Storage;
  let store: Store;

  beforeEach(() => {
    mockStorage = createMockStorage();
    store = createLocalStorageStore({ storage: mockStorage });
  });

  describe("put", () => {
    it("should store a mapping as JSON", () => {
      const map = { "{{EMAIL_abc123_1}}": "test@example.com" };
      store.put("cloak:abc123", map);

      expect(mockStorage.setItem).toHaveBeenCalledWith("cloak:abc123", JSON.stringify(map));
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

    it("should handle storage errors gracefully", () => {
      const failingStorage = createMockStorage();
      vi.mocked(failingStorage.setItem).mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });

      const failingStore = createLocalStorageStore({ storage: failingStorage });

      expect(() => {
        failingStore.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });
      }).not.toThrow();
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

    it("should store inverse index in localStorage", () => {
      const map = { "{{EMAIL_abc123_1}}": "test@example.com" };
      store.put("cloak:abc123", map);

      // Verify inverse index was stored
      expect(mockStorage.setItem).toHaveBeenCalledWith(INVERSE_INDEX_KEY, expect.any(String));
    });
  });

  describe("get", () => {
    it("should return null for non-existent key", () => {
      expect(store.get("cloak:nonexistent")).toBeNull();
    });

    it("should deserialize and return stored mapping", () => {
      const map = { "{{EMAIL_abc123_1}}": "test@example.com" };
      store.put("cloak:abc123", map);

      expect(store.get("cloak:abc123")).toEqual(map);
    });

    it("should return a defensive copy of the stored mapping", () => {
      const originalMap = { "{{EMAIL_abc123_1}}": "test@example.com" };
      store.put("cloak:abc123", originalMap);

      const retrieved = store.get("cloak:abc123");
      expect(retrieved).toEqual(originalMap);

      // Modifying retrieved should not affect stored value
      if (retrieved !== null) {
        retrieved["{{EMAIL_abc123_2}}"] = "new@example.com";
      }

      const secondRetrieved = store.get("cloak:abc123");
      expect(secondRetrieved).not.toHaveProperty("{{EMAIL_abc123_2}}");
    });

    it("should return independent copies on multiple gets", () => {
      store.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });

      const retrieved1 = store.get("cloak:abc123");
      const retrieved2 = store.get("cloak:abc123");

      expect(retrieved1).not.toBe(retrieved2);
      expect(retrieved1).toEqual(retrieved2);
    });

    it("should return null for invalid JSON", () => {
      mockStorage.setItem("cloak:invalid", "not valid json {{{");

      expect(store.get("cloak:invalid")).toBeNull();
    });

    it("should return null for JSON that does not match PlaceholderMap schema", () => {
      // PlaceholderMap expects Record<string, string>, not an array
      mockStorage.setItem("cloak:invalid-schema", JSON.stringify(["array", "data"]));

      expect(store.get("cloak:invalid-schema")).toBeNull();
    });

    it("should return null for JSON with non-string values", () => {
      mockStorage.setItem("cloak:non-string", JSON.stringify({ key: 123 }));

      expect(store.get("cloak:non-string")).toBeNull();
    });

    it("should handle getItem errors gracefully", () => {
      const failingStorage = createMockStorage();
      vi.mocked(failingStorage.getItem).mockImplementation(() => {
        throw new Error("SecurityError");
      });

      const failingStore = createLocalStorageStore({ storage: failingStorage });

      expect(failingStore.get("cloak:abc123")).toBeNull();
    });
  });

  describe("forget", () => {
    it("should remove a stored mapping", () => {
      store.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });
      store.forget("cloak:abc123");

      expect(store.get("cloak:abc123")).toBeNull();
      expect(mockStorage.removeItem).toHaveBeenCalledWith("cloak:abc123");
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

    it("should handle removeItem errors gracefully", () => {
      const failingStorage = createMockStorage();
      vi.mocked(failingStorage.removeItem).mockImplementation(() => {
        throw new Error("SecurityError");
      });

      const failingStore = createLocalStorageStore({ storage: failingStorage });

      expect(() => {
        failingStore.forget("cloak:abc123");
      }).not.toThrow();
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

    it("should handle corrupted inverse index gracefully", () => {
      mockStorage.setItem(INVERSE_INDEX_KEY, "not valid json");

      expect(store.getPlaceholderForValue("test@example.com")).toBeNull();
    });

    it("should handle inverse index with invalid entry format", () => {
      const hashedValue = hashValue("test@example.com");
      mockStorage.setItem(
        INVERSE_INDEX_KEY,
        JSON.stringify({
          [hashedValue]: "not a valid entry object",
        })
      );

      expect(store.getPlaceholderForValue("test@example.com")).toBeNull();
    });

    it("should return null for hash collision with different value", () => {
      // Manually set up an inverse index entry with a different value
      const hashedValue = hashValue("test@example.com");
      mockStorage.setItem(
        INVERSE_INDEX_KEY,
        JSON.stringify({
          [hashedValue]: JSON.stringify({
            placeholder: "{{EMAIL_abc123_1}}",
            value: "different@example.com", // Different value
          }),
        })
      );

      // Should return null because the stored value doesn't match
      expect(store.getPlaceholderForValue("test@example.com")).toBeNull();
    });
  });

  describe("when localStorage is not available", () => {
    it("should create a no-op store when getLocalStorage returns null", () => {
      // In Node.js test environment, window is undefined
      // The store should work as a no-op store
      const store = createLocalStorageStore();

      // put should not throw
      expect(() => store.put("key", { placeholder: "value" })).not.toThrow();

      // get should return null
      expect(store.get("key")).toBeNull();

      // forget should not throw
      expect(() => store.forget("key")).not.toThrow();

      // getPlaceholderForValue should return null
      expect(store.getPlaceholderForValue("value")).toBeNull();
    });
  });

  describe("isolation", () => {
    it("should share storage between stores using same storage instance", () => {
      const store1 = createLocalStorageStore({ storage: mockStorage });
      const store2 = createLocalStorageStore({ storage: mockStorage });

      store1.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });

      expect(store2.get("cloak:abc123")).toEqual({ "{{EMAIL_abc123_1}}": "test@example.com" });
    });

    it("should share inverse index between stores using same storage instance", () => {
      const store1 = createLocalStorageStore({ storage: mockStorage });
      const store2 = createLocalStorageStore({ storage: mockStorage });

      store1.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });

      expect(store2.getPlaceholderForValue("test@example.com")).toBe("{{EMAIL_abc123_1}}");
    });

    it("should isolate stores using different storage instances", () => {
      const mockStorage1 = createMockStorage();
      const mockStorage2 = createMockStorage();

      const store1 = createLocalStorageStore({ storage: mockStorage1 });
      const store2 = createLocalStorageStore({ storage: mockStorage2 });

      store1.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });

      expect(store1.get("cloak:abc123")).not.toBeNull();
      expect(store2.get("cloak:abc123")).toBeNull();
    });

    it("should isolate inverse indexes using different storage instances", () => {
      const mockStorage1 = createMockStorage();
      const mockStorage2 = createMockStorage();

      const store1 = createLocalStorageStore({ storage: mockStorage1 });
      const store2 = createLocalStorageStore({ storage: mockStorage2 });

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

    it("should handle getItem throwing when reading existing entry during put", () => {
      const failingStorage = createMockStorage();
      vi.mocked(failingStorage.getItem).mockImplementation(() => {
        throw new Error("Storage read error");
      });

      const failingStore = createLocalStorageStore({ storage: failingStorage });

      // getItem throws at line 175 (reading existing entry), caught by outer try/catch
      expect(() => {
        failingStore.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });
      }).not.toThrow();
    });

    it("should handle setItem throwing when saving inverse index", () => {
      const failingStorage = createMockStorage();
      let setItemCallCount = 0;
      vi.mocked(failingStorage.setItem).mockImplementation((key: string, value: string) => {
        setItemCallCount++;
        // Let the first setItem succeed (the main map), but fail the second (inverse index)
        if (setItemCallCount === 2) {
          throw new Error("QuotaExceededError");
        }
        // For the first call, actually set the item
        if (setItemCallCount === 1) {
          const map = new Map<string, string>();
          map.set(key, value);
          vi.mocked(failingStorage.getItem).mockImplementation((k: string) => map.get(k) ?? null);
        }
      });

      const failingStore = createLocalStorageStore({ storage: failingStorage });

      // Should not throw even if saving inverse index fails
      expect(() => {
        failingStore.put("cloak:abc123", { "{{EMAIL_abc123_1}}": "test@example.com" });
      }).not.toThrow();
    });

    it("should handle getItem throwing during forget cleanup", () => {
      const failingStorage = createMockStorage();
      vi.mocked(failingStorage.getItem).mockImplementation(() => {
        throw new Error("Storage error");
      });

      const failingStore = createLocalStorageStore({ storage: failingStorage });

      // Should not throw even if getItem fails during forget cleanup
      expect(() => {
        failingStore.forget("cloak:abc123");
      }).not.toThrow();
    });
  });
});

describe("createLocalStorageStore without storage option", () => {
  it("should handle missing window gracefully", () => {
    // In Node.js test environment, window is not defined
    // The store should work as a no-op store
    const store = createLocalStorageStore();

    // These should not throw
    expect(() => store.put("key", { placeholder: "value" })).not.toThrow();
    expect(store.get("key")).toBeNull();
    expect(() => store.forget("key")).not.toThrow();
    expect(store.getPlaceholderForValue("value")).toBeNull();
  });
});

describe("getLocalStorage", () => {
  it("should return null when windowObj is undefined", () => {
    expect(getLocalStorage(undefined)).toBeNull();
  });

  it("should return localStorage when windowObj has localStorage", () => {
    const mockStorage = createMockStorage();
    const mockWindow = {
      localStorage: mockStorage,
    } as unknown as Window & typeof globalThis;

    expect(getLocalStorage(mockWindow)).toBe(mockStorage);
  });

  it("should return null when localStorage access throws", () => {
    // Simulate sandboxed iframe where localStorage access throws
    const mockWindow = {
      get localStorage(): Storage {
        throw new Error("SecurityError: localStorage access denied");
      },
    } as unknown as Window & typeof globalThis;

    expect(getLocalStorage(mockWindow)).toBeNull();
  });
});

describe("hashValue", () => {
  it("should return consistent hashes for the same value", () => {
    const value = "test@example.com";
    expect(hashValue(value)).toBe(hashValue(value));
  });

  it("should return different hashes for different values", () => {
    expect(hashValue("first@example.com")).not.toBe(hashValue("second@example.com"));
  });

  it("should handle empty strings", () => {
    expect(hashValue("")).toBeDefined();
    expect(typeof hashValue("")).toBe("string");
  });

  it("should handle unicode characters", () => {
    expect(hashValue("user@example.com")).toBeDefined();
    expect(typeof hashValue("user@example.com")).toBe("string");
  });

  it("should handle long strings", () => {
    const longString = "a".repeat(10000);
    expect(hashValue(longString)).toBeDefined();
    expect(typeof hashValue(longString)).toBe("string");
  });
});
