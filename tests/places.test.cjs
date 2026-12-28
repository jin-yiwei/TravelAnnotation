const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { inflateSync } = require("node:zlib");
const vm = require("node:vm");
const placeSearch = vm.runInNewContext(
  readFileSync("src/core.js", "utf8") + "\n;placeSearch",
);
const read = (name) =>
  inflateSync(readFileSync("data/" + name + ".zlib")).toString();
const search = placeSearch(read("places"), JSON.parse(read("geo")).cities);

test("Offline lookup resolves cities, districts, towns and travel features", () => {
  for (const [q, x, y] of [
    ["北京", 116.4, 39.91],
    ["青岛", 120.38, 36.06],
    ["上海", 121.46, 31.22],
    ["嘉定区", 121.22, 31.37],
    ["安亭镇", 121.16, 31.3],
    ["  anTING ", 121.16, 31.3],
    ["巴厘岛", 115, -8.5],
    ["Bali", 115, -8.5],
    ["PVG", 121.81, 31.14],
    ["颐和园", 116.27, 40],
    ["西湖", 120.14, 30.25],
  ]) {
    const [u, v] = search(q)[0] ?? [];
    assert.ok(Math.abs(u - x) < 0.05 && Math.abs(v - y) < 0.05, q);
  }
});
test("Names outrank aliases and partial hits; old spellings remain searchable", () => {
  const lookup = placeSearch(
    "3\t4\tAA\tTestville\t\n5\t6\tBB\tİzmir\t\tTest\n1\t2\tCC\tTest\t",
    [[7, 8, "旧名", "Old"]],
  );
  assert.deepEqual(
    Array.from(lookup("test"), (row) => row[0]),
    [1, 5, 3],
  );
  assert.equal(lookup("旧名")[0][0], 7);
  assert.equal(lookup("AA").length, 0);
  assert.equal(lookup("3").length, 0);
  assert.equal(lookup(" ").length, 0);
  assert.equal(search("a").length, 7);
});
