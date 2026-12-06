# Checkout: sandbox only

The public/static site must not take card data, display a wallet address, or grant a Telegram role. This optional Node service supports two configured **sandbox** flows via provider-hosted screens: [Checkout.com Hosted Payments](https://api-reference.checkout.com/tag/hosted-payments-page) for a card, and [NOWPayments invoices](https://nowpayments.zendesk.com/hc/en-us/articles/21345824322717-API-and-endpoint-description) for an approved USDT network. Neither integration is enabled from a default checkout. This repository does not contain or accept live credentials, switch to production payment URLs, auto-renew, email a receipt, or change Telegram membership.

## Run and configure

Node 22.13 or later (includes `node:sqlite`), POSIX/Windows compatible. No dependencies.

```sh
node --test server/checkout.test.mjs
node server/index.mjs
```

Set secrets in the staging host's settings, not a committed file:

| Variable | Sandbox setting |
| --- | --- |
| `DREW_PAYMENT_MODE` | Must be exactly `sandbox`; omit to disable checkout. |
| `DREW_SITE_ORIGIN` | Exact private preview HTTPS origin; redirects return here, not the live site. |
| `DREW_API_ORIGIN` | Exact staging API HTTPS origin; webhooks must be reachable by the provider. |
| `DREW_CHECKOUT_DB` | Path on a persistent volume (single replica). Restrict filesystem permissions to the service and retain backups. |
| `CKO_SANDBOX_PREFIX`, `CKO_SANDBOX_PROCESSING_CHANNEL` | Dedicated Checkout.com sandbox endpoint prefix and processing channel. |
| `CKO_SANDBOX_SECRET`, `CKO_SANDBOX_WEBHOOK_SECRET` | Checkout.com sandbox API key and a dedicated sandbox HMAC-SHA256 workflow signing secret. |
| `NOWPAYMENTS_SANDBOX_ORIGIN` | Sandbox API origin issued for the sandbox account (the service explicitly rejects production origins). |
| `NOWPAYMENTS_SANDBOX_NETWORK` | Sandbox-supported, merchant-approved network code, e.g. `usdttrc20` if the provider confirms it is available in that sandbox. |
| `NOWPAYMENTS_SANDBOX_API_KEY`, `NOWPAYMENTS_SANDBOX_IPN_SECRET` | Dedicated sandbox account API and IPN signing secrets. |
| `PORT`, `HOST` | Defaults to 8788 and 127.0.0.1; bind behind TLS and apply edge rate limits. |

Checkout.com: configure a sandbox workflow to send `payment_captured` for the intended processing channel to `/api/webhooks/checkout` using [Checkout.com webhook signing](https://support.checkout.com/hc/en-us/articles/29686673313426-Verify-a-webhook-was-sent-by-Checkout-com). NOWPayments: configure the sandbox IPN secret; invoices send `ipn_callback_url` to `/api/webhooks/nowpayments` according to [NOWPayments IPN documentation](https://nowpayments.io/help/what-is/what-is-ipn). Keep sandbox and live secrets, webhook endpoints, order identifiers, databases, and entitlement stores separate.

An HTTPS API is needed for actual sandbox testing. The separate static website preview cannot run this Node process on its own. Put the API origin behind a staging deployment, gate creation with staging authentication/edge rate limits before credentials are installed, and allow provider callbacks to reach only the signed webhook routes. In-process rate limiting limits basic repeated attempts; it does not replace edge controls.

## Browser API contract

| Endpoint | Request/result |
| --- | --- |
| GET `/api/payment-config` | `{mode:"sandbox",methods:{card,usdt},plan:{amountMinor:7000,currency:"USD",durationDays:30}}`; each method is false when not configured. |
| POST `/api/orders` | JSON `{method:"card"|"usdt",email,country}`. Country is the customer's uppercase two-letter billing country, for cards only. Server controls price. Response `201 {id,status,statusToken,checkoutUrl}`. |
| GET `/api/orders/:id` | Send `Authorization: Bearer <statusToken>`. Returns `{id,status,method,entitlementExpiresAt}`. Missing/bad token and missing order result in the same 404. |

The site may keep the order ID and token in per-tab session storage before visiting the hosted page; never put the token in a URL, logger, analytics, or outbound requests. A return redirect doesn't prove payment (success, failure and cancel intentionally use the same return page). Poll the status API after returning. Provider auth and redirects are never accepted from arbitrary client URLs.

A signed notification is checked against a separate authenticated provider lookup of id, amount, currency, order reference and captured/finished state. USDT additionally verifies invoice linkage, network and paid amount. Successful events are recorded atomically and deduplicated by event ID (and payment reused across orders is rejected); the server timestamps one 30-day sandbox entitlement and does not expand or renew it on replay. The checkout service does not store card data or email. This prototype leaves nonfinal (including failure) provider notifications unentitled and pending; approval, partial transfers, client assertions, and redirects cannot issue access.

## Test results and production gates

The automated suite uses local provider fixtures, not real gateway traffic. It covers methods-off defaults, live-environment rejection, explicit CORS, token enforcement, public redirect allowlists, approved-vs-captured card states, mutation/invalid signatures, wrong amount/network/order linkage, duplicate events, and entitlement persistence across a restart. To validate each provider account end to end, complete hosted checkout with official sandbox test instruments, then verify the callback, order reconciliation and status. Confirm invoice/payment payload compatibility, payout network availability, fees/minimums, cancellation and late-pay behavior with the actual account before production.

Merchant approval is not assumed. Obtain the registered entity, merchant jurisdiction and target countries, exact offering and written provider eligibility, approved price/terms, refund/cancellation process, and any legal or licensing requirements. Checkout.com flags some financial businesses for enhanced review: [eligibility](https://support.checkout.com/hc/en-us/articles/15260165363602-Check-your-eligibility-to-become-a-Checkout-com-client). Confirm [NOWPayments availability and eligibility](https://nowpayments.io/help/about-nowpayments/about) for the same entity and customers. Never change the stated business category to get approved.

Before real activation, implement customer authentication/verified identity, order recovery, durable charged/refunded/disputed lifecycle, expiry/reconciliation tasks for uncompleted sessions, invoice/receipt rules, proven refund/chargeback state transitions, approved recurring terms or one-time manual renewal, and protected delivery of the actual Telegram/community entitlement. Add integration tests in separate real sandboxes and a review of webhook provider behavior. Only then implement and separately approve live endpoints. No merchant setup or billing activity was performed.
