import { z } from "zod";

/**
 * Schema for the placeholder-to-value mapping stored by the store.
 * Keys are placeholder strings, values are the original sensitive data.
 */
const PlaceholderMapSchema = z.record(z.string(), z.string());
type PlaceholderMap = z.infer<typeof PlaceholderMapSchema>;

/**
 * Schema for the value-to-placeholder inverse index.
 * Keys are original values (or their hashes), values are placeholder strings.
 */
const InverseIndexSchema = z.record(z.string(), z.string());
type InverseIndex = z.infer<typeof InverseIndexSchema>;

/**
 * Type definition for storage backends that persist cloaked data mappings.
 *
 * Implementations should handle the persistence of placeholder-to-original-value
 * mappings, enabling uncloaking of previously cloaked text.
 *
 * The store also maintains an inverse index for O(1) lookups of existing
 * placeholders by value, enabling stable placeholder assignment across
 * multiple cloak operations on the same value.
 */
type Store = {
  /**
   * Store a mapping of placeholders to original values.
   * This also updates the inverse index for value-to-placeholder lookups.
   *
   * @param key - The unique storage key (typically prefixed with "cloak:")
   * @param map - Placeholder to original value mapping
   */
  put: (key: string, map: PlaceholderMap) => void;

  /**
   * Retrieve a mapping by key.
   *
   * @param key - The storage key
   * @returns The mapping or null if not found
   */
  get: (key: string) => PlaceholderMap | null;

  /**
   * Remove a mapping by key.
   * This also removes corresponding entries from the inverse index.
   *
   * @param key - The storage key
   */
  forget: (key: string) => void;

  /**
   * Look up an existing placeholder for a given value.
   * This enables stable placeholder assignment where the same value
   * always receives the same placeholder across multiple cloak operations.
   *
   * @param value - The original sensitive data value to look up
   * @returns The existing placeholder string, or null if not found
   */
  getPlaceholderForValue: (value: string) => string | null;
};

export { PlaceholderMapSchema, InverseIndexSchema };
export type { PlaceholderMap, InverseIndex, Store };
