# Defect Revalidation Notes

## Purpose
Jira records the three Xray-discovered web defects below as Done. A static review of the current Mutqin-English branch found source details that warrant another controlled execution before considering the fixes verified.

This is source inspection. It is not a claim that the production website was dynamically tested or exploited.

## Findings

| Jira item | Reported issue | Jira status | Current source observation | Required revalidation |
|---|---|---|---|---|
| SCRUM-38 | Signup accepts a weak password despite the displayed policy. | Done | In `signup.page.ts`, `STRONG_PASSWORD` is declared but the password control uses `Validators.required` and `Validators.minLength(6)`; the regex is not attached to that control. | Re-run with 6-character, 7-character, and valid 8+ character values containing a digit and symbol. Confirm invalid inputs block submission. |
| SCRUM-39 | Checkout result does not reflect the promotion total. | Done | In `payment-result.page.ts`, the success amount row displays `it?.priceEgp`. The inspected component does not calculate a discounted amount or expose a promo input. | Re-run checkout with a promotion and compare the result total with the checkout summary. |
| SCRUM-40 | An unverified success URL can expose paid-success behavior. | Done | The component's `state` is computed directly from the `status` input. Its effect calls `commerce.recordPurchase()` when the state is success and an item ID exists. The inspected component does not show an independent server-confirmation check before that call. | Open a direct success URL without paying and verify from trusted server-side entitlement state that access remains locked. |

## Source files inspected
- `src/app/features/auth/signup.page.ts`
- `src/app/features/checkout/payment-result.page.ts`

## Handling
No application code has been altered to address these findings. This file records the revalidation work needed to determine whether the Jira closed defects are resolved in the current source revision. Fixing implementation logic would require a separately scoped application change.
