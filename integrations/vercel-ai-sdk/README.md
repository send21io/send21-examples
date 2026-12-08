# ai-sdk-tool-send21

send21 tools for the [Vercel AI SDK](https://ai-sdk.dev). [send21](https://send21.io): crypto pay links and API for people and AI agents. Let an agent prepare a pay link and check its status without ever holding keys.

send21 is non-custodial software that prepares payment instructions. It never holds keys or funds, never signs and never broadcasts. The API key this package uses can create a pay link but cannot move money: the payer opens the link, picks a currency, scans one QR, then signs and sends it from their own wallet.

Not an official Vercel package. Questions: info@send21.io

## Install

```sh
npm install ai-sdk-tool-send21 ai zod
```

Create a scoped key at https://send21.io/api-keys with `drafts:write` (create) and `drafts:read` (status), and set `SEND21_API_KEY`.

## Use

```ts
import { generateText, isStepCount } from "ai";
import { send21Tools } from "ai-sdk-tool-send21";

const tools = send21Tools({
  // Fix your own receiving addresses in code so the model never chooses one.
  receiveOptions: [
    { currency: "Usdc", network: "Solana", address: process.env.MY_SOLANA_ADDRESS! },
    { currency: "Btc", network: "Mainnet", address: "name@wallet.com", method: "Lightning" },
  ],
});

const { text } = await generateText({
  model: "openai/gpt-5-mini",
  tools,
  stopWhen: isStepCount(3),
  prompt: "Create a pay link for 40 EUR for order inv-1042.",
});
```

Tools:
- `send21CreatePayLink`: creates a payment request priced in any supported fiat currency and returns `payLink`, `paymentRequestId`, `status`, `expiresAt`. Each call sends a fresh `Idempotency-Key`; with an `orderId` it asks for `reuseOpenForOrder`, so a retry returns the open link instead of a second one.
- `send21GetPayLinkStatus`: `Open`, `Completed`, `Cancelled` or `Expired`, plus any "what changed" notes.
  When a transfer with a different amount arrived, it also returns `amountMismatch` (`carriesReference`, `acceptBlocked`, `nextStep`). On a draft with a payment reference, a different amount without the reference cannot be accepted (the REST call answers 409 and `acceptBlocked` says why). Show `acceptBlocked` to the owner and offer to decline it (`POST /api/v1/drafts/{id}/reject-received`). Do not tell anyone a short payment can always be accepted with one click.

Amounts, payment reference and rate limits:

- send21 adds a small random tail to every on-chain amount (under one cent on tokens, SOL and ETH, and at most 999 satoshis on Bitcoin: 50 USDC becomes for example 50.004317 USDC). The payer pays the amount shown on the pay page, never a rounded amount. Why: https://send21.io/docs/currencies#why-odd-amount
- Solana payments, and USDC, USDT and EURC on Ethereum, Base, Arbitrum and Polygon, also carry a `paymentReference`. These tools return a pay link; the amount and reference are on the draft the payer's choice creates (`amountSats`, `amountTailBaseUnits`, `paymentReference`, `tokenAddress`). An agent that pays a draft itself sends `amountSats` exactly, with `paymentReference.calldata` as the transaction data to `tokenAddress` on EVM chains, or the reference added to the transfer on Solana, signed and sent from its operator's own wallet. Without the reference a transfer counts by its exact amount only if it lands 15 seconds or more after the payment was created.
- A 429 (300 requests a minute per key; at most 100 payments an hour to one receiving address) throws `Send21TryLaterError`. Wait and try later; do not retry at once.

Supported: BTC on Bitcoin and over Lightning, USDC on Solana, Ethereum, Base, Arbitrum and Polygon, USDT on Solana and Ethereum, EURC on Solana, Ethereum and Base, SOL, ETH on Ethereum, Base and Arbitrum. The tool refuses other pairs before calling the API.

Payment confirmations arrive as signed webhooks; see the webhook receiver in https://github.com/send21io/send21-examples.

Prefer MCP? The hosted MCP server at https://send21.io/mcp has the same capabilities.

New send21 accounts only accept receiving addresses the owner approved: approve each `receiveOptions` address in send21 first (sign in, passkey or authenticator code). A 422 `address_not_approved` or 403 `owner_not_confirmed` comes back as a plain explanation the agent can relay, and nothing is created.

## Develop

```sh
npm install && npm test   # offline tests with a fake fetch
```

MIT
