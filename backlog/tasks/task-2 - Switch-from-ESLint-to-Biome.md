---
id: task-2
title: Switch from ESLint to Biome
status: Done
assignee: []
created_date: '2026-01-07 15:54'
labels:
  - tooling
  - dx
dependencies: []
priority: medium
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Replace ESLint with Biome for linting and formatting across the monorepo.

Biome is a fast, all-in-one toolchain that combines linting and formatting, replacing both ESLint and Prettier with a single tool written in Rust.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Remove ESLint configuration and dependencies from all packages
- [ ] #2 Install and configure Biome at the monorepo root
- [ ] #3 Update package.json scripts to use Biome commands
- [ ] #4 Ensure all existing code passes Biome linting
- [ ] #5 Update CI/CD pipelines if applicable
<!-- AC:END -->
