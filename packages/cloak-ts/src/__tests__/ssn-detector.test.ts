import { describe, expect, it } from "vitest";
import { createSsnDetector } from "../detectors/ssn-detector.js";

describe("createSsnDetector", () => {
  const detector = createSsnDetector();

  it("should detect a standard dashed SSN", () => {
    const result = detector.detect("SSN is 123-45-6789");

    expect(result).toEqual([{ match: "123-45-6789", type: "ssn" }]);
  });

  it("should detect a space-separated SSN", () => {
    const result = detector.detect("SSN is 123 45 6789");

    expect(result).toEqual([{ match: "123 45 6789", type: "ssn" }]);
  });

  it("should detect a compact SSN with no separators", () => {
    const result = detector.detect("SSN is 123456789");

    expect(result).toEqual([{ match: "123456789", type: "ssn" }]);
  });

  it("should detect multiple SSNs in one string", () => {
    const result = detector.detect(
      "First SSN: 123-45-6789, second SSN: 876-54-3210"
    );

    expect(result).toEqual([
      { match: "123-45-6789", type: "ssn" },
      { match: "876-54-3210", type: "ssn" },
    ]);
  });

  it("should detect SSNs in mixed separator formats", () => {
    const result = detector.detect(
      "Dashed 451-23-7890, spaced 278 55 4312, compact 321546789"
    );

    expect(result).toEqual([
      { match: "451-23-7890", type: "ssn" },
      { match: "278 55 4312", type: "ssn" },
      { match: "321546789", type: "ssn" },
    ]);
  });

  it("should NOT match SSN with area number 000", () => {
    const result = detector.detect("Invalid: 000-12-3456");

    expect(result).toEqual([]);
  });

  it("should NOT match SSN with area number 900-999", () => {
    const result = detector.detect("Invalid: 900-12-3456 and 999-12-3456");

    expect(result).toEqual([]);
  });

  it("should NOT match SSN with group number 00", () => {
    const result = detector.detect("Invalid: 123-00-6789");

    expect(result).toEqual([]);
  });

  it("should NOT match SSN with serial number 0000", () => {
    const result = detector.detect("Invalid: 123-45-0000");

    expect(result).toEqual([]);
  });

  it("should NOT match numbers embedded in longer digit strings", () => {
    const result = detector.detect("Account 12345678901234 is not an SSN");

    expect(result).toEqual([]);
  });

  it("should NOT match SSNs with mixed separators (dash and space)", () => {
    const result = detector.detect("Invalid: 123-45 6789");

    expect(result).toEqual([]);
  });

  it("should return detection type 'ssn'", () => {
    const result = detector.detect("SSN: 456-78-9012");

    expect(result).toHaveLength(1);
    expect(result[0]!.type).toBe("ssn");
  });

  it("should return empty array for text without SSNs", () => {
    const result = detector.detect("No sensitive data here!");

    expect(result).toEqual([]);
  });

  it("should detect SSN at the start of text", () => {
    const result = detector.detect("123-45-6789 is the SSN");

    expect(result).toEqual([{ match: "123-45-6789", type: "ssn" }]);
  });

  it("should detect SSN at the end of text", () => {
    const result = detector.detect("The SSN is 123-45-6789");

    expect(result).toEqual([{ match: "123-45-6789", type: "ssn" }]);
  });

  it("should create independent detector instances", () => {
    const detector1 = createSsnDetector();
    const detector2 = createSsnDetector();

    expect(detector1).not.toBe(detector2);
    expect(detector1.detect("123-45-6789")).toEqual(
      detector2.detect("123-45-6789")
    );
  });

  it("should detect SSN with area number at boundary 001", () => {
    const result = detector.detect("SSN: 001-01-0001");

    expect(result).toEqual([{ match: "001-01-0001", type: "ssn" }]);
  });

  it("should detect SSN with area number at boundary 899", () => {
    const result = detector.detect("SSN: 899-99-9999");

    expect(result).toEqual([{ match: "899-99-9999", type: "ssn" }]);
  });
});
