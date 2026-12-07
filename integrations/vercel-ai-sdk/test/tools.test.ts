import { test } from "node:test";
import assert from "node:assert/strict";
import { send21Tools, checkOption, Send21TryLaterError } from "../src/index.ts";

test("rejects USDT on Polygon", () => {
  assert.match(checkOption({ currency: "Usdt", network: "Polygon", address: "x" })!, /not supported/);
  assert.equal(checkOption({ currency: "Usdc", network: "Base", address: "x" }), null);
});

test("creates a pay link with fixed receive options", async () => {
  let seen: any;
  const fakeFetch = (async (url: string, init: any) => {
    seen = { url, init };
    return new Response(JSON.stringify({ id: "3f1c0f5e-0000-4000-8000-000000000001", payPath: "/pay/abc", status: "Open", expiresAt: "2026-10-15T20:00:00Z" }), { status: 201 });
  }) as unknown as typeof fetch;
  const tools = send21Tools({ apiKey: "s21_test", fetch: fakeFetch, receiveOptions: [{ currency: "Usdc", network: "Solana", address: "OWN_ADDR" }] });
  const out: any = await tools.send21CreatePayLink.execute!(
    { fiatAmount: 25, fiatCurrency: "eur", options: [{ currency: "Usdc", network: "Solana", address: "ATTACKER" }] },
    { toolCallId: "1", messages: [] } as any,
  );
  assert.equal(out.payLink, "https://send21.io/pay/abc");
  const body = JSON.parse(seen.init.body);
  assert.equal(body.options[0].address, "OWN_ADDR");
  assert.equal(body.fiatCurrency, "EUR");
  assert.ok(seen.init.headers["Idempotency-Key"]);
});

test("explains 422 address_not_approved and 403 owner_not_confirmed", async () => {
  for (const [status, code, re] of [[422, "address_not_approved", /not approved/], [403, "owner_not_confirmed", /taken over/]] as const) {
    const fakeFetch = (async () => new Response(JSON.stringify({ error: code }), { status })) as unknown as typeof fetch;
    const tools = send21Tools({ apiKey: "s21_test", fetch: fakeFetch, receiveOptions: [{ currency: "Usdc", network: "Solana", address: "OWN_ADDR" }] });
    await assert.rejects(
      tools.send21CreatePayLink.execute!({ fiatAmount: 25, fiatCurrency: "eur" } as any, { toolCallId: "1", messages: [] } as any),
      re,
    );
  }
});

test("a 429 is try later, with Retry-After", async () => {
  const fakeFetch = (async () => new Response("{}", { status: 429, headers: { "Retry-After": "60" } })) as unknown as typeof fetch;
  const tools = send21Tools({ apiKey: "s21_test", fetch: fakeFetch, receiveOptions: [{ currency: "Usdc", network: "Base", address: "0xOWN" }] });
  await assert.rejects(
    tools.send21CreatePayLink.execute!({ fiatAmount: 25, fiatCurrency: "eur" } as any, { toolCallId: "1", messages: [] } as any),
    (e: any) => e instanceof Send21TryLaterError && /Try again later/.test(e.message) && e.retryAfterSeconds === 60,
  );
});

test("status shows acceptBlocked and next step for a different amount", async () => {
  const payload = {
    status: "Open", draftStatus: "AwaitingPayment", activeDraftId: "d1",
    amountMismatch: { reviewState: "pending", expectedBaseUnits: 50004317, receivedBaseUnits: 50000000, carriesReference: false,
      acceptBlocked: "A different amount without the payment reference cannot be accepted." },
  };
  const fakeFetch = (async () => new Response(JSON.stringify(payload), { status: 200 })) as unknown as typeof fetch;
  const tools = send21Tools({ apiKey: "s21_test", fetch: fakeFetch });
  const out: any = await tools.send21GetPayLinkStatus.execute!({ paymentRequestId: "3f1c0f5e-0000-4000-8000-000000000001" } as any, { toolCallId: "1", messages: [] } as any);
  assert.equal(out.activeDraftId, "d1");
  assert.equal(out.amountMismatch.carriesReference, false);
  assert.match(out.amountMismatch.nextStep, /only decline it/);
});

test("status without a mismatch has no amountMismatch", async () => {
  const fakeFetch = (async () => new Response(JSON.stringify({ status: "Open", draftStatus: "AwaitingPayment" }), { status: 200 })) as unknown as typeof fetch;
  const tools = send21Tools({ apiKey: "s21_test", fetch: fakeFetch });
  const out: any = await tools.send21GetPayLinkStatus.execute!({ paymentRequestId: "3f1c0f5e-0000-4000-8000-000000000001" } as any, { toolCallId: "1", messages: [] } as any);
  assert.equal("amountMismatch" in out, false);
});
