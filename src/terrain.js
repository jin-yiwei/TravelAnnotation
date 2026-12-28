const reliefCache = new Map(),
  missingDEM = new Set();
const ramp = [
  [-100, 233, 231, 201],
  [20, 234, 236, 204],
  [130, 205, 225, 177],
  [380, 155, 199, 148],
  [760, 118, 173, 137],
  [1250, 153, 182, 133],
  [1800, 202, 197, 143],
  [2600, 219, 185, 142],
  [3900, 183, 148, 126],
  [5000, 220, 214, 205],
  [6100, 252, 253, 252],
];
async function alpine(req, ctrl) {
  const key = req.url.split("://")[1],
    [z, x, y] = key.split("_").map(Number);
  if (reliefCache.has(key)) return { data: reliefCache.get(key).slice(0) };
  const cv = document.createElement("canvas");
  cv.width = cv.height = 256;
  const g = cv.getContext("2d", { willReadFrequently: true }),
    h = new Float32Array(65536);
  try {
    let res = await fetch(
      "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/" +
        [z, x, y].join("/") +
        ".png",
      { signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(20000)]) },
    );
    if (!res.ok) throw Error();
    const img = await createImageBitmap(await res.blob(), {
      colorSpaceConversion: "none",
    });
    g.drawImage(img, 0, 0);
    img.close();
    let a = g.getImageData(0, 0, 256, 256).data;
    for (let i = 0; i < h.length; i++)
      h[i] = a[i * 4] * 256 + a[i * 4 + 1] + a[i * 4 + 2] / 256 - 32768;
    let meters =
        156543.03 /
        2 ** z /
        Math.cosh(Math.PI * (1 - (2 * (y + 0.5)) / 2 ** z)),
      factor =
        Math.max(1.25, Math.min(9, 2.3 * (meters / 130) ** 0.42)) / meters;
    let out = g.createImageData(256, 256),
      d = out.data;
    for (let i = 0; i < h.length; i++) {
      let u = i % 256,
        v = i >> 8,
        e = h[i],
        k = 1;
      while (k < ramp.length - 1 && e > ramp[k][0]) k++;
      let a = ramp[k - 1],
        b = ramp[k],
        t = clamp((e - a[0]) / (b[0] - a[0]), 0, 1);
      let dx =
        (h[u < 255 ? i + 1 : i] - h[u ? i - 1 : i]) *
        (u && u < 255 ? 0.5 : 1) *
        factor;
      let dy =
        (h[v < 255 ? i + 256 : i] - h[v ? i - 256 : i]) *
        (v && v < 255 ? 0.5 : 1) *
        factor;
      let shade =
        (0.66 + 0.57 * dx + 0.49 * dy) / Math.sqrt(1 + dx * dx + dy * dy) -
        0.66;
      let lum = 0;
      for (let j = 1; j <= 3; j++)
        lum +=
          (a[j] + (b[j] - a[j]) * t) *
          (j === 1 ? 0.2126 : j === 2 ? 0.7152 : 0.0722);
      for (let j = 1; j <= 3; j++)
        d[i * 4 + j - 1] =
          lum +
          1.15 * (a[j] + (b[j] - a[j]) * t - lum) +
          1.1 * shade * (shade > 0 ? 117 : 73);
      d[4 * i + 3] = e < -6 ? 0 : 255;
    }
    g.putImageData(out, 0, 0);
    missingDEM.delete(key);
  } catch (err) {
    if (ctrl.signal.aborted) throw err;
    console.warn(key, String(err));
    missingDEM.add(key);
    g.clearRect(0, 0, 256, 256);
  }
  const data = await (
    await new Promise((ok) => cv.toBlob(ok, "image/png"))
  ).arrayBuffer();
  if (!missingDEM.has(key)) {
    reliefCache.set(key, data.slice(0));
    if (reliefCache.size > 112)
      reliefCache.delete(reliefCache.keys().next().value);
  }
  return { data };
}
function setTerrain() {
  if (!ml || !ready || broken) return;
  let show = P.style === 0 ? "visible" : "none";
  if (ml.getLayoutProperty("alpine", "visibility") !== show) {
    ml.setLayoutProperty("alpine", "visibility", show);
    painted = "";
    last = "";
  }
}
const tilesUrl = "https://tiles.openfreemap.org/planet";
let ml,
  ready = false,
  broken = false,
  recent = "",
  painted = "",
  online = () => P.style < 2 && !broken;
let edition;
async function tile(req, ctrl) {
  const key = req.url.split("://")[1];
  if (!edition)
    edition = fetch(tilesUrl, { signal: AbortSignal.timeout(12000) })
      .then((r) => r.json())
      .then((d) => d.tiles[0])
      .catch((e) => {
        edition = null;
        throw e;
      });
  let [z, x, y] = key.split("_"),
    url = (await edition).replace("{z}", z).replace("{x}", x).replace("{y}", y);
  let r = await fetch(url, {
    signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(16000)]),
  });
  if (!r.ok && r.status !== 404) throw Error("地图网络异常");
  return {
    data: r.status === 404 ? new ArrayBuffer(0) : await r.arrayBuffer(),
  };
}
function initMap() {
  if (ml) return;
  try {
    let layers = [
      {
        id: "paper",
        type: "background",
        paint: { "background-color": "#f5f1e6" },
      },
    ];
    function layer(src, type, paint, filter = null, minzoom = 0) {
      let l = {
        id: "road" + layers.length,
        type,
        source: "osm",
        "source-layer": src,
        minzoom,
        paint,
      };
      if (filter) l.filter = filter;
      if (type === "line")
        l.layout = { "line-cap": "round", "line-join": "round" };
      layers.push(l);
    }
    const group = (...classes) => ["in", "class", ...classes],
      width = (a, b) => [
        "interpolate",
        ["linear"],
        ["zoom"],
        6,
        a * 0.45,
        10,
        a,
        15,
        b,
        19,
        b * 2,
      ];
    function fill(src, col, filter, op = 1) {
      layer(src, "fill", { "fill-color": col, "fill-opacity": op }, filter);
    }
    function line(src, color, w, filter, min = 0, opts = {}) {
      layer(
        src,
        "line",
        { "line-color": color, "line-width": w, ...opts },
        filter,
        min,
      );
    }
    fill("landcover", "#d3e4ce", group("wood", "forest"), 0.88);
    fill("landcover", "#e4ebcf", group("grass", "farmland", "grassland"));
    layers.push({
      id: "alpine",
      type: "raster",
      source: "elevation",
      layout: { visibility: P.style === 0 ? "visible" : "none" },
      paint: { "raster-opacity": 0.91, "raster-fade-duration": 0 },
    });
    fill(
      "landuse",
      "#e8e3d9",
      group("residential", "commercial", "industrial"),
    );
    fill("park", "#b1d9b7", null, 0.26);
    fill("water", "#84c6db");
    line("waterway", "#84c6db", width(3, 9), group("river", "canal"));
    line("waterway", "#9ecedc", width(1, 3), group("stream"), 11);
    layer("fillDummy", "fill", { "fill-opacity": 0 });
    layers.pop();
    line("boundary", "#a9a08d", 1.2, ["<=", "admin_level", 6], 4, {
      "line-dasharray": [4, 5],
      "line-opacity": 0.54,
    });
    fill("building", "#d9d7cd", null, 0.7);
    for (let [classes, col, outer, a, b, min] of [
      [
        ["minor", "service", "residential", "unclassified"],
        "#ffffff",
        "#d4d2c9",
        1.5,
        4,
        12,
      ],
      [["tertiary", "secondary"], "#fffdf7", "#c5c4b7", 2.3, 6, 9],
      [["primary", "trunk"], "#fffbda", "#c8ad76", 3.6, 9, 5],
      [["motorway"], "#ffc481", "#e0a16a", 4.6, 10, 4],
    ]) {
      line(
        "transportation",
        outer,
        width(a + 1.4, b + 2),
        group(...classes),
        min,
      );
      line("transportation", col, width(a, b), group(...classes), min);
    }
    line("transportation", "#8a959c", width(1.6, 3), group("rail"), 8, {
      "line-dasharray": [4, 2],
    });
    for (let k of ["place", "poi", "mountain_peak", "water_name"])
      layer(k, "circle", { "circle-radius": 0, "circle-opacity": 0 });
    maplibregl.addProtocol("way", tile);
    maplibregl.addProtocol("mountain", alpine);
    ml = new maplibregl.Map({
      container: "map",
      interactive: false,
      attributionControl: false,
      center: [P.x, P.y],
      zoom: 9.21,
      pixelRatio: 1,
      canvasContextAttributes: { preserveDrawingBuffer: true },
      fadeDuration: 0,
      style: {
        version: 8,
        sources: {
          elevation: {
            type: "raster",
            tileSize: 256,
            tiles: ["mountain://{z}_{x}_{y}"],
            maxzoom: 14,
          },
          osm: { type: "vector", tiles: ["way://{z}_{x}_{y}"], maxzoom: 14 },
        },
        layers,
      },
    });
    ml.on("error", (e) => {
      console.warn(e.error.message);
      if (!/abort/i.test(e.error.message)) mapFail();
    });
    ml.on("load", () => {
      ready = true;
      setTerrain();
      report();
      if (!loading) render();
    });
    ml.on("idle", () => {
      if (ready && !broken) {
        if (!loading) last = "";
        painted = recent;
        report();
        if (!loading && !playing) render();
      }
    });
  } catch (e) {
    console.warn(e);
    mapFail();
  }
}
function mapFail() {
  broken = true;
  last = "";
  report();
  if (!loading) render();
}
function visibleMissing() {
  if (!ml || !missingDEM.size) return false;
  const b = ml.getBounds(),
    z = Math.min(14, Math.round(ml.getZoom() + 1)),
    n = 2 ** z;
  for (let key of missingDEM) {
    const [level, x, y] = key.split("_").map(Number);
    if (level !== z) continue;
    const mid = warp(((x + 0.5) * 360) / n - 180, ml.getCenter().lng);
    if (
      mid + 180 / n >= b.getWest() &&
      mid - 180 / n <= b.getEast() &&
      inv(180 - (y * 360) / n) >= b.getSouth() &&
      inv(180 - ((y + 1) * 360) / n) <= b.getNorth()
    )
      return true;
  }
  return false;
}
function report() {
  $("network").textContent =
    P.style === 2
      ? "离线底图"
      : broken
        ? "地图加载失败 · 点击重试"
        : !ready || painted !== recent
          ? "加载底图…"
          : !P.style && visibleMissing()
            ? "部分地形缺失 · 点击重试"
            : "OpenStreetMap";
  $("network").style.color = broken && P.style < 2 ? "#be4b29" : "#53766e";
}
$("network").onclick = () => {
  if (!broken && (P.style || !visibleMissing())) return;
  missingDEM.clear();
  ml?.remove();
  ml = null;
  ready = false;
  broken = false;
  edition = null;
  recent = painted = "";
  initMap();
  render();
};
function camera(x, y, dx, r) {
  let zoom = clamp(Math.log2((dx * 360) / 512), 0, 18),
    key = [x, y, zoom, r].join("|");
  if (key === recent) return;
  recent = key;
  report();
  if (ml.getPixelRatio() !== r) ml.setPixelRatio(r);
  ml.jumpTo({ center: [x, clamp(y, -85, 85)], zoom });
  ml.redraw();
}
let pick = [];
function cartography(c, x, y, dx, xy, track, layout) {
  const pad = layout ? 110 : 0;
  let near = new Set();
  for (let i = 1; i < track.length; i++) {
    let [a, b] = track[i - 1],
      [u, v] = track[i];
    if (
      Math.max(a, u) < -60 ||
      Math.min(a, u) > W + 60 ||
      Math.max(b, v) < -50 ||
      Math.min(b, v) > H + 50
    )
      continue;
    let d = Math.min(500, Math.ceil(Math.hypot(a - u, b - v) / 12) || 1);
    for (let j = 0; j <= d; j++)
      near.add(
        Math.round((a + ((u - a) * j) / d) / 16) +
          Math.round((b + ((v - b) * j) / d) / 16) * 1000,
      );
  }
  function collision(u, v, w) {
    for (let i = Math.floor((u - w) / 16); i <= Math.ceil((u + w) / 16); i++)
      for (let j = -1; j <= 1; j++)
        if (near.has(i + (Math.round(v / 16) + j) * 1000)) return true;
    return false;
  }

  let z = ml.getZoom(),
    batch = [],
    used = [],
    taken = new Set(),
    stops = P.a.map((p) => xy([warp(p.x, x), p.y]));
  function push(u, v, name, rank, size, kind) {
    if (!name || typeof name !== "string" || name.length > 22) return;
    let q = xy([warp(u, x), v]);
    if (
      q[0] < 10 - pad ||
      q[0] > W - 10 + pad ||
      q[1] < 12 - pad ||
      q[1] > H - 15 + pad
    )
      return;
    batch.push({ origin: [u, v], q, name, rank, size, kind });
  }
  for (let src of [
    "place",
    "transportation_name",
    "poi",
    "water_name",
    "mountain_peak",
  ]) {
    if ((src === "poi" && z < 11) || (src === "mountain_peak" && z < 10))
      continue;
    let f = ml.querySourceFeatures("osm", { sourceLayer: src });
    for (let t of f) {
      let a = t.properties,
        cls = a.class,
        n = a["name:zh"] || a.name || a["name:en"],
        rank = {
          country: 0,
          state: 1,
          city: 2,
          town: 4,
          village: 7,
          suburb: 6,
          neighbourhood: 8,
        }[cls];
      if (
        src === "place" &&
        (rank === undefined ||
          (rank === 0 && z > 6) ||
          (rank === 1 && z > 9) ||
          (rank === 4 && z < 7) ||
          (rank >= 7 && z < 10))
      )
        continue;
      if (src === "transportation_name" && !a.ref && z < 12) continue;
      if (
        src === "poi" &&
        ![
          "attraction",
          "museum",
          "park",
          "railway",
          "station",
          "airport",
          "castle",
          "monument",
          "viewpoint",
          "ferry_terminal",
        ].includes(cls) &&
        z < 15
      )
        continue;
      let g = t.geometry,
        q = g.coordinates;
      if (g.type === "MultiLineString")
        q = q.reduce((a, b) => (a.length > b.length ? a : b), []);
      if (typeof q[0] !== "number") q = q[Math.floor(q.length / 2)];
      if (!q || typeof q[0] !== "number") continue;
      if (src === "transportation_name") {
        let ref = a.ref?.split(";")[0] || n;
        push(
          ...q,
          ref,
          /^G\d{3}$/.test(ref) ? 2.3 : 5.5,
          16,
          a.ref ? "ref" : "street",
        );
      } else if (src === "place")
        push(...q, n, rank, rank < 3 ? 25 : rank === 4 ? 20 : 16, "town");
      else
        push(
          ...q,
          n,
          src === "water_name" ? 3 : 7,
          17,
          src === "water_name" ? "water" : "poi",
        );
    }
  }
  c.save();
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  // Preserve geographic anchors and offsets across tile loads and camera motion.
  const retained = (layout?.labels || [])
    .map((item) => ({
      ...item,
      q: xy([warp(item.origin[0], x), item.origin[1]]),
    }))
    .filter(
      ({ q: [u, v], dy }) =>
        u >= -pad && u <= W + pad && v + dy >= -pad && v + dy <= H + pad,
    );
  const initial = !layout?.labels;
  if (layout) layout.labels = [];
  batch.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.name.localeCompare(b.name) ||
      a.q[0] - b.q[0] ||
      a.q[1] - b.q[1],
  );
  for (const item of retained.concat(batch)) {
    let {
      q: [u, v],
      name: n,
      size: s,
      kind: k,
    } = item;
    let badge = k === "ref",
      city = k === "town",
      poi = k === "poi";
    let alias = n.replace(/[县市区]$/, "");
    if (
      taken.has(alias) ||
      P.a.some(
        (p) => p.n.replace(/[县市区]$/, "") === n.replace(/[县市区]$/, ""),
      )
    )
      continue;
    c.font =
      (city || badge ? "600 " : "500 ") +
      s +
      'px "Microsoft YaHei", sans-serif';
    let w = c.measureText(n).width / 2 + 10;
    if (!layout && (u < w || u > W - w || v > H - 39)) continue;
    let anchor = v;
    let dy =
      item.dy ??
      (poi || badge || (city && s >= 23)
        ? [0, 34, -34, 59, -55, 86, -86]
        : [0]
      ).find(
        (o) =>
          v + o > 16 - pad &&
          v + o < H - 36 + pad &&
          !used.some(
            ([a, b, h]) =>
              Math.abs(a - u) < h + w + 10 && Math.abs(b - v - o) < 35,
          ) &&
          !stops.some(
            ([a, b]) =>
              Math.abs(a - u) < w + 65 && Math.abs(b - v - o + 24) < 93,
          ) &&
          !collision(u, v + o, w),
      );
    if (dy === undefined) continue;
    v += dy;
    if (layout) {
      const born = item.born ?? (initial ? -1 : layout.time);
      layout.labels.push({ ...item, dy, born });
      c.globalAlpha =
        clamp(Math.min(u - w, W - u - w, v - 15, H - 18 - v) / 42, 0, 1) *
        clamp((layout.time - born) / 0.2, 0, 1);
      if (!c.globalAlpha) {
        used.push([u, v, w]);
        taken.add(alias);
        continue;
      }
    }
    if (dy) {
      c.strokeStyle = "#6a7b7699";
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(u, anchor);
      c.lineTo(u, v);
      c.stroke();
    }
    if (city || poi) pick.push({ q: [u, v], origin: [u, anchor], name: n });
    used.push([u, v, w]);
    taken.add(alias);
    if (badge) {
      c.fillStyle = /^G\d{3}$/.test(n) ? "#bb654a" : "#468779";
      c.beginPath();
      c.roundRect(u - w, v - 12, w * 2, 24, 5);
      c.fill();
      c.fillStyle = "white";
    } else {
      c.strokeStyle = "#fffef6";
      c.lineWidth = 4;
      c.strokeText(n, u, v);
      c.fillStyle = city
        ? "#354b50"
        : poi
          ? "#995f34"
          : k === "water"
            ? "#13799e"
            : "#717367";
      if (city || poi) {
        c.beginPath();
        c.arc(u - w + 2, v, city ? 3.8 : 3, 0, 7);
        c.stroke();
        c.fill();
      }
    }
    c.fillText(n, u, v);
  }
  c.restore();
}
let unsaved = false;
