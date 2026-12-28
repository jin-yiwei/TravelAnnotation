let followLayout = null;
function render(canvas = cv, at = time, editingMode = edit, prepare = false) {
  const c = canvas.getContext("2d"),
    r = canvas.width / W,
    cols = palette[P.style === 1 ? 0 : P.style],
    unit = cos(P.y),
    z = P.z,
    dx = z * unit;
  c.setTransform(r, 0, 0, r, 0, 0);
  let arr = routePath(P),
    parts = [],
    offset = 0;
  handles = [];
  segs = [];
  if (!online()) pick = [];
  for (let i = 1; i < arr.length; i++) {
    let a = arr[i - 1],
      b = arr[i],
      id = b[2],
      d = Math.hypot((b[0] - a[0]) * unit, b[1] - a[1]) || 1e-10;
    if (!parts[id]) parts[id] = { len: 0, lines: [] };
    let f = parts[id];
    f.lines.push({ a, b, d, l: f.len });
    f.len += d;
  }
  let vehicle,
    heading,
    mode,
    full = [],
    done = [];
  for (let i = 1; i < parts.length; i++) {
    let f = parts[i],
      p = P.a[i],
      k = clamp((at - offset) / p.d, 0, 1),
      u = f.len * k;
    f.lines.forEach(({ a, b, d, l }, j) => {
      full.push(a);
      if (k > 0 && u >= l) done.push(a);
      if (!vehicle && k < 1 && u <= l + d) {
        vehicle = mix(a, b, clamp((u - l) / d, 0, 1));
        function sample(t) {
          const line = f.lines.find((h) => h.l + h.d >= t) || f.lines.at(-1);
          return mix(line.a, line.b, clamp((t - line.l) / line.d, 0, 1));
        }
        let span = Math.min(f.len * 0.085, 32 / z),
          before = sample(u - span),
          after = sample(u + span);
        heading = Math.atan2(
          before[1] - after[1],
          (after[0] - before[0]) * unit,
        );
        mode = p;
        done.push(vehicle);
      }
    });
    offset += p.d;
  }
  if (arr.length) {
    full.push(arr.at(-1));
    if (!vehicle) done.push(arr.at(-1));
  }
  let focus = !editingMode && P.cam && (vehicle || arr.at(-1)),
    x = focus ? focus[0] : P.x,
    y = focus ? focus[1] : P.y;
  let shift = arr.length
    ? 360 *
      Math.round(
        (x -
          (Math.min(...arr.map((t) => t[0])) +
            Math.max(...arr.map((t) => t[0]))) /
            2) /
          360,
      )
    : 0;
  let live = online(),
    project = ([u, v]) => [
      W / 2 + (u - x) * dx,
      H / 2 + (live ? (merc(y) - merc(v)) * dx : (y - v) * z),
    ],
    xy = ([u, v]) => project([u + shift, v]);
  const track = full.map(xy);
  let layout = null;
  if (focus) {
    const id = [W, H, r, dx, P.style, live, JSON.stringify(P.a)].join("|");
    if (
      followLayout?.id !== id ||
      followLayout.canvas !== canvas ||
      at < followLayout.time
    ) {
      followLayout = { id, canvas };
      last = "";
    }
    layout = followLayout;
    layout.time = at;
  } else if (followLayout) {
    followLayout = null;
    last = "";
  }
  if (live && ready) {
    setTerrain();
    camera(x, y, dx, r);
    if (prepare) return;
    let key =
      "vector" +
      (layout ? at + "|" : "") +
      P.style +
      recent +
      JSON.stringify(
        P.a.map((p) => [p.x, p.y, p.n, p.v.map((a) => a.slice(0, 2))]),
      );
    if (last !== key || painted !== recent || !ml.areTilesLoaded()) {
      base.width = canvas.width;
      base.height = canvas.height;
      let g = base.getContext("2d");
      g.scale(r, r);
      g.drawImage(ml.getCanvas(), 0, 0, W, H);
      pick = [];
      cartography(g, x, y, dx, project, track, layout);
      last = key;
    }
    c.drawImage(base, 0, 0, W, H);
  } else {
    let key = [x, y, z, unit, P.style, r, JSON.stringify(P.a)].join("|");
    if (key !== last) {
      base.width = canvas.width;
      base.height = canvas.height;
      let g = base.getContext("2d");
      g.scale(r, r);
      map(g, x, y, z, unit, cols, layout);
      last = key;
    }
    c.drawImage(base, 0, 0, W, H);
  }
  let total =
    P.brush === 3
      ? track.reduce((s, q, i) => s + (i ? hypot(q, track[i - 1]) : 0), 0)
      : 0;
  pen(
    c,
    editingMode ? track : done.map(xy),
    total,
    P.brush,
    P.size,
    P.ink,
    P.end,
  );
  function dot(u, v, r, color, edge) {
    c.beginPath();
    c.arc(u, v, r, 0, 7);
    c.fillStyle = color;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = edge;
    c.stroke();
  }
  if (editingMode)
    for (let i = 1; i < parts.length; i++)
      parts[i].lines.forEach(({ a, b }, j) => {
        segs.push({ a: xy(a), b: xy(b), i, j: b[3] });
      });
  P.a.forEach((p, i) => {
    if (i)
      p.v.forEach(([x1, y1, m], j) => {
        let q = project([warp(x1, x), y1]);
        if (editingMode) handles.push({ q, i, j, m });
        if (m) marker(c, ...q, m);
        else if (editingMode) dot(...q, 6, "white", P.ink);
      });
  });
  let boxes = [];
  c.font = 'bold 26px "Microsoft YaHei",sans-serif';
  c.textAlign = "center";
  c.textBaseline = "middle";
  function choosePosition(p, cx, v, w, constrain) {
    let cy = v - 65;
    for (const d of p.symbol?.kind >= 2
      ? [-89, 65, -140, 120, -190, 175]
      : [-65, 65, -120, 120, -175, 175]) {
      const h = v + d;
      if (constrain && (h < 25 || h > H - 25)) continue;
      if (
        boxes.some(
          ([l, b, a]) =>
            Math.abs(h - b) < 49 && Math.abs(cx - l) < (w + a) / 2 + 4,
        )
      )
        continue;
      cy = h;
      break;
    }
    boxes.push([cx, cy, w]);
    return cy;
  }
  if (layout && !layout.offsets)
    layout.offsets = P.a.map((p) => {
      if (!p.n) return 0;
      const [u, v] = project([warp(p.x, x), p.y]);
      return (
        choosePosition(
          p,
          u,
          v,
          Math.min(410, c.measureText(p.n).width + 30),
          false,
        ) - v
      );
    });
  for (let i = 0; i < arr.length; i++) {
    let t = arr[i],
      id = t[2];
    if (arr[i + 1]?.[2] === id) continue;
    let q = xy(t),
      [u, v] = q,
      p = P.a[id];
    handles.unshift({ q, i: id, m: p.symbol });
    if (u < 0 || u > W || v < 0 || v > H) continue;
    marker(c, u, v, p.symbol);
    if (!p.n) continue;
    let w = Math.min(410, c.measureText(p.n).width + 30),
      cx = clamp(u, 12 + w / 2, W - 12 - w / 2),
      cy = v - 65;
    if (layout) cy = clamp(v + layout.offsets[id], 25, H - 25);
    else cy = choosePosition(p, cx, v, w, true);
    c.fillStyle = cols[3];
    c.beginPath();
    c.roundRect(cx - w / 2, cy - 22, w, 44, 10);
    c.fill();
    c.fillStyle = cols[4];
    c.fillText(p.n, cx, cy, w - 21);
  }
  if (vehicle && !routeOnly(mode) && (!editingMode || adjustingIcon))
    stamp(c, mode.m, ...xy(vehicle), heading, {
      ...mode,
      scale: ((mode.scale || 100) * P.icon) / 100,
    });
  c.textAlign = "start";
  c.textBaseline = "alphabetic";
  if (live && ready) {
    c.font = "16px sans-serif";
    c.fillStyle = "#ffffffcf";
    c.fillRect(W - 695, H - 30, 695, 30);
    c.fillStyle = "#284340";
    c.fillText(
      "OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors · Mapzen Terrain",
      W - 686,
      H - 10,
      678,
    );
  }
  if (canvas === cv) {
    $("clock").textContent =
      time.toFixed(2) + " / " + duration().toFixed(2) + " s";
    $("seek").max = duration();
    $("seek").value = time;
    $("edit").classList.toggle("active", edit);
    $("undo").disabled = !undoStack.length;
    for (let k of ["out", "play", "seek"]) $(k).disabled = P.a.length < 2;
    report();
  }
}
