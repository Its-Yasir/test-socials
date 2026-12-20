import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { searchTweets, getUserTweets } from "../src/lib/twitterApi.ts";

function setup(t, key = "new") {
  const saved = process.env;
  process.env = { ...saved, TWITTER_API_KEY: "legacy", X_READ_KEY: key, X_READ_ORIGIN: "https://read.example/" };
  t.after(() => { process.env = saved; });
  return t.mock.method(globalThis, "fetch", async () => Response.json({ tweets: [] }));
}

test("search and timeline share the explicit pair and preserve opaque cursors", async t => {
  const request = setup(t);
  await searchTweets({ query: "A & B", cursor: "a+b/c" });
  await getUserTweets({ userName: "alice", cursor: "a+b/c" });
  assert.equal(request.mock.callCount(), 2);
  for (const { arguments: [input, init] } of request.mock.calls) {
    const url = new URL(input);
    assert.equal(url.origin, "https://read.example");
    assert.equal(url.searchParams.get("cursor"), "a+b/c");
    assert.equal(init.headers["X-API-Key"], "new");
    assert.equal(init.redirect, "error");
  }
});

test("incomplete settings cannot send the legacy key", async t => {
  const request = setup(t, "");
  await assert.rejects(searchTweets({ query: "test" }), /X_READ_KEY/);
  assert.equal(request.mock.callCount(), 0);
});

test("retired service is reported without echoing the response body", async t => {
  const request = setup(t, "");
  process.env.X_READ_ORIGIN = "";
  request.mock.mockImplementation(async () => new Response("private text", { status: 410 }));
  await assert.rejects(getUserTweets({ userName: "alice" }), error =>
    error.message.includes("410") && !error.message.includes("private text"));
  assert.equal(new URL(request.mock.calls[0].arguments[0]).origin, "https://api.twitterapi.io");
});

test("CLI uses the selected host, prints nested counts and never prints key prefixes", () => {
  const script = fileURLToPath(new URL("../scripts/fetch_twitter_posts.js", import.meta.url));
  const mock = `
    import fs from "node:fs";
    fs.writeFileSync = () => {};
    globalThis.fetch = async (url, options) => {
      console.log("HOST", new URL(url).origin);
      console.log("CORRECT_KEY", options.headers["X-API-Key"] === "fixture-new");
      return Response.json({ data: { tweets: [{ id: "42" }] } });
    };
  `;
  const result = execFileSync(process.execPath, ["--import", "data:text/javascript," + encodeURIComponent(mock), script, "user", "alice"], {
    encoding: "utf8",
    env: { TWITTER_API_KEY: "fixture-old", X_READ_ORIGIN: "https://read.example", X_READ_KEY: "fixture-new" },
  });
  assert.match(result, /HOST https:\/\/read.example/);
  assert.match(result, /CORRECT_KEY true/);
  assert.match(result, /Total Tweets Fetched: 1/);
  assert.doesNotMatch(result, /fixture-/);
});
