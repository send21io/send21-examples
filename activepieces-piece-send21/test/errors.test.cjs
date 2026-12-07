const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { HttpError } = require("@activepieces/pieces-common");
const { mapError } = require("../lib-dist/src/lib/common/client.js");

function httpError(status, body) {
  return new HttpError({ method: "POST", url: "https://send21.io/api/v1/drafts" }, { response: { status, data: body } });
}

describe("mapError", () => {
  it("turns a 429 into a try-later error", () => {
    const err = mapError(httpError(429, { title: "Too Many Requests" }));
    assert.match(err.message, /^429 try later/);
    assert.match(err.message, /Try again later; do not retry at once/);
  });

  it("still explains address_not_approved", () => {
    const err = mapError(httpError(422, { detail: "address_not_approved" }));
    assert.match(err.message, /not approved/);
  });
});
