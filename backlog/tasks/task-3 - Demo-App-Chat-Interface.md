---
id: task-3
title: Demo App Chat Interface
status: To Do
assignee: []
created_date: '2026-01-07 16:30'
labels:
  - epic
  - demo
  - ui
dependencies: []
priority: high
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Build a demo application that visually demonstrates the cloak-ts library's functionality through a four-panel chat interface. The app shows the complete round-trip flow of text being cloaked, sent to an LLM, and uncloaked.

## Panel Layout (Left to Right)
1. **Input Panel** - User types their message here
2. **Cloaked Panel** - Real-time display of cloaked text with placeholder tokens
3. **LLM Response Panel** - Raw response from LLM with tokens still in place
4. **Uncloaked Panel** - Final uncloaked response showing the complete round-trip

## Purpose
This demo visualizes the entire cloak/uncloak process, making it easy to understand how sensitive data is protected during LLM interactions.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Four-panel vertical layout using Tailwind CSS
- [ ] #2 Input panel captures user text in real-time
- [ ] #3 Cloaked panel shows live transformation as user types
- [ ] #4 LLM integration sends cloaked text and displays raw response
- [ ] #5 Uncloaked panel shows final decoded response
- [ ] #6 Visual distinction between panels (borders, headers, colors)
- [ ] #7 Responsive design that works on various screen sizes
<!-- AC:END -->

---

## Subtasks

### Task 3.1 - Four-Panel Layout Component
**Status:** To Do
**Description:** Create the base layout component with four vertical panels using Tailwind CSS. Each panel should have a header, scrollable content area, and visual separation.

**Acceptance Criteria:**
- [ ] Flexbox/grid layout divides screen into 4 equal vertical sections
- [ ] Each panel has a header with title
- [ ] Panels have distinct visual styling (borders, background colors)
- [ ] Layout is responsive (stacks on mobile)

---

### Task 3.2 - Input Panel with Real-Time State
**Status:** To Do
**Description:** Implement the input panel with a textarea that captures user input and manages state for the entire flow.

**Acceptance Criteria:**
- [ ] Textarea for user input
- [ ] Real-time state updates on input change
- [ ] Send button to trigger LLM request
- [ ] Clear button to reset all panels

---

### Task 3.3 - Cloaked Preview Panel
**Status:** To Do
**Description:** Create the cloaked preview panel that shows the real-time transformation of user input through cloak-ts.

**Acceptance Criteria:**
- [ ] Displays cloaked output as user types
- [ ] Highlights placeholder tokens visually (e.g., different color/background)
- [ ] Updates in real-time with minimal latency
- [ ] Shows "empty" state when no input

---

### Task 3.4 - LLM Integration Service
**Status:** To Do
**Description:** Create a service layer to handle LLM API calls with the cloaked text.

**Acceptance Criteria:**
- [ ] Configurable LLM endpoint (environment variable)
- [ ] Sends cloaked text to LLM
- [ ] Returns raw response with tokens intact
- [ ] Error handling for API failures
- [ ] Loading state management

---

### Task 3.5 - LLM Response Panel
**Status:** To Do
**Description:** Display the raw LLM response with placeholder tokens still visible.

**Acceptance Criteria:**
- [ ] Shows raw LLM response text
- [ ] Placeholder tokens are visually highlighted
- [ ] Loading spinner during API call
- [ ] Error state display

---

### Task 3.6 - Uncloaked Response Panel
**Status:** Done
**Description:** Display the final uncloaked response after running through cloak-ts uncloak function.

**Acceptance Criteria:**
- [x] Shows fully uncloaked text
- [x] Original sensitive data is restored and highlighted
- [x] Clear visual indication this is the "final" output
- [x] Matches formatting of other panels

---

### Task 3.7 - End-to-End Testing & Polish
**Status:** To Do
**Description:** Test the complete flow and add polish/UX improvements.

**Acceptance Criteria:**
- [ ] Full round-trip works correctly
- [ ] Copy-to-clipboard buttons for each panel
- [ ] Keyboard shortcuts (Ctrl+Enter to send)
- [ ] Demo with sample sensitive data (emails, phone numbers, etc.)
