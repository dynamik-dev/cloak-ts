import { describe, expect, it } from "vitest";
import { stripThinkingTags } from "../text-utils.js";

describe("stripThinkingTags", () => {
  it("should return content unchanged when no think tags present", () => {
    expect(stripThinkingTags("Hello, world!")).toBe("Hello, world!");
  });

  it("should strip a single think block", () => {
    expect(stripThinkingTags("<think>reasoning here</think>Answer")).toBe("Answer");
  });

  it("should strip multiple think blocks", () => {
    const input = "<think>first thought</think>Part 1 <think>second thought</think>Part 2";
    expect(stripThinkingTags(input)).toBe("Part 1 Part 2");
  });

  it("should handle multiline content inside think tags", () => {
    const input = "<think>\nline 1\nline 2\nline 3\n</think>Final answer";
    expect(stripThinkingTags(input)).toBe("Final answer");
  });

  it("should trim leading whitespace after stripping", () => {
    expect(stripThinkingTags("<think>reasoning</think>  Answer")).toBe("Answer");
  });

  it("should trim trailing whitespace after stripping", () => {
    expect(stripThinkingTags("Answer  <think>reasoning</think>  ")).toBe("Answer");
  });

  it("should return empty string when content is only think tags", () => {
    expect(stripThinkingTags("<think>everything is reasoning</think>")).toBe("");
  });

  it("should return empty string for empty input", () => {
    expect(stripThinkingTags("")).toBe("");
  });

  it("should handle think tags with no content between them", () => {
    expect(stripThinkingTags("<think></think>Answer")).toBe("Answer");
  });
});
