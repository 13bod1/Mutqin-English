# Mutqin English — Project One Testing Pack

## Scope
This pack contains testing artifacts only. It does not modify application runtime code, database schemas, migrations, Supabase configuration, deployment configuration, or business behavior.

The only new TypeScript file is a Jasmine white-box specification:
- `src/app/core/i18n/language.service.whitebox.spec.ts`

All other additions are documentation under this directory.

## Contents
| File | Purpose |
|---|---|
| REQUIREMENTS_TRACEABILITY.md | Test plan, functional requirements, non-functional requirements, traceability |
| BLACK_BOX_TEST_CASES.md | Ten primary black-box cases and existing supplemental Xray cases |
| WHITE_BOX_ANALYSIS.md | Control-flow graph, complexity, independent paths, Jasmine tests |
| TEST_EXECUTION_AUDIT.md | Reconciliation of committed unit, E2E, CI, coverage, and Xray evidence |
| DEFECT_REVALIDATION.md | Source-level revalidation notes for three Jira defects marked Done |

## Existing project test stack
- Angular 20 / TypeScript
- Jasmine + Karma for unit tests
- Karma JUnit Reporter for XML output
- Playwright configuration and E2E test source

The XML reporter creates JUnit-format XML. It is not the Java JUnit framework. Jasmine/Karma is the native unit-test stack for this TypeScript application.

## Commands
From the repository root:

```bash
npm ci
npm run test:ci
npm run test:coverage
npm run build
```

The E2E command is configured as `npm run test:e2e`, but the current package.json and package-lock.json do not declare `@playwright/test`, `playwright`, or `playwright-core`. A clean install cannot be assumed to include the E2E runner.

## Evidence policy
A committed report is historical evidence, not proof that the same command was re-run during this change. The repository contains conflicting test snapshots. This pack records those differences and does not invent fresh execution results or screenshots.

## Change boundary
No production source file or database file was changed. Existing application and database artifacts remain untouched.
