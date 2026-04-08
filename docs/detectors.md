# Detectors

Detectors scan text and return an array of matches with their type labels. cloak-ts includes three built-in detectors and a factory for creating custom ones.

## Built-in detectors

All three are active by default when no detectors are explicitly configured.

### Email

Detects standard email addresses.

```typescript
import { createEmailDetector } from "@repo/cloak-ts";

const detector = createEmailDetector();
detector.detect("Contact alice@acme.com");
// => [{ match: "alice@acme.com", type: "email" }]
```

### SSN

Detects US Social Security Numbers in three formats:

- Dashed: `123-45-6789`
- Spaced: `123 45 6789`
- Compact: `123456789`

Enforces SSA validity rules (area 001-899, group 01-99, serial 0001-9999).

```typescript
import { createSsnDetector } from "@repo/cloak-ts";

const detector = createSsnDetector();
detector.detect("SSN: 451-23-7890");
// => [{ match: "451-23-7890", type: "ssn" }]
```

### IP address

Detects IPv4 addresses (dotted-quad, each octet 0-255).

```typescript
import { createIpAddressDetector } from "@repo/cloak-ts";

const detector = createIpAddressDetector();
detector.detect("Login from 192.168.1.1");
// => [{ match: "192.168.1.1", type: "ip_address" }]
```

## Custom detectors

Use `createPatternDetector()` to create a detector from any regex:

```typescript
import { createPatternDetector } from "@repo/cloak-ts";

const phoneDetector = createPatternDetector({
  type: "phone",
  pattern: /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g,
});

phoneDetector.detect("Call 555-867-5309");
// => [{ match: "555-867-5309", type: "phone" }]
```

The `pattern` must have the global flag (`/g`).

## Using custom detectors with Cloak

Override the defaults by passing detectors to `.withDetectors()`:

```typescript
import {
  makeCloak,
  createArrayStore,
  createEmailDetector,
  createPatternDetector,
} from "@repo/cloak-ts";

const phoneDetector = createPatternDetector({
  type: "phone",
  pattern: /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g,
});

const c = makeCloak(createArrayStore());
c.withDetectors([createEmailDetector(), phoneDetector]);

// Now detects emails and phone numbers, but NOT SSNs or IPs
const cloaked = c.cloak("Call 555-867-5309 or email alice@acme.com");
```

You can also pass detectors per-call:

```typescript
const cloaked = c.cloak("SSN 451-23-7890", [createSsnDetector()]);
```

## Detection filters

Filters let you exclude certain detections after detection but before cloaking:

```typescript
const c = makeCloak(createArrayStore());

// Only cloak emails from specific domains
c.filter((detection) => {
  if (detection.type === "email") {
    return detection.match.endsWith("@acme.com");
  }
  return true;
});
```

Multiple filters can be chained — all must return `true` for a detection to be cloaked.

## Detector interface

To build a fully custom detector (not regex-based), implement the `Detector` type:

```typescript
import type { Detection, Detector } from "@repo/cloak-ts";

const myDetector: Detector = {
  detect: (text: string): Detection[] => {
    // Your detection logic here
    return [{ match: "sensitive-value", type: "my_type" }];
  },
};
```
