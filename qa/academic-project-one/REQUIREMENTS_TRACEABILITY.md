# Test Plan and Requirements Traceability

## Objective
Validate externally observable behavior and selected internal control flow of the Mutqin English Angular web application. Scope is restricted to QA artifacts and test code.

## Explicit exclusions
No application runtime code, database schema, migration, seed data, Supabase configuration, environment file, deployment configuration, or business behavior is changed by this pack.

## Environment found in the repository
| Item | Configuration |
|---|---|
| Frontend | Angular 20.3 / TypeScript 5.9 |
| Unit framework | Jasmine 5.9 |
| Unit runner | Karma 6.4 / ChromeHeadlessCI |
| XML reporter | karma-junit-reporter |
| Coverage | karma-coverage, HTML and text-summary |
| Browser E2E | Playwright config for Chromium, Firefox, WebKit |
| Jira project | SCRUM |
| Xray test cases | SCRUM-23 through SCRUM-34 |
| Xray test set / plan / execution | SCRUM-35 / SCRUM-36 / SCRUM-37 |

## Functional requirements
Requirements are distilled from docs/SRS.md, source files, and Jira/Xray evidence. They do not replace the complete SRS.

| ID | Requirement | Acceptance condition | Related evidence |
|---|---|---|---|
| FR-01 | Registration validates identity fields, email, password policy, confirmation, and terms. | Invalid values block submission; valid values proceed. | SCRUM-23/24; signup.page.ts |
| FR-02 | Users can switch between English and Arabic. | Text changes and document language/direction become en/ltr or ar/rtl. | SCRUM-25; language.service.ts |
| FR-03 | Live session listings reflect session state. | No placeholder live session appears when none is active; ended sessions expose replay. | SCRUM-26 |
| FR-04 | Live comments use moderation. | Student comments remain pending until staff approval, then become visible to permitted users. | SCRUM-27 |
| FR-05 | Students can filter lectures by stage and topic. | The matching cards and selected preview/transcript appear. | SCRUM-34 |
| FR-06 | Quiz attempts enforce answer-completion and record incorrect answers. | Unanswered questions are identified before submission; wrong answers are available for revision. | SCRUM-31/32 |
| FR-07 | Checkout handles promotions, receipt submission, and paid access safely. | Totals remain consistent; missing receipt data is rejected; URL parameters alone cannot grant paid access. | SCRUM-28/29/30 |

## Non-functional requirements
| ID | Requirement | Measurable condition | Evidence |
|---|---|---|---|
| NFR-01 | Payment/access security | An unverified client URL cannot grant enrollment or paid entitlement. | SCRUM-29/SCRUM-40; source revalidation |
| NFR-02 | Localization | English is LTR and Arabic is RTL after switching without reload. | SCRUM-25 |
| NFR-03 | Mobile usability | Core pages remain usable at 360px width. | Existing QA report references 360px; rerun required before sign-off. |

## Test strategy
Black-box tests use equivalence partitioning, boundary-value analysis, state-transition, and decision-table/security testing. White-box testing selects LanguageService.pick(), a deterministic function with three feasible control-flow paths.

## Entry criteria
- Repository source and test configuration are available.
- Dependencies are installed.
- Browser/test runner is available.
- Environment-dependent cases have valid test identities and test data.

## Exit criteria
- Each selected case has an execution result and evidence reference.
- Each failure has a Jira defect or documented disposition.
- Unit and E2E outputs belong to identified runs.
- Coverage evidence is attached and its measured scope is stated.
- No case is marked PASS merely because a test source file exists.

## Traceability
| Requirement | Test IDs |
|---|---|
| FR-01 | BB-01, BB-02 |
| FR-02 | BB-03 |
| FR-03 | BB-04 |
| FR-04 | BB-05 |
| FR-05 | BB-10 |
| FR-06 | BB-09; supplemental Xray TC-10 |
| FR-07 | BB-06, BB-07, BB-08 |
| NFR-01 | BB-07 |
| NFR-02 | BB-03 |
| NFR-03 | Existing mobile QA baseline; rerun required |
