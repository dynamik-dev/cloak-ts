import { describe, expect, it } from "vitest";
import { createIpAddressDetector } from "../detectors/ip-address-detector.js";

describe("createIpAddressDetector", () => {
  const detector = createIpAddressDetector();

  it("should detect a standard private IPv4 address", () => {
    const result = detector.detect("Server at 192.168.1.1");

    expect(result).toEqual([{ match: "192.168.1.1", type: "ip_address" }]);
  });

  it("should detect a class A private address", () => {
    const result = detector.detect("Gateway: 10.0.0.1");

    expect(result).toEqual([{ match: "10.0.0.1", type: "ip_address" }]);
  });

  it("should detect the broadcast address 255.255.255.255", () => {
    const result = detector.detect("Broadcast to 255.255.255.255");

    expect(result).toEqual([
      { match: "255.255.255.255", type: "ip_address" },
    ]);
  });

  it("should detect 0.0.0.0", () => {
    const result = detector.detect("Listening on 0.0.0.0");

    expect(result).toEqual([{ match: "0.0.0.0", type: "ip_address" }]);
  });

  it("should detect multiple IPs in one string", () => {
    const result = detector.detect(
      "Source 192.168.1.1 connected to destination 10.0.0.5"
    );

    expect(result).toEqual([
      { match: "192.168.1.1", type: "ip_address" },
      { match: "10.0.0.5", type: "ip_address" },
    ]);
  });

  it("should NOT match octets greater than 255", () => {
    const result = detector.detect("Invalid: 256.1.1.1");

    expect(result).toEqual([]);
  });

  it("should NOT match when any octet exceeds 255", () => {
    const result = detector.detect(
      "Invalid: 1.256.1.1 and 1.1.256.1 and 1.1.1.256"
    );

    expect(result).toEqual([]);
  });

  it("should NOT match partial IPs with fewer than 4 octets", () => {
    const result = detector.detect("Partial: 192.168.1");

    expect(result).toEqual([]);
  });

  it("should NOT match IPs embedded in longer number strings", () => {
    // Word boundary should prevent matching inside version-like strings
    const result = detector.detect("Version 1234.168.1.1 is not an IP");

    expect(result).toEqual([]);
  });

  it("should return detection type 'ip_address'", () => {
    const result = detector.detect("IP: 8.8.8.8");

    expect(result).toHaveLength(1);
    expect(result[0]!.type).toBe("ip_address");
  });

  it("should return empty array for text without IPs", () => {
    const result = detector.detect("No IP addresses in this text.");

    expect(result).toEqual([]);
  });

  it("should detect IP at the start of text", () => {
    const result = detector.detect("192.168.0.1 is the gateway");

    expect(result).toEqual([{ match: "192.168.0.1", type: "ip_address" }]);
  });

  it("should detect IP at the end of text", () => {
    const result = detector.detect("The DNS server is 8.8.4.4");

    expect(result).toEqual([{ match: "8.8.4.4", type: "ip_address" }]);
  });

  it("should detect common public DNS addresses", () => {
    const result = detector.detect("Use 8.8.8.8 or 1.1.1.1 for DNS");

    expect(result).toEqual([
      { match: "8.8.8.8", type: "ip_address" },
      { match: "1.1.1.1", type: "ip_address" },
    ]);
  });

  it("should detect documentation range IPs", () => {
    const result = detector.detect(
      "Example IPs: 203.0.113.42 and 198.51.100.7"
    );

    expect(result).toEqual([
      { match: "203.0.113.42", type: "ip_address" },
      { match: "198.51.100.7", type: "ip_address" },
    ]);
  });

  it("should create independent detector instances", () => {
    const detector1 = createIpAddressDetector();
    const detector2 = createIpAddressDetector();

    expect(detector1).not.toBe(detector2);
    expect(detector1.detect("192.168.1.1")).toEqual(
      detector2.detect("192.168.1.1")
    );
  });
});
