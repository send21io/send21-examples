# Activepieces piece: send21

An [Activepieces](https://www.activepieces.com/) community piece for [send21](https://send21.io): crypto pay links and API for people and AI agents.

send21 is non-custodial software that prepares payment instructions, payment drafts and pay links. A flow creates them through the REST API; a person signs and sends the payment from their own wallet. send21 never holds keys or funds, never signs and never broadcasts. No API key can move funds.

## Install in Activepieces

The piece is published on npm as [`activepieces-piece-send21`](https://www.npmjs.com/package/activepieces-piece-send21). A platform admin can install it from npm on a self-hosted instance (and on Activepieces Cloud, where installing a piece from npm is a platform feature):

1. Open **Settings → My Pieces** (also called **Pieces**).
2. Click **Install Piece**.
3. Keep the package type on the npm registry, enter `activepieces-piece-send21`, and install.

The piece then appears in the step picker as **send21**. Create a connection with a scoped API key from [send21.io/api-keys](https://send21.io/api-keys). Paste the key only (`s21_...`), without the word Bearer. Use `drafts:write` to create pay links and drafts, `drafts:read` to read them, and `webhooks:manage` so the trigger can register its endpoint.

Account API keys use the live networks. The test networks are for the [demo](https://send21.io/demo) only. A draft or pay link moves no money until a person pays it.

Activepieces docs: [Community (Public NPM)](https://www.activepieces.com/docs/build-pieces/sharing-pieces/community).

## Actions

| Action | API |
| --- | --- |
| Create Payment Request | `POST /api/v1/payment-requests` |
| Create Draft | `POST /api/v1/drafts` |
| Get Draft | `GET /api/v1/drafts/{id}` |
| Get Draft Status | `GET /api/v1/drafts/{id}/status` |

Outside Bitcoin send21 adds a small random tail to every amount (under one cent for stablecoins: 50 USDC becomes for example 50.004317 USDC). **Create Draft** and **Get Draft** return `amountSats` (with the tail) and `amountTailBaseUnits` (0 on Bitcoin). Tell the payer to pay the amount shown on the pay page, never a rounded amount. Why: https://send21.io/docs/currencies#why-odd-amount

On Solana, and for USDC, USDT and EURC on Ethereum, Base, Arbitrum and Polygon, the draft also has `paymentReference` (`value`, `method`, `calldata` on EVM chains, `note`). A payer or agent that pays the draft itself sends `amountSats` exactly, with `paymentReference.calldata` as the transaction data to `tokenAddress` on EVM chains, or the reference added to the transfer on Solana, signed and sent from its own wallet. A transfer without the reference counts by its exact amount only if it lands 15 seconds or more after the payment was created.

A 429 is "try later": 300 requests per minute per key, and at most 100 payments an hour to one receiving address outside Bitcoin. The action fails with a "429 try later" error; add a delay or a retry with a wait in the flow, and do not retry at once.

Create calls send an `Idempotency-Key` header. A payment request output includes `payLink` (`https://send21.io` plus `payPath`). `expiryHours` is 1 to 720 (default 24) and never moves after create.

## Trigger

**Payment Event (Webhook)** registers a public HTTPS URL with `POST /api/v1/webhooks` when you publish the flow, and deletes it when you turn the flow off. It verifies **`X-Send21-Signature-V2`** (`t=<timestamp>,v1=<hex HMAC-SHA256 of "<timestamp>.<delivery id>.<raw body>">`) and refuses deliveries older than 5 minutes. A missing or wrong signature is rejected, so send21 does not treat it as delivered.

send21 retries a delivery that does not get a 2xx, or that gets no answer within 15 seconds, and reuses the same `X-Send21-Delivery` id on those retries (up to 8 attempts). The trigger remembers the last 200 delivery ids and runs once per id.

`draft.amount_mismatch` is not a payment: a transfer within 10% of the billed amount waits until you decide. On a draft with a `paymentReference`, a different amount that does not carry the reference cannot be accepted: `POST /api/v1/drafts/{id}/accept-received` answers 409 and `amountMismatch.acceptBlocked` (read it with **Get Draft**) says why. Decline it instead (`POST /api/v1/drafts/{id}/reject-received`). A short payment cannot always be accepted with one click. The money is already in the receiving wallet. With a shortfall policy, small shortfalls are accepted automatically, on a draft with a reference only when the transfer carries it; overpayments always wait for a person.

## Local build

```sh
cd activepieces-piece-send21
npm install
npm run build
npm test
```

`npm run build` typechecks the TypeScript and writes a self-contained CommonJS bundle to `dist/`, which is what gets published to npm. The Activepieces framework is inlined in that bundle.

This package lives in [send21-examples](https://github.com/send21io/send21-examples/tree/main/activepieces-piece-send21). It is a community piece on npm, not an official Activepieces catalog piece.

Docs: https://send21.io/docs/quickstart · Webhooks: https://send21.io/docs/webhooks · Questions: info@send21.io
