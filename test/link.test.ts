import assert from "node:assert/strict";
import test from "node:test";

import { webLink } from "../src/utils/link";

test("only full web addresses in an entry become links", () => {
  assert.equal(webLink("https://x.com/agent/status/1"), "https://x.com/agent/status/1");
  assert.equal(webLink(" http://example.com/post "), "http://example.com/post");
  const unsafe = ["javascript:alert(1)", " JaVaScript:alert(1)", "java\nscript:alert(1)", "data:text/html,hi", "example.com/post", "/staking", ""];
  for (const link of unsafe) assert.equal(webLink(link), null, link);
});
