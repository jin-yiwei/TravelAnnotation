"use strict";
const clamp = (x, l, h) => Math.min(h, Math.max(l, x));
const rad = Math.PI / 180,
  merc = (y) => Math.asinh(Math.tan(clamp(y, -85.05, 85.05) * rad)) / rad,
  inv = (v) => Math.atan(Math.sinh(v * rad)) / rad;
const delta = (x) => x - 360 * Math.round(x / 360),
  warp = (x, c) => c + delta(x - c),
  cos = (y) => Math.max(0.18, Math.cos((y * Math.PI) / 180));
const hypot = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]),
  mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
function routePath(P) {
  let q = [],
    x = P.a[0]?.x || 0;
  P.a.forEach((p, i) => {
    let pts = i ? [...p.v, [p.x, p.y]] : [[p.x, p.y]];
    let knots = pts.map(([u, v], n) => [(x = warp(u, x)), v, i, n]);
    if (!i || !p.v.length) {
      for (let t of knots) q.push(t);
      return;
    }
    let nodes = [q.at(-1), ...knots].map(([x, y]) => [x, merc(y)]);
    let edges = knots.map((_, j) => {
      let a = nodes[j],
        b = nodes[j + 1],
        u = b[0] - a[0],
        v = b[1] - a[1],
        d = Math.hypot(u, v);
      return [u / (d || 1), v / (d || 1), d];
    });
    // Shared tangent direction, with shorter handles next to closely spaced points.
    let tangents = nodes.map((_, j) => {
      let a = edges[j - 1],
        b = edges[j];
      if (!a || !b) return null;
      let x = a[0] + b[0],
        y = a[1] + b[1],
        d = Math.hypot(x, y);
      return d < 1e-6 ? [0, 0] : [x / d, y / d];
    });
    edges.forEach(([x, y, d], j) => {
      let a = nodes[j],
        b = nodes[j + 1];
      function handle(k, neighbor) {
        let t = tangents[k];
        if (!t) return null;
        let f =
          Math.min(0.49, 0.66 / (1 + Math.max(0, t[0] * x + t[1] * y))) *
          Math.min(d, Math.sqrt(d * neighbor[2]));
        return [t[0] * f, t[1] * f];
      }
      let u = handle(j, edges[j - 1]),
        v = handle(j + 1, edges[j + 1]);
      if (!u) u = v.map((w, h) => (b[h] - a[h] - w) / 2);
      if (!v) v = u.map((w, h) => (b[h] - a[h] - w) / 2);
      let n = Math.min(
        96,
        Math.max(20, Math.ceil(Math.sqrt(d * P.z * cos(P.y) * 1.6))),
      );
      for (let k = 1; k < n; k++) {
        let t = k / n,
          l = 1 - t;
        function cubic(h) {
          return (
            a[h] +
            t * t * (3 - 2 * t) * (b[h] - a[h]) +
            3 * t * l * (l * u[h] - t * v[h])
          );
        }
        q.push([cubic(0), clamp(inv(cubic(1)), -85.05, 85.05), i, j]);
      }
      q.push(knots[j]);
    });
  });
  return q;
}
function routeDuration(points) {
  if (points.length < 2) return 0;
  return points.slice(1).reduce((a, p) => a + p.d, 1);
}
function dimensions(key, aspect) {
  let height = key === 854 ? 480 : (key * 9) / 16;
  return aspect === 1
    ? [height, key]
    : aspect === 2
      ? [(height * 4) / 3, height]
      : [key, height];
}
function exportSpec(key, fps, aspect, seconds) {
  const [w, h] = dimensions(key, aspect),
    n = Math.round(seconds * fps);
  const mbps =
    { 640: 1.5, 854: 2.5, 1280: 6, 1920: 14, 2560: 24, 3840: 46 }[key] *
    (aspect === 2 ? 0.8 : 1);
  const bitrate = Math.round(mbps * 1e6 * Math.sqrt(fps / 25));
  const level =
    key === 3840
      ? fps > 30
        ? "34"
        : "33"
      : key === 2560
        ? fps > 30
          ? "33"
          : "32"
        : fps > 30
          ? "2a"
          : "28";
  return { w, h, fps, n, bitrate, codec: "avc1.6400" + level };
}

// Keep UTF-16 offsets aligned when folding dotted I. Match whole labels first.
function placeSearch(tsv, legacy) {
  const fold = (s) => s.replaceAll("İ", "I").toLowerCase();
  const index = fold(tsv);
  const oldKeys = legacy.map(([, , name, en]) => [fold(name), fold(en)]);
  return (input) => {
    const q = fold(input.trim());
    if (!q || /[\t\r\n]/.test(q)) return [];
    const hits = [],
      aliases = [];
    const seen = new Set();
    function collect(needle, exact) {
      let offset = 0;
      while (hits.length < 7) {
        const pos = index.indexOf(needle, offset);
        if (pos < 0) break;
        offset = pos + needle.length;
        if (
          exact &&
          offset < index.length &&
          index[offset] !== "\t" &&
          index[offset] !== "\n"
        )
          continue;
        const end = index.indexOf("\n", pos);
        const start = index.lastIndexOf("\n", pos) + 1;
        offset = end < 0 ? index.length : end + 1;
        if (seen.has(start)) continue;
        const line = tsv.slice(start, end < 0 ? undefined : end);
        const [x, y, country, ...names] = line.split("\t");
        if (!names.some((n) => (exact ? fold(n) === q : fold(n).includes(q))))
          continue;
        const target =
          exact && fold(names[0]) !== q && fold(names[1]) !== q
            ? aliases
            : hits;
        if (target.length < 7)
          target.push([+x, +y, names[0], names[1], country]);
        seen.add(start);
      }
    }
    function fallback(exact) {
      for (let i = 0; i < legacy.length && hits.length < 7; i++) {
        if (!oldKeys[i].some((n) => (exact ? n === q : n.includes(q))))
          continue;
        const [x, y, n, en] = legacy[i];
        if (
          !hits.some(
            ([u, v]) => Math.abs(u - x) < 0.15 && Math.abs(v - y) < 0.15,
          )
        )
          hits.push([x, y, n, en, ""]);
      }
    }
    collect("\t" + q, true);
    hits.push(...aliases.slice(0, 7 - hits.length));
    fallback(true);
    collect(q, false);
    fallback(false);
    return hits;
  };
}
