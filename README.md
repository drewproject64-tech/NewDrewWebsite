# Drew FX trading platform

Emerald-and-black responsive site with a TradingView terminal, premium plans, community links, an optional private historical gallery, sandbox-only checkout, and review-stage legal pages. The old domain is not configured here. **This branch is for review, not production payment processing.**

## Run

Node.js 22.13+ for the checkout service. No npm install is required.

```sh
npm test
npm run build
python3 -m http.server 8000 --directory dist
```

Visit localhost:8000. Static output goes in `dist/`; serve that directory, not the repository root. For a safe static preview the checkout page displays that payments are off. [PAYMENTS.md](PAYMENTS.md) covers running the optional Node sandbox API; set `DREW_SANDBOX_API_ORIGIN` to its HTTPS origin at build time and set that API's `DREW_SITE_ORIGIN` to the exact staging website origin. Do not expose sandbox keys, webhook secrets or SQLite files in any deployment. The build never copies the API server or environment into static output.

## Market data and proof

The six TradingView widgets load on demand and display provider attribution, possible delays, and direct fallbacks. They do not execute or recommend trades. A blocked or delayed embed must never be filled with fabricated prices. TradingView's official embed frame domains are `*.tradingview-widget.com`, with `s.tradingview.com` fallback. If applying CSP at your host allow `https://s3.tradingview.com` scripts and those frame destinations, plus the approved sandbox host on checkout only. Styles and media otherwise live locally except the fonts noted in the privacy draft.

This public branch **intentionally excludes** the owner-only screenshot gallery. In a separate private deployment supply `DREW_PRIVATE_PROOF_DIR` with `proof.json` and matching `01-full.webp`, `01-thumb.webp` through `10-...`. The build stages it only when configured; a clean standard build removes previously generated private output. Never commit the private proof files or deploy them publicly without client review and authorization. See [AUDIT.md](AUDIT.md) for the legacy data and attribution findings.

## Before going live

- Confirm official checkout/provider eligibility, merchant jurisdiction, customer markets, signed gateway webhooks, refund and renewal terms, legal entity, and licensed-service boundaries. No live payment paths exist here.
- Complete real card and USDT sandbox transactions and confirm a captured/finished event alone creates one test entitlement. Production membership still needs authenticated Telegram identity, idempotent delivery/revocation, and a plan for refunds, disputes, and expiry.
- Get written approval for branded claims, testimonial reuse, uploaded results and final legal policies. No statistics were presented as Drew FX live performance.
- Do not publish the domain, remove no-index, or enable analytics without approval. Test on a separate preview. Check feed availability and pricing in the target country.
