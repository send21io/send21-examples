# Changelog

## 0.1.6

- README: send21 adds a small random tail to every on-chain amount (under one cent on tokens, SOL and ETH, and at most 999 satoshis on Bitcoin), which now includes Bitcoin.
- README and `Send21TryLater`: the limit of at most 100 payments an hour to one receiving address now covers Bitcoin too.

## 0.1.5

- README and package description: the payer signs and sends it from their own wallet.
- A 429 from send21 raises `Send21TryLater` ("try later", with `Retry-After` when sent) instead of a generic error.
- `send21_get_pay_link_status` returns `active_draft_id` and, when a different amount arrived, `amount_mismatch` with `carries_reference` and `accept_blocked`. On a draft with a payment reference a different amount without the reference cannot be accepted (409); the owner can decline it.
- README: pay the amount shown (outside Bitcoin it ends in a small random tail), payment reference, 429.

## 0.1.4

- Wrapped BTC on Solana and WBTC on Ethereum: `PayOption(currency="Btc", network="Solana" | "Ethereum")`. Lightning stays Btc on Mainnet only.
- README: send21 MCP has 14 tools; this toolkit uses a REST API key, while MCP clients (e.g. langchain-mcp-adapters) can use https://send21.io/mcp with a key or https://send21.io/mcp/oauth with sign-in. New "MCP via langchain-mcp-adapters" section.

## 0.1.3

- Handles 422 address_not_approved and 403 owner_not_confirmed; README covers approved addresses.
