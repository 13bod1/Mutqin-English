# Black-Box Test Cases

## Existing Jira/Xray execution
The Jira project already contains 12 Mutqin English black-box cases:
- Xray tests SCRUM-23 through SCRUM-34.
- Test set SCRUM-35.
- Test plan SCRUM-36.
- Execution SCRUM-37.
- Recorded execution result: 9 PASS, 3 FAIL (75%).

The ten primary cases below use that existing Jira coverage. They are not new Xray records and are not represented as a fresh execution.

## Primary test set

| ID | Requirement | Jira | Technique | Preconditions / Input | Steps | Expected result | Recorded result |
|---|---|---|---|---|---|---|---|
| BB-01 | FR-01 | SCRUM-23 | Equivalence Partitioning | Valid name/email; weak password `abcdef` in both password fields. | Open signup, enter required values, submit. | Password policy blocks submission and shows validation. | FAIL in VV-TE-1; SCRUM-38 logged. |
| BB-02 | FR-01 | SCRUM-24 | Equivalence Partitioning | Password `Strong1!`; confirmation `Strong2!`. | Fill form with mismatch and submit. | Mismatch error appears and account creation is blocked. | PASS in VV-TE-1. |
| BB-03 | FR-02 | SCRUM-25 | State Transition | App opened in English. | Toggle English → Arabic → English. | Document lang/dir become ar/rtl then en/ltr. | PASS in VV-TE-1. |
| BB-04 | FR-03 | SCRUM-26 | State Transition | No active live broadcast; ended session available. | Open /live and inspect active and ended sessions. | No placeholder live card; ended session exposes replay. | PASS in VV-TE-1. |
| BB-05 | FR-04 | SCRUM-27 | State Transition | Student and assistant test identities; live comments enabled. | Student posts comment; assistant approves. | Comment is pending before approval and visible after approval. | PASS in VV-TE-1. |
| BB-06 | FR-07 | SCRUM-28 | Boundary Value / Calculation | Session price 350 EGP; promotion 20%. | Apply promotion and compare checkout with result page. | Result displays 280 EGP, matching checkout. | FAIL in VV-TE-1; SCRUM-39 logged. |
| BB-07 | FR-07, NFR-01 | SCRUM-29 | Decision Table / Security | No payment has been completed. | Open result route directly with status=success, kind=live, and a valid item ID. | Query parameters alone do not grant enrollment or paid access. | FAIL in VV-TE-1; SCRUM-40 logged. |
| BB-08 | FR-07 | SCRUM-30 | Equivalence Partitioning | Manual transfer form; receipt image and reference omitted. | Submit without required receipt evidence. | Submission is blocked and missing fields are identified. | PASS in VV-TE-1. |
| BB-09 | FR-06 | SCRUM-31 | Boundary Value Analysis | Quiz has unanswered questions. | Start quiz and submit before answering all questions. | Submission is blocked and remaining unanswered count is shown. | PASS in VV-TE-1. |
| BB-10 | FR-05 | SCRUM-34 | Equivalence / Decision Table | Catalog has multiple stage/topic groups. | Filter Stage=Sec 3 and Topic=Grammar. | Only matching cards and the expected preview/transcript are shown. | PASS in VV-TE-1. |

## Supplemental cases already in Xray

| Jira | Scenario | Technique | Recorded result |
|---|---|---|---|
| SCRUM-32 | Wrong quiz answers are captured in the Mistake Notebook. | State Transition | PASS |
| SCRUM-33 | A custom study deadline is created and persists on the selected date. | Equivalence Partitioning | PASS |

## Boundary-value notes
- Password policy: the 6-character case is invalid against the displayed 8+ character, digit, and symbol policy. Add valid 8-character minimum-boundary coverage in the next Xray run.
- Promotion: 20% off 350 EGP gives 280 EGP. Compare the exact total at both checkout and result.
- Quiz completion: this set checks the unanswered path. Add the all-answered boundary as a complementary case in the next Xray run.
- Responsive width: existing QA reports reference 360px. Retain it in regression, but do not count it as one of these ten core cases.

## Evidence discipline
PASS/FAIL values are transcribed from saved Jira execution VV-TE-1 (SCRUM-37). They were not freshly executed as part of this documentation change. Read TEST_EXECUTION_AUDIT.md before reporting them as current release status.
