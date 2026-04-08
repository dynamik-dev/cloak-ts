---
id: task-1
title: Core Cloak/Uncloak Functionality
status: Done
assignee: []
created_date: '2026-01-07 15:22'
labels:
  - epic
dependencies: []
priority: high
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Port the core cloak-php library to TypeScript. This epic covers the foundational functionality needed to redact sensitive data from strings and reveal them later using placeholder tokens.

## Reference Implementation
The PHP implementation is located in `/cloak-php` and serves as the reference for this TypeScript port.

## Scope
- Core Cloak class with `cloak()` and `uncloak()` methods
- Placeholder generation system (`{{TYPE_KEY_INDEX}}` format)
- Storage abstraction layer (StoreInterface)
- In-memory ArrayStore implementation
- Helper functions (`cloak()`, `uncloak()`)
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Cloak class can redact sensitive data using provided detectors
- [ ] #2 Uncloak method restores original text from placeholders
- [ ] #3 Placeholder format matches PHP implementation ({{TYPE_KEY_INDEX}})
- [ ] #4 ArrayStore provides in-memory storage
- [ ] #5 Helper functions cloak() and uncloak() work as convenience methods
- [ ] #6 All core tests pass
<!-- AC:END -->
