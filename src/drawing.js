function map(ctx, x, y, z, unit, cols, layout) {
  const [sea, land, river, fg] = cols,
    dx = z * unit,
    dy = z,
    left = x - W / 2 / dx,
    right = x + W / 2 / dx,
    top = y + H / 2 / dy,
    bottom = y - H / 2 / dy;
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, W, H);
  for (
    let j = Math.floor((left + 180) / 360);
    j <= Math.floor((right + 180) / 360);
    j++
  ) {
    const X = (u) => W / 2 + (u + 360 * j - x) * dx,
      Y = (v) => H / 2 + (y - v) * dy;
    function features(set, fill, width) {
      ctx.beginPath();
      for (let row of set) {
        if (
          row[2] + 360 * j < left ||
          row[0] + 360 * j > right ||
          row[3] < bottom ||
          row[1] > top
        )
          continue;
        if ((row[2] - row[0]) * dx < 1 && (row[3] - row[1]) * dy < 1) continue;
        ctx.moveTo(X(row[4]), Y(row[5]));
        for (let k = 6; k < row.length; k += 2)
          ctx.lineTo(X(row[k]), Y(row[k + 1]));
      }
      if (width) {
        ctx.lineWidth = width;
        ctx.strokeStyle = fill;
        ctx.stroke();
      } else {
        ctx.fillStyle = fill;
        ctx.fill("evenodd");
      }
    }
    features(geo.land, land);
    ctx.strokeStyle = P.style === 2 ? "#ffffff12" : "#223e3a12";
    ctx.lineWidth = 1;
    ctx.beginPath();
    let step =
      [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 45, 90].find(
        (s) => s * z > 110,
      ) || 90;
    for (
      let i = Math.ceil(Math.max(left - 360 * j, -180) / step);
      i * step < Math.min(right - 360 * j, 180);
      i++
    ) {
      ctx.moveTo(X(i * step), Y(90));
      ctx.lineTo(X(i * step), Y(-90));
    }
    for (
      let i = Math.ceil(Math.max(bottom, -90) / step);
      i * step < Math.min(top, 90);
      i++
    ) {
      ctx.moveTo(X(-180), Y(i * step));
      ctx.lineTo(X(180), Y(i * step));
    }
    ctx.stroke();
    features(geo.lake, sea);
    ctx.lineJoin = "round";
    features(geo.river, river, clamp(z * 0.022, 0.65, 22));
    if (P.labels) {
      let places = [];
      ctx.font = '18px "Microsoft YaHei",sans-serif';
      ctx.fillStyle = fg;
      ctx.globalAlpha = 0.62;
      const pad = layout ? 120 : 0;
      const prev = layout ? (layout.cities ??= new Map()).get(j) || [] : [];
      const active = [];
      if (layout) layout.cities.set(j, active);
      for (const city of prev.concat(geo.cities)) {
        const [a, b, n] = city;
        let u = X(a),
          v = Y(b);
        if (
          u < 8 - pad ||
          v < 20 - pad ||
          u > W - 90 + pad ||
          v > H - 20 + pad ||
          places.some(
            ([px, py]) => Math.abs(px - u) < 160 && Math.abs(py - v) < 75,
          ) ||
          P.a.some((p) => p.n === n || Math.hypot(X(p.x) - u, Y(p.y) - v) < 110)
        )
          continue;
        if (layout) {
          active.push(city);
          ctx.globalAlpha =
            0.62 * clamp(Math.min(u, W - 80 - u, v - 16, H - v) / 42, 0, 1);
        }
        ctx.fillText("· " + n, u, v);
        places.push([u, v]);
      }
      ctx.globalAlpha = 1;
    }
  }
}
const art = [],
  mNames = ["空心圆", "实心圆", "旗标", "定位针"];
let active, selected, shapeTarget;
function marker(c, x, y, m = {}, factor = 1) {
  const color = m.col || P.ink;
  c.save();
  c.translate(x, y);
  c.scale(factor, factor);
  c.lineCap = c.lineJoin = "round";
  c.shadowColor = "#172e3855";
  c.shadowBlur = 4;
  c.shadowOffsetY = 2;
  let shape = m.kind || 0;
  const geom = new Path2D();
  if (shape <= 1) geom.arc(0, 0, 13, 0, 7);
  if (shape === 2) {
    geom.moveTo(0, 0);
    geom.lineTo(0, -42);
    geom.bezierCurveTo(13, -50, 21, -34, 38, -43);
    geom.lineTo(38, -19);
    geom.bezierCurveTo(24, -10, 12, -27, 0, -18);
    geom.closePath();
  }
  if (shape === 3) {
    geom.moveTo(0, 0);
    geom.bezierCurveTo(-7, -10, -20, -21, -20, -33);
    geom.arc(0, -33, 20, Math.PI, Math.PI * 2);
    geom.bezierCurveTo(20, -21, 7, -10, 0, 0);
  }
  c.lineWidth = shape === 2 ? 9 : 6;
  c.strokeStyle = "white";
  c.stroke(geom);
  c.shadowColor = "transparent";
  c.fillStyle = color;
  c.fill(geom);
  if (shape === 2) {
    c.lineWidth = 4;
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -42);
    c.stroke();
    c.fillStyle = "#0002";
    c.beginPath();
    c.moveTo(18, -41);
    c.lineTo(18, -18);
    c.lineTo(26, -17);
    c.lineTo(26, -39);
    c.fill();
  }
  if (shape === 0 || shape === 3) {
    c.beginPath();
    c.arc(0, shape ? -33 : 0, shape ? 8 : 7, 0, 7);
    c.fillStyle = "white";
    c.fill();
  }
  c.restore();
}
function pen(c, pts, total, style, size, ink, end) {
  if (pts.length < 2) return;
  c.save();
  c.lineJoin = c.lineCap = "round";
  let path = new Path2D();
  path.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) path.lineTo(...pts[i]);
  if (style !== 3) {
    if (style === 1) c.setLineDash([size * 2.25, size * 1.85]);
    if (style === 2) c.setLineDash([0.01, size * 2.7]);
    c.lineWidth = size * (style === 2 ? 1.38 : 1) + 4;
    c.strokeStyle = "#ffffffee";
    c.stroke(path);
    c.lineWidth -= 4;
    c.strokeStyle = ink;
    c.stroke(path);
  } else {
    // Lay a tapered centre stroke along arc length, then several fine bristles.
    let len = 0,
      A = ink.match(/\w\w/g).map((v) => parseInt(v, 16)),
      B = end.match(/\w\w/g).map((v) => parseInt(v, 16));
    const at = (t) =>
      "rgb(" + A.map((a, i) => Math.round(a + (B[i] - a) * t)).join(",") + ")";
    let pieces = [],
      prev = pts[0],
      carry = 0,
      T = Math.max(total, 0.01);
    for (let i = 1; i < pts.length; i++) {
      let a = pts[i - 1],
        b = pts[i],
        d = hypot(a, b);
      if (!d) continue;
      len += d;
      if (i < pts.length - 1 && hypot(prev, b) < 2) continue;
      let steps = Math.min(150, Math.ceil(hypot(prev, b) / 8) || 1);
      for (let j = 0; j < steps; j++) {
        let u = mix(prev, b, j / steps),
          v = mix(prev, b, (j + 1) / steps),
          k = clamp((carry + ((len - carry) * (j + 0.5)) / steps) / T, 0, 1);
        if (
          Math.min(u[0], v[0]) > W + 40 ||
          Math.min(u[1], v[1]) > H + 40 ||
          Math.max(u[0], v[0]) < -40 ||
          Math.max(u[1], v[1]) < -40
        )
          continue;
        let w =
          size *
          (0.55 + 1.54 * Math.pow(Math.sin(Math.PI * k), 0.52)) *
          (1 + 0.065 * Math.sin(k * 51) + 0.036 * Math.cos(k * 90));
        pieces.push([u, v, k, w, at(k)]);
      }
      prev = b;
      carry = len;
    }
    c.globalAlpha = 0.64;
    c.lineWidth = size * 1.55;
    c.strokeStyle = "#fff";
    c.stroke(path);
    for (let [u, v, k, w, col] of pieces) {
      c.globalAlpha = 0.91;
      c.lineWidth = w;
      c.strokeStyle = col;
      c.beginPath();
      c.moveTo(...u);
      c.lineTo(...v);
      c.stroke();
      let d = hypot(u, v) || 1,
        nx = (v[1] - u[1]) / d,
        ny = (u[0] - v[0]) / d;
      for (let j of [-3, -2, -1, 1, 2, 3]) {
        let shift =
          w * (Math.sign(j) * 0.44 + j * 0.084 + 0.019 * Math.sin(93 * k + j));
        c.lineWidth = Math.max(0.5, w * 0.072);
        c.globalAlpha = 0.47 + 0.21 * Math.sin(j * 13 + 71 * k);
        c.beginPath();
        c.moveTo(u[0] + nx * shift, u[1] + ny * shift);
        c.lineTo(v[0] + nx * shift, v[1] + ny * shift);
        c.stroke();
      }
    }
  }
  c.restore();
}
function stamp(c, m, x, y, heading, p = {}) {
  c.save();
  c.translate(x, y);
  let turn = p.orient ?? (m === 3 ? 1 : 0),
    scale = (p.scale || 100) / 100;
  if (turn === 1) c.rotate(heading);
  if (turn === 0 && Math.cos(heading) < 0) c.scale(-1, 1);
  c.scale(scale, scale);
  const img = art[p.pic],
    navy = "#153747",
    glass = "#37748a",
    gold = "#ffbd54",
    red = "#e95035",
    foam = "#f9fcf6";
  c.shadowColor = "#142f4260";
  c.shadowBlur = 6;
  c.shadowOffsetY = 3;
  if (img) {
    if (turn !== 2) c.rotate(((p.front || 0) * Math.PI) / 2);
    let s = 94 / Math.max(img.width, img.height);
    c.drawImage(
      img,
      (-img.width * s) / 2,
      (-img.height * s) / 2,
      img.width * s,
      img.height * s,
    );
    c.restore();
    return;
  }
  c.lineCap = c.lineJoin = "round";
  function poly(d, f, edge = "", w = 2) {
    let path = new Path2D(d);
    if (f) {
      c.fillStyle = f;
      c.fill(path);
    }
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = w;
      c.stroke(path);
    }
  }
  function box(x, y, w, h, r, f) {
    c.fillStyle = f;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function disk(x, y, r, f) {
    c.fillStyle = f;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
  function rim(d, f) {
    poly(d, "white", "white", 10);
    c.shadowColor = "transparent";
    poly(d, f, navy, 2.8);
  }
  if (m === 0) {
    rim(
      "M-42 12V-6Q-43 -15 -35 -16L-29 -23H5Q12 -23 25 -7L38 -4Q43 -3 43 6V14H-40Z",
      gold,
    );
    box(-26, -30, 27, 7, 2, "#bc5f38");
    box(-21, -31, 3, 8, 1, navy);
    box(-7, -31, 3, 8, 1, navy);
    box(-31, -18, 18, 13, 3, navy);
    poly("M-9 -18H4Q8 -18 18 -5H-9Z", navy);
    poly("M-28 -16H-20L-26 -8H-28Z M-7 -16H3L-4 -7H-7Z", "#93d7dd");
    box(-40, 6, 81, 8, 2, "#e98029");
    box(-9, -2, 7, 2, 1, navy);
    box(34, 0, 7, 5, 2, foam);
    box(-44, 10, 89, 5, 2, navy);
    for (let x of [-25, 25]) {
      disk(x, 14, 12, "white");
      disk(x, 14, 10, navy);
      disk(x, 14, 5, "#9ebec5");
      disk(x, 14, 2, foam);
    }
  } else if (m === 1) {
    rim("M-45 -18H11Q22 -18 33 -6L44 6Q48 16 32 16H-45Z", foam);
    poly("M8 -15H14Q22 -15 33 0H16Z", navy);
    poly("M-44 6H39Q35 12 19 12H-44Z", "#128e91");
    for (let i = -40; i < 6; i += 12) box(i, -11, 9, 11, 2, navy);
    box(-44, 16, 76, 4, 2, navy);
    box(-39, -23, 32, 4, 2, navy);
    poly("M-23 -23L-31 -31H-10", "", navy, 3);
    box(35, 3, 6, 3, 1, gold);
  } else if (m === 2) {
    rim(
      "M-36 -2V-15H-22V-28H-9V-16H4V-24H16V-13H29V-3L44 -5L30 16H-28L-43 -2Z",
      foam,
    );
    box(-21, -27, 11, 7, 1, red);
    box(6, -22, 8, 6, 1, glass);
    for (let i = -31; i < 26; i += 10) box(i, -12, 7, 7, 1, navy);
    poly("M-41 0H18L42 -4L30 16H-28Z", red, navy, 2);
    poly("M-32 10H33L30 16H-28Z", navy);
    disk(23, 4, 3, foam);
    for (let j = 0; j < 2; j++)
      poly(
        "M-36 " + (19 + j * 7) + " q8 5 16 0t16 0t16 0t16 0",
        "",
        j ? "#49aeb8" : navy,
        3,
      );
  } else if (m === 3) {
    rim(
      "M47 0Q44 -6 33 -7L12 -8L-11 -41H-20L-9 -7L-31 -5L-41 -16H-46L-42 0L-46 16H-41L-31 5L-9 7L-20 41H-11L12 8L33 7Q44 6 47 0Z",
      foam,
    );
    poly("M-30 -5L-40 -14H-44L-40 0L-44 14H-40L-30 5Z", red);
    poly("M32 -5Q41 0 32 5L29 3Q35 0 29 -3Z", navy);
    for (let j of [-1, 1]) {
      box(-3, j * 20 - 3, 12, 6, 2, glass);
      box(-17, j * 36 - 2, 8, 4, 1, red);
      for (let i = -19; i <= 23; i += 6) disk(i, j * 3, 1.4, glass);
    }
  } else {
    disk(5, -31, 11, "white");
    disk(5, -31, 9, navy);
    box(-23, -17, 17, 24, 5, gold);
    poly(
      "M-10 -10L-2 -15L10 0L21 2M-3 -12L-7 8L9 18L14 32M-7 7L-18 28L-26 31M22 -4L18 32",
      "",
      navy,
      7,
    );
    poly("M-3 -13L-6 1", "", red, 14);
    box(-4, -39, 17, 4, 2, gold);
  }
  c.restore();
}
function chip(w, h, label, draw, action) {
  let b = document.createElement("button"),
    v = document.createElement("canvas");
  v.width = w * 2;
  v.height = h * 2;
  v.style.width = w + "px";
  v.style.height = h + "px";
  let c = v.getContext("2d");
  c.scale(2, 2);
  draw(c);
  b.append(v);
  if (label) b.append(document.createTextNode(label));
  b.onclick = action;
  return b;
}
function iconButton(p, i) {
  let b = chip(
    31,
    30,
    "",
    (c) =>
      marker(
        c,
        p.symbol?.kind === 2 ? 8 : 15,
        p.symbol?.kind >= 2 ? 26 : 15,
        p.symbol,
        0.44,
      ),
    () => showMarker(i),
  );
  b.className = "pointStyle";
  b.title = "标记形状与颜色";
  return b;
}
function routeOnly(p) {
  return p.m === NO_VEHICLE && !art[p.pic];
}
function traceSymbol(c, x, y, scale) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.strokeStyle = P.ink;
  c.lineWidth = 4;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(-19, 8);
  c.bezierCurveTo(-12, -20, 9, 19, 19, -9);
  c.stroke();
  c.restore();
}
function vehicleButton(p) {
  let b = chip(
    38,
    30,
    "",
    (c) =>
      routeOnly(p)
        ? traceSymbol(c, 19, 15, 0.68)
        : stamp(c, p.m, 19, 15, 0, { ...p, scale: 34 }),
    () => showFleet(p),
  );
  b.className = "vehicle";
  b.title = routeOnly(p) ? "仅轨迹 · 点击选择交通工具" : "交通工具 · 上传图片";
  b.setAttribute("aria-label", b.title);
  return b;
}
function styleRow(el, p, i) {
  el.querySelector(".num").after(iconButton(p, i));
  if (i) {
    let s = el.querySelector(".leg select");
    s.hidden = true;
    s.before(vehicleButton(p));
  }
}
function showMarker(i, j) {
  stopPlayback();
  active = P.a[i];
  shapeTarget = j === undefined ? active.symbol || {} : active.v[j][2] || {};
  $("markHeading").textContent =
    j === undefined ? active.n || "地点标记" : "途经点标记";
  $("allMarks").hidden = j !== undefined;
  $("hideMark").hidden = j === undefined;
  function commit(diff) {
    let m = { ...shapeTarget, ...diff };
    shapeTarget = m;
    if (j === undefined) active.symbol = m;
    else active.v[j][2] = m;
    refresh();
    render();
  }
  function refresh() {
    let color = shapeTarget.col || P.ink;
    $("markInk").value = color;
    $("shapes").replaceChildren(
      ...mNames.map((n, k) => {
        let b = chip(
          62,
          54,
          n,
          (c) =>
            marker(
              c,
              k === 2 ? 18 : 31,
              k >= 2 ? 47 : 27,
              { kind: k, col: color },
              0.8,
            ),
          () => {
            snap();
            commit({ kind: k });
          },
        );
        b.classList.toggle(
          "chosen",
          (shapeTarget.kind || 0) === k &&
            (j === undefined || !!active.v[j][2]),
        );
        return b;
      }),
    );
    $("swatches").replaceChildren(
      ...[
        "#e84328",
        "#f49b1a",
        "#007565",
        "#1169cf",
        "#893cca",
        "#182b40",
        "#ffffff",
      ].map((col) => {
        let b = document.createElement("button");
        b.style.background = col;
        b.title = col;
        b.classList.toggle("chosen", col === color);
        b.onclick = () => {
          snap();
          commit({ col });
        };
        return b;
      }),
    );
  }
  $("markInk").oninput = (e) => {
    if (!e.target.dataset.touched) snap();
    e.target.dataset.touched = 1;
    commit({ col: e.target.value });
  };
  $("markInk").onchange = (e) => delete e.target.dataset.touched;
  $("inherit").onclick = () => {
    snap();
    commit({ col: null });
  };
  $("hideMark").onclick = () => {
    snap();
    active.v[j].length = 2;
    $("markerBox").close();
  };
  $("allMarks").onclick = () => {
    snap();
    for (let p of P.a) p.symbol = { ...shapeTarget };
    $("markerBox").close();
  };
  refresh();
  $("markerBox").showModal();
}
function showFleet(p) {
  stopPlayback();
  selected = p;
  fleetRefresh();
  $("vehicleBox").showModal();
}
function fleetRefresh() {
  let p = selected;
  $("fleet").replaceChildren(
    ...[NO_VEHICLE, 0, 1, 2, 3, 4].map((i) => {
      const n = tools[i];
      let b = chip(
        56,
        47,
        n,
        (c) =>
          i === NO_VEHICLE
            ? traceSymbol(c, 28, 24, 1)
            : stamp(c, i, 28, 24, 0, { scale: 53 }),
        () => {
          snap();
          p.m = i;
          p.pic = null;
          p.orient = null;
          p.front = 0;
          fleetRefresh();
          render();
        },
      );
      b.classList.toggle("chosen", p.m === i && !art[p.pic]);
      return b;
    }),
  );
  $("extras").replaceChildren(
    ...art.map((img, i) => {
      let b = chip(
        54,
        48,
        "",
        (c) => stamp(c, 0, 27, 24, 0, { scale: 49, pic: i }),
        () => use(i),
      );
      b.classList.toggle("chosen", p.pic === i);
      b.title = "使用本次导入的图片";
      return b;
    }),
  );
  $("vehicleSettings").hidden = routeOnly(p);
  $("vehicleNote").textContent = routeOnly(p)
    ? "本段只绘制路线，镜头可跟随轨迹前端移动。"
    : "本段缩放会叠加全程图标大小。图片仅在本页使用。";
  if (routeOnly(p)) return;
  $("scale").value = p.scale || 100;
  $("pct").textContent = $("scale").value + "%";
  $("orient").selectedIndex = p.orient ?? (p.m === 3 ? 1 : 0);
  $("front").selectedIndex = p.front || 0;
  $("flipRow").hidden = !art[p.pic] || p.orient === 2;
  let c = $("sample").getContext("2d");
  c.clearRect(0, 0, 240, 200);
  stamp(c, p.m, 120, 100, 0, { ...p, scale: (p.scale || 100) * 0.94 });
}
function use(i) {
  snap();
  Object.assign(selected, {
    pic: i,
    front: 0,
    orient: selected.m === 3 ? 1 : 0,
  });
  fleetRefresh();
  render();
}
$("upload").onclick = () => $("asset").click();
async function readVector(f) {
  let text = (await f.text())
    .trim()
    .replace(/^\x60{3}(?:svg|xml|html)?\s*|\s*\x60{3}$/gi, "")
    .trim();
  text = text
    .replace(/\\</g, "<")
    .replace(/\\[ \t]*$/gm, "")
    .replace(/^(?:\s*&#x20;)+/gm, "")
    .trim();
  const ns = "http://www.w3.org/2000/svg";
  text = text.replace(
    "[http://www.w3.org/2000/svg](http://www.w3.org/2000/svg)",
    ns,
  );
  if (/<!DOCTYPE|<!ENTITY/i.test(text))
    throw Error("请移除 SVG 中的 DOCTYPE 或实体声明。");
  const doc = new DOMParser().parseFromString(text, "image/svg+xml"),
    root = doc.documentElement;
  if (root.localName !== "svg" || doc.querySelector("parsererror"))
    throw Error("SVG 语法错误，请检查起止标签和引号。");
  if (root.namespaceURI !== ns)
    throw Error('请检查 SVG 首行，使用 xmlns="' + ns + '"。');
  for (let el of doc.querySelectorAll("*")) {
    if (
      /^(script|foreignObject|animate.*|set|iframe|object|embed)$/i.test(
        el.localName,
      )
    )
      throw Error("请使用不含脚本和动画的静态 SVG。");
    for (const attr of el.attributes)
      if (
        /^on/i.test(attr.localName) ||
        (attr.localName === "href" && !attr.value.trim().startsWith("#"))
      )
        throw Error("SVG 不能包含事件或外部引用。");
  }
  const box = root.viewBox.baseVal;
  let w = box.width || parseFloat(root.getAttribute("width")) || 256,
    h = box.height || parseFloat(root.getAttribute("height")) || 256;
  if (!(w > 0 && h > 0 && Number.isFinite(w + h)))
    throw Error("SVG 尺寸无效。");
  if (!box.width || !box.height)
    root.setAttribute("viewBox", "0 0 " + w + " " + h);
  let k = 1024 / Math.max(w, h);
  root.setAttribute("width", Math.max(1, Math.round(w * k)));
  root.setAttribute("height", Math.max(1, Math.round(h * k)));
  const img = new Image(),
    url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(root)], {
        type: "image/svg+xml",
      }),
    );
  try {
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}
$("asset").onchange = async (e) => {
  const f = e.target.files[0],
    p = selected;
  e.target.value = "";
  if (!f) return;
  try {
    if (f.size > 16 * 1024 * 1024) throw Error("图片请控制在 16 MB 以内。");
    const vector = /\.(svg|txt)$/i.test(f.name) || f.type === "image/svg+xml";
    const img = vector ? await readVector(f) : await createImageBitmap(f);
    const v = document.createElement("canvas"),
      ratio = Math.min(1, 1024 / Math.max(img.width, img.height));
    v.width = Math.max(1, Math.round(img.width * ratio));
    v.height = Math.max(1, Math.round(img.height * ratio));
    const g = v.getContext("2d");
    g.drawImage(img, 0, 0, v.width, v.height);
    img.close?.();
    g.getImageData(0, 0, 1, 1);
    if (p === selected && $("vehicleBox").open) use(art.push(v) - 1);
  } catch (err) {
    alert(
      err instanceof DOMException
        ? "图片读取失败，请检查文件内容。"
        : err.message,
    );
  }
};
for (let id of ["orient", "front", "scale"]) {
  $(id).oninput = (e) => {
    if (!e.target.dataset.touched) snap();
    e.target.dataset.touched = 1;
    selected[id] = id === "scale" ? +e.target.value : e.target.selectedIndex;
    fleetRefresh();
    render();
  };
  $(id).onchange = (e) => delete e.target.dataset.touched;
}
for (let id of ["markerBox", "vehicleBox"])
  $(id).onclose = () => {
    let y = $("list").scrollTop;
    list();
    $("list").scrollTop = y;
    render();
  };
function pens() {
  $("pens").replaceChildren(
    ...["实线", "虚线", "点线", "渐变笔刷"].map((n, i) => {
      let b = chip(
        48,
        19,
        "",
        (c) =>
          pen(
            c,
            [
              [5, 10],
              [43, 10],
            ],
            38,
            i,
            3.5,
            P.ink,
            P.end,
          ),
        () => {
          snap();
          P.brush = i;
          pens();
          render();
        },
      );
      b.classList.toggle("chosen", i === P.brush);
      b.title = n;
      b.setAttribute("aria-label", n);
      return b;
    }),
  );
  $("end").hidden = P.brush !== 3;
}
