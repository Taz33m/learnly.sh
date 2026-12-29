// Test browsers don't get the OS launch event. Read only the throwaway profile created by the test.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function playerAddress(home, result) {
  const { url, control } = JSON.parse(readFileSync(join(home, "server.json")));
  assert.equal(result.browser, "disabled");
  assert.ok(!("url" in result));
  assert.ok(!JSON.stringify(result).includes(new URL(url).pathname.split("/")[1]), "CLI exposed the player key");
  assert.ok(control && !JSON.stringify(result).includes(control), "CLI exposed shutdown control");
  return result.lesson ? url + "?lesson=" + result.lesson : url;
}
