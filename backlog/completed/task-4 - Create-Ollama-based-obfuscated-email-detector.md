---
id: task-4
title: Create Ollama-based obfuscated email detector
status: Done
assignee: []
created_date: '2026-01-07 18:09'
updated_date: '2026-01-08 15:04'
labels:
  - nlp
  - ollama
  - detector
  - pii
dependencies: []
priority: high
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Create a custom detector that uses a local Ollama model (qwen3:8b) as an NLP engine to identify obfuscated email addresses that evade traditional regex-based PII detection.

Background:
Users often intentionally obfuscate email addresses to bypass PII detection, using patterns like:
- "johndoe at example dot com"
- "john.doe [at] example [dot] com"
- "johndoe(at)example(dot)com"
- "john dot doe at example dot com"
- Spaced out: "j o h n @ e x a m p l e . c o m"
- Mixed obfuscation: "johndoe AT example DOT com"

The detector should leverage the qwen3:8b model running locally via Ollama to semantically understand these obfuscation patterns and extract the underlying email address.

Note: The current Detector interface uses synchronous detect(). This implementation will need to consider async patterns, potentially introducing an AsyncDetector type or updating the interface.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Detector implements the Detector interface pattern from detector-interface.ts
- [ ] #2 Uses Ollama API to communicate with local qwen3:8b model
- [ ] #3 Detects common obfuscation patterns (at/dot substitutions, spacing tricks, bracket variations)
- [ ] #4 Returns Detection[] with type 'email-obfuscated' for identified matches
- [ ] #5 Includes extracted/normalized email address in detection result
- [ ] #6 Graceful error handling when Ollama is unavailable
- [ ] #7 Unit tests with mocked Ollama responses achieving 100% coverage
- [ ] #8 Integration test demonstrating real Ollama model usage (can be skipped in CI)
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implementation considerations:
1. Ollama runs on localhost:11434 by default
2. May need to introduce AsyncDetector type since LLM calls are inherently async
3. Consider batching/caching strategies for performance
4. Prompt engineering will be critical for reliable extraction
5. Should handle cases where model returns false positives gracefully
<!-- SECTION:NOTES:END -->
