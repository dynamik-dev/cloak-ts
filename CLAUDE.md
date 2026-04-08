# Claude Code Instructions

## Coding Rules

- All code must be implemented in TypeScript.
- All implementations must follow best practices for TypeScript development.
- All types must be Zod schemas to ensure type safety and validation.
- All implementations must be testable and follow ephemeral state patterns.
- All architectural decisions must be consistent with the overall design of the project.
- All code must be reviewed by the `typescript-code-reviewer` agent.
- No classes are allowed; use functional programming patterns instead.
- Use module exports instead of default exports for all functions and variables.
- All library code must have 100% test coverage.
- All UI in the apps folder must use Tailwind CSS for styling.


exports should be done like:
```typescript
const myFunction = () => {
  // implementation
};

export { myFunction };
```

not:
```typescript 
export default function myFunction() {
  // implementation
}
```


## Backlog Task Implementation Workflow

When implementing backlog tickets, follow this mandatory workflow:

### 1. Implementation Phase
All backlog ticket tasks **must** be implemented using the `typescript-architect` agent. This ensures:
- Proper TypeScript best practices
- Type-safe implementations with Zod validation
- Testable, ephemeral state patterns
- Consistent architectural decisions

### 2. Code Review Phase
After completing each backlog ticket implementation, **must** request a code review from the `typescript-code-reviewer` agent. This ensures:
- Critical issues are identified before merging
- Code quality standards are maintained
- Security and architectural concerns are addressed
- Pragmatic feedback distinguishes between must-fix and nice-to-have improvements

## Workflow Summary

```
1. Pick up backlog ticket
2. Use typescript-architect agent to implement
3. Use typescript-code-reviewer agent to review
4. Address any critical feedback
5. Mark ticket as complete
```
