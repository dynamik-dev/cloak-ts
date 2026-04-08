---
id: task-6
title: LocalStorage Store Driver
status: Completed
assignee: []
created_date: '2026-01-08 00:00'
completed_date: '2026-01-08'
labels:
  - feature
  - stores
dependencies:
  - task-1
priority: medium
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Implement a localStorage store driver that implements the `Store` interface for browser-based persistence of cloaked data mappings.

This store will enable cloaking/uncloaking functionality to persist across page reloads and browser sessions in client-side applications.

## Reference
- Store interface: `packages/cloak-ts/src/stores/store-interface.ts`
- Reference implementation: `packages/cloak-ts/src/stores/array-store.ts`

## Implementation Details
- Create `createLocalStorageStore()` factory function
- Implement `put`, `get`, and `forget` methods using `window.localStorage`
- Use JSON serialization for storing `PlaceholderMap` objects
- Handle localStorage not being available (SSR/Node environments)
- Follow the same patterns as `createArrayStore`
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `createLocalStorageStore()` factory function returns a valid `Store` instance
- [x] #2 `put()` stores PlaceholderMap as JSON in localStorage
- [x] #3 `get()` retrieves and parses PlaceholderMap from localStorage, returns null if not found
- [x] #4 `forget()` removes the entry from localStorage
- [x] #5 Handles JSON parse errors gracefully (returns null)
- [x] #6 Export from stores index.ts
- [x] #7 100% test coverage with mocked localStorage
- [x] #8 Code reviewed by typescript-code-reviewer agent
<!-- AC:END -->
