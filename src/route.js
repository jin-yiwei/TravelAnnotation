window.addEventListener("beforeunload", (e) => {
  if (unsaved && P.a.length) {
    e.preventDefault();
    e.returnValue = "";
  }
});
function fit() {
  let a = routePath(P);
  if (!a.length) {
    P.x = home.x;
    P.y = home.y;
    P.z = 960;
    return;
  }
  let xx = a.map((t) => t[0]),
    yy = a.map((t) => t[1]),
    l = Math.min(...xx),
    r = Math.max(...xx),
    t = Math.max(...yy),
    b = Math.min(...yy);
  P.x = (l + r) / 2;
  P.y = online() ? inv((merc(t) + merc(b)) / 2) : (t + b) / 2;
  P.z =
    a.length === 1
      ? 960
      : clamp(
          Math.min(
            (W - 300) / ((r - l) * cos(P.y)),
            (H - 285) / (online() ? cos(P.y) * (merc(t) - merc(b)) : t - b),
          ),
          3.8,
          14500,
        );
}
function duration() {
  return routeDuration(P.a);
}
function stopPlayback() {
  playing = false;
  $("play").textContent = "▶ 预览";
}
function editing() {
  stopPlayback();
  edit = true;
  time = 0;
  render();
}
function aspectLayout() {
  const idx = P.aspect || 0;
  $("aspect").selectedIndex = idx;
  const [w, h] = [
    [1600, 900],
    [900, 1600],
    [1200, 900],
  ][idx];
  if (w === W && h === H) return;
  W = cv.width = w;
  H = cv.height = h;
  cv.style.width = idx ? "min(100%, " + (W / H) * 64 + "vh)" : "100%";
  Object.assign($("map").style, { width: W + "px", height: H + "px" });
  recent = painted = last = "";
  if (ml && !broken) ml.resize();
}
$("aspect").onchange = () => {
  snap();
  P.aspect = $("aspect").selectedIndex;
  aspectLayout();
  if (P.a.length > 1) fit();
  sync();
};
function sync() {
  updateIcon();
  stopPlayback();
  aspectLayout();
  edit = true;
  time = 0;
  for (let k of ["style", "cam"]) $(k).selectedIndex = P[k];
  pens();
  for (let k of ["ink", "size", "end"]) $(k).value = P[k];
  list();
  render();
}
function list() {
  $("count").textContent = "站点 · " + P.a.length;
  $("list").replaceChildren();
  if (!P.a.length)
    $("list").innerHTML =
      '<div id="empty"><strong>点一下地图，标记出发地</strong><br>再选一站，即可预览动画。<br>也可以搜索城市或输入经纬度。</div>';
  P.a.forEach((p, i) => {
    let el = document.createElement("div");
    el.className = "stop";
    el.innerHTML =
      '<div class="row"><span class="num">' +
      String(i + 1).padStart(2, "0") +
      '</span><input class="grow" maxlength="28" aria-label="站名"><button title="定位">◎</button><button title="上移">↑</button><button title="下移">↓</button><button title="删除">×</button></div>' +
      (i
        ? '<div class="row leg"><select>' +
          tools.map((x) => "<option>" + x + "</option>").join("") +
          '</select><input type="number" min=".4" max="60" step=".2" style="width:64px"><small>秒</small><span class="grow"></span><button class="muted" title="清除本段所有拐点">拉直</button></div>'
        : "");
    let [name, d] = el.querySelectorAll("input"),
      s = el.querySelector("select"),
      [loc, up, down, del, straight] = el.querySelectorAll("button");
    name.value = p.n;
    name.onfocus = snap;
    name.oninput = () => {
      p.n = name.value;
      render();
    };
    loc.onclick = () => {
      P.x = p.x;
      P.y = p.y;
      P.z = Math.max(60, P.z);
      editing();
    };
    function swap(j) {
      snap();
      [P.a[i], P.a[j]] = [P.a[j], P.a[i]];
      for (let t of P.a.slice(Math.min(i, j), Math.max(i, j) + 2)) t.v = [];
      sync();
    }
    up.disabled = !i;
    down.disabled = i === P.a.length - 1;
    up.onclick = () => swap(i - 1);
    down.onclick = () => swap(i + 1);
    del.onclick = () => {
      snap();
      P.a.splice(i, 1);
      if (P.a[i]) P.a[i].v = [];
      sync();
    };
    if (i) {
      d.value = p.d;
      d.onchange = () => {
        snap();
        d.value = p.d = clamp(+d.value || 3, 0.4, 60);
        editing();
      };
      s.selectedIndex = p.m;
      s.onchange = () => {
        snap();
        p.m = s.selectedIndex;
        sync();
      };
      straight.onclick = () => {
        snap();
        p.v = [];
        editing();
      };
    }
    styleRow(el, p, i);
    $("list").append(el);
  });
}
function add(n, x, y, zoom) {
  if (P.a.length >= 500) return alert("最多 500 个站点");
  snap();
  let next = point(n, x, y);
  P.a.push(next);
  if (zoom) fit();
  sync();
  $("list").scrollTop = 1e6;
  $("search").value = "";
  $("hits").replaceChildren();
}
function matches() {
  let v = $("search").value.trim(),
    m = v.split(/[,，\s]+/).map(Number);
  if (!v) return [];
  if (m.length === 2 && Math.abs(m[0]) <= 180 && Math.abs(m[1]) <= 90)
    return [[...m, "地点 " + (P.a.length + 1), ""]];
  if (/^[+\d.,，\s-]+$/.test(v)) return [];
  return getSearch()(v);
}
let searchIndex;
function getSearch() {
  return (searchIndex ??= placeSearch(
    unpack("@@data/places.zlib@@"),
    geo.cities,
  ));
}
if (window.requestIdleCallback) window.requestIdleCallback(getSearch);
$("search").oninput = () => {
  let h = $("hits");
  h.replaceChildren();
  for (let [x, y, n, en, country] of matches()) {
    let b = document.createElement("button");
    b.textContent =
      [n, en, country].filter(Boolean).join(" ") +
      " · " +
      x.toFixed(2) +
      ", " +
      y.toFixed(2);
    b.onclick = () => add(n, x, y, true);
    h.append(b);
  }
};
$("add").onclick = () => {
  let t = matches()[0];
  if (t) add(t[2], t[0], t[1], true);
  else alert("未收录该地点，可点击地图或输入经度,纬度。");
};
$("search").onkeydown = (e) => {
  if (!e.isComposing && e.key === "Enter") $("add").click();
  if (e.key === "Escape") $("hits").replaceChildren();
};
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#hits,#search")) $("hits").replaceChildren();
});
