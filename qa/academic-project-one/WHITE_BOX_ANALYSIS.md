# White-Box Analysis — LanguageService.pick()

## Selected function
Source: `src/app/core/i18n/language.service.ts`

```ts
pick(text: LocalizedText | null | undefined): string {
  if (!text) return '';
  return text[this.lang()] || text.en;
}
```

This function is deterministic, has no database or network dependency, and has three feasible control-flow paths.

## Control-flow graph

```mermaid
flowchart TD
  A([Entry]) --> B{text is present?}
  B -- No --> C[Return empty string]
  B -- Yes --> D{Active translation is truthy?}
  D -- Yes --> E[Return active translation]
  D -- No --> F[Return English fallback]
  C --> G([Exit])
  E --> G
  F --> G
```

## Cyclomatic complexity
Predicate-node method:
- Decision 1: `if (!text)`
- Decision 2: short-circuit OR in `text[this.lang()] || text.en`
- Decision points = 2

`V(G) = D + 1 = 2 + 1 = 3`

Graph cross-check:
- Nodes N = 7
- Edges E = 8
- Connected components P = 1
- `V(G) = E - N + 2P = 8 - 7 + 2 = 3`

## Independent basis paths

| Path | Node sequence | Input condition | Expected value | Jasmine test |
|---|---|---|---|---|
| P1 | Entry → input decision false → empty return → Exit | null or undefined | Empty string | WB-PICK-01 |
| P2 | Entry → input decision true → active value true → active return → Exit | Active translation is non-empty | Active-language value | WB-PICK-02 |
| P3 | Entry → input decision true → active value false → English fallback → Exit | Active translation is empty | English value | WB-PICK-03 |

These three paths cover both outcomes of both decisions. There are no loops.

## Automated implementation
Added test-only file:
`src/app/core/i18n/language.service.whitebox.spec.ts`

It tests:
1. Null and undefined inputs.
2. A non-empty active-language translation.
3. An empty active-language translation with English fallback.

Expected path coverage for this function is 3/3 feasible basis paths (100%) once the new spec is executed successfully. This is a design expectation, not a measured coverage report.

## Execution commands

```bash
npm ci
npm run test:ci
npm run test:coverage
```

The configured coverage directory is `coverage/mutqin-english/`. Capture coverage evidence from a real run; do not create a screenshot from a source-only estimate.

## Framework note
This is an Angular/TypeScript project. Jasmine/Karma is its native unit-testing stack. Karma JUnit Reporter emits JUnit-format XML; it does not execute Java JUnit tests. Separate Java JUnit 5 artifacts in Jira refer to the separately referenced `vv-project`, not this Angular repository.
