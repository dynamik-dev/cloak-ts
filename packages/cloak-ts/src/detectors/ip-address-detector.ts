import { createPatternDetector } from "./pattern-detector.js";
import type { Detector } from "./detector-interface.js";

/**
 * Build a regex for IPv4 addresses in dotted-quad notation.
 *
 * Each octet matches 0-255:
 *   25[0-5]      -> 250-255
 *   2[0-4]\d     -> 200-249
 *   [01]?\d\d?   -> 0-199
 *
 * Word boundaries prevent matching inside longer numeric strings.
 */
const buildIpAddressPattern = (): RegExp => {
  const octet = "(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)";
  return new RegExp(`\\b${octet}\\.${octet}\\.${octet}\\.${octet}\\b`, "g");
};

/**
 * Create a detector for IPv4 addresses.
 *
 * Matches standard dotted-quad notation (e.g. 192.168.1.1) where each
 * octet is in the range 0-255. Does not detect IPv6 addresses.
 *
 * @returns A Detector that identifies IPv4 addresses in text
 */
const createIpAddressDetector = (): Detector =>
  createPatternDetector({
    pattern: buildIpAddressPattern(),
    type: "ip_address",
  });

export { createIpAddressDetector, buildIpAddressPattern };
