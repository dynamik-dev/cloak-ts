---
id: task-7
title: Stable Placeholder ID Assignment
status: Open
assignee: []
created_date: '2026-01-08 00:00'
labels:
  - feature
  - core
  - stores
dependencies:
  - task-1
  - task-6
priority: high
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Implement stable placeholder ID assignment so that the same sensitive value always receives the same placeholder ID within a session/storage context.

Currently, each call to `cloak()` generates a new random key, causing the same value (e.g., "chris@arter.dev") to receive different placeholder IDs on each keystroke. This causes issues with:
- Real-time input cloaking (IDs change as user types)
- Concurrent messages in ongoing conversations
- Inconsistent placeholder references across multiple cloak operations

The solution requires:
1. **Inverse mapping**: Store a `value → placeholder` index alongside the existing `placeholder → value` mapping
2. **Lookup-first logic**: Before generating a new placeholder, check if the value already exists in storage
3. **Fast lookups**: Trade space complexity for time complexity by maintaining duplicate inverse maps

## Reference
- Store interface: `packages/cloak-ts/src/stores/store-interface.ts`
- Array store: `packages/cloak-ts/src/stores/array-store.ts`
- Placeholder generator: `packages/cloak-ts/src/placeholder-generator/default-placeholder-generator.ts`
- Cloak implementation: `packages/cloak-ts/src/cloak.ts`

## Implementation Details

### Store Interface Changes
Extend the `Store` interface with inverse index operations:
- `putWithIndex(key: string, map: PlaceholderMap): void` - stores both forward and inverse mappings
- `getPlaceholderForValue(value: string): string | null` - fast reverse lookup
- Or alternatively, add separate index methods that work alongside existing put/get

### Array Store Changes
- Maintain an internal `Map<string, string>` for value → placeholder lookups
- Update on every `put()` operation
- Clear inverse entries on `forget()`

### LocalStorage Store Changes (task-6 dependency)
- Store inverse index as separate localStorage key (e.g., `cloak:index:{value-hash}`)
- Or store as a single serialized inverse map
- Handle synchronization between forward and inverse maps

### Cloak/Placeholder Generator Changes
- Before generating a new placeholder, query the store for existing mapping
- If found, reuse the existing placeholder
- If not found, generate new and store both mappings

### Example Behavior
```
User types: "chris@arter.dev"
  → Store lookup: no existing placeholder
  → Generate: EMAIL_abc123_1
  → Store forward: EMAIL_abc123_1 → chris@arter.dev
  → Store inverse: chris@arter.dev → EMAIL_abc123_1

User backspaces, types: "chris@arter.dev" again
  → Store lookup: found EMAIL_abc123_1
  → Reuse: EMAIL_abc123_1 (no new generation)
```
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Store interface extended with inverse lookup capability
- [ ] #2 `createArrayStore()` maintains inverse map internally
- [ ] #3 `createLocalStorageStore()` maintains inverse map in localStorage
- [ ] #4 `getPlaceholderForValue(value)` returns existing placeholder or null in O(1) time
- [ ] #5 Cloak checks for existing placeholder before generating new one
- [ ] #6 Same value always receives same placeholder ID within storage context
- [ ] #7 `forget()` cleans up both forward and inverse mappings
- [ ] #8 Inverse map entries are properly namespaced to avoid collisions
- [ ] #9 100% test coverage for all new store methods
- [ ] #10 100% test coverage for placeholder stability behavior
- [ ] #11 Integration tests verifying keystroke stability scenario
- [ ] #12 Code reviewed by typescript-code-reviewer agent
<!-- AC:END -->

## Test Scenarios
- Type value, backspace, retype same value → same placeholder
- Type value A, type value B, retype value A → A keeps original placeholder
- Multiple detection types (EMAIL, PHONE) maintain separate stable IDs
- forget() properly clears inverse mappings
- localStorage store survives page reload with stable IDs
- Concurrent cloak operations on same value return consistent placeholder
