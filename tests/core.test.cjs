const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
const { routePath, routeDuration, mix, exportSpec, inv, merc, warp } =
  vm.runInNewContext(
    readFileSync("src/core.js", "utf8") +
      "\n;({routePath,routeDuration,mix,exportSpec,inv,merc,warp})",
  );
test("Mercator round trip and polar clamp", () => {
  for (const y of [-85, 0, 31.2, 85])
    assert.ok(Math.abs(inv(merc(y)) - y) < 1e-9);
  assert.equal(merc(90), merc(85.05));
});
test("Short antimeridian crossing", () => {
  assert.equal(warp(-179, 179), 181);
  const path = routePath({
    a: [
      { x: 179, y: 0 },
      { x: -179, y: 1, v: [] },
    ],
  });
  assert.equal(path[1][0] - path[0][0], 2);
});
test("Curves preserve waypoints and handle zero-length segments", () => {
  const a = [
    { x: 0, y: 0 },
    {
      x: 4,
      y: 5,
      v: [
        [1, 2],
        [1, 2],
        [2, 3],
      ],
    },
  ];
  const path = routePath({ a, y: 31, z: 900 });
  assert.ok(path.length > 10 && path.every((p) => p.every(Number.isFinite)));
  for (const [x, y] of [...a[1].v, [4, 5]])
    assert.ok(path.some((p) => p[0] === x && p[1] === y));
});
test("Motion interpolation and one second end hold", () => {
  assert.deepEqual([...mix([2, 1], [6, 7], 0.5)], [4, 4]);
  assert.equal(routeDuration([]), 0);
  assert.equal(routeDuration([{}]), 0);
  assert.equal(routeDuration([{}, { d: 2 }, { d: 3.5 }]), 6.5);
});
test("All export sizes and frame rates", () => {
  for (const [key, height] of [
    [640, 360],
    [854, 480],
    [1280, 720],
    [1920, 1080],
    [2560, 1440],
    [3840, 2160],
  ]) {
    for (const fps of [24, 25, 30, 50, 60])
      for (const aspect of [0, 1, 2]) {
        const s = exportSpec(key, fps, aspect, 2.5);
        assert.deepEqual(
          [s.w, s.h],
          [
            [key, height],
            [height, key],
            [(height * 4) / 3, height],
          ][aspect],
        );
        assert.equal(s.n, Math.round(2.5 * fps));
        assert.ok(s.bitrate > 0);
      }
  }
  assert.equal(exportSpec(3840, 25, 0, 1).bitrate, 46000000);
  assert.equal(exportSpec(3840, 60, 0, 1).codec, "avc1.640034");
});
