# Test Execution and Evidence Audit

## 1. Evidence present at review time

This audit distinguishes saved reports from a fresh run. The repository was inspected through GitHub. A local npm/browser runner was not available in this execution environment, so no new test run is claimed.

| Artifact | Recorded date / context | Reported result | Interpretation |
|---|---|---|---|
| `test-reports/junit/junit-test-report.xml` | 2026-12-13 08:04:05 | 201 tests; 0 errors; 0 failures; 15.929 sec | Latest-dated committed JUnit XML snapshot found. Historical evidence only. |
| `qa/FINAL_PLATFORM_QA_REPORT.md` | 2026-12-12 | 191/191 unit specs; 0 failures; 0 skipped | Conflicts with the later 201-test XML count. |
| `qa/sprint3/FINAL_VERIFICATION.json` | No explicit run timestamp in the file | Unit 173 pass; E2E 21 pass; browser behavior 25 pass; database browser 8 pass | Separate verification receipt. It explicitly excludes full WCAG audit, staging 250-video acceptance, external push delivery, real DRM license, and human-review signatures. |
| `qa/reports/actual-done-regression.json` | Earlier regression receipt | Unit 136 pass / 2 fail (138); E2E 18 pass / 3 fail; build exit 0 | Historical failing snapshot. |
| `qa/reports/real-integrated-verification.md` | Integrated delivery note | Describes Unit 135 pass / 3 fail and E2E 18 pass / 3 fail | Confirms that earlier runs were not consistently all-green. |
| `qa/sprint3/SPRINT_3_QA_EXECUTION_REPORT.md` | Sprint 3 note | Explicitly says there is no all-pass sign-off | This limitation must be retained. |

## 2. Jira / Xray execution

Jira project: `SCRUM`

- Test Plan: SCRUM-36
- Test Set: SCRUM-35
- Tests: SCRUM-23 through SCRUM-34 (12 cases)
- Test Execution: SCRUM-37
- Saved execution result: 9 PASS, 3 FAIL (75%)

Failures recorded in Xray:
- SCRUM-23 / WEB-BUG-01 — weak signup password accepted.
- SCRUM-28 / WEB-BUG-02 — promotion not reflected on result page.
- SCRUM-29 / WEB-BUG-03 — direct success URL can expose the paid-success flow.

The Xray run is saved Jira evidence. It is not the same thing as the green unit-test XML.

## 3. Test tooling gaps

1. `package.json` defines `test:e2e` as `playwright test`, and `playwright.config.ts` imports `@playwright/test`.
2. Neither `package.json` nor `package-lock.json` declares `@playwright/test`, `playwright`, or `playwright-core`. A clean `npm ci` cannot be assumed to install the E2E runner.
3. The checked-in GitHub Actions workflow runs Angular unit tests, uploads JUnit XML, and builds the application. It does not run the Playwright suite.
4. Karma coverage is configured to write HTML and text-summary output under `coverage/mutqin-english/`, but no generated coverage report was present in the inspected repository tree.
5. The latest XML is a JUnit-format reporter output, not evidence of Java JUnit 5 execution.

These are testing-tooling/evidence gaps. They do not require edits to application or database code.

## 4. Verification boundary

Verified from repository/Jira artifacts:
- Jasmine/Karma unit-test structure exists.
- 52 committed TypeScript `.spec.ts` files were present at inspection time, before this branch's additional spec.
- A JUnit-format XML report with 201 recorded passing testcases exists.
- Twelve Xray black-box tests and a saved 9/12 execution exist.
- A separate Sprint 3 receipt records 21 E2E passes and explicitly documents untested boundaries.

Not freshly verified in this change:
- The 201-test result against the current branch.
- The new white-box spec execution.
- Playwright E2E in a clean install.
- Coverage percentage or screenshot evidence for the selected function.
- Current production behavior for the three Xray failures.
- Jira defect closure against the current source revision.

## 5. Recommended evidence refresh

From the repository root:

```bash
npm ci
npm run build
npm run test:ci
npm run test:coverage
```

After resolving the missing Playwright dependency through the normal dependency-management process:

```bash
npx playwright install --with-deps
npm run test:e2e
```

Save all outputs from one identified run together. Do not combine counts from different dates or browser environments into one pass percentage.
