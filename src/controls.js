function pointer(e) {
  let b = cv.getBoundingClientRect();
  return [
    ((e.clientX - b.left) * W) / b.width,
    ((e.clientY - b.top) * H) / b.height,
  ];
}
function coord([x, y]) {
  return [
    delta(P.x + (x - W / 2) / P.z / cos(P.y)),
    online()
      ? inv(merc(P.y) - (y - H / 2) / P.z / cos(P.y))
      : clamp(P.y - (y - H / 2) / P.z, -85, 85),
  ];
}
function zoom(k, q = [W / 2, H / 2]) {
  let a = coord(q);
  P.z = clamp(P.z * k, 3.8, 14500);
  P.y = clamp(a[1] + (q[1] - H / 2) / P.z, -85, 85);
  if (online())
    for (let j = 0; j < 4; j++)
      P.y = clamp(inv(merc(a[1]) + (q[1] - H / 2) / P.z / cos(P.y)), -85, 85);
  P.x = warp(a[0], P.x) - (q[0] - W / 2) / P.z / cos(P.y);
  editing();
}
function nearest(q) {
  let best = 12,
    target;
  for (let t of segs) {
    let [x, y] = t.a,
      u = t.b[0] - x,
      v = t.b[1] - y,
      k = clamp(((q[0] - x) * u + (q[1] - y) * v) / (u * u + v * v || 1), 0, 1),
      dist = hypot(q, mix(t.a, t.b, k));
    if (dist < best) {
      best = dist;
      target = t;
    }
  }
  return target;
}
function hit(q) {
  return handles.find((h) => {
    let [u, v] = h.q;
    return (
      hypot(q, h.q) < (h.j === undefined || h.m ? 18 : 10) ||
      (h.m?.kind === 2 && hypot(q, [u + 18, v - 31]) < 22) ||
      (h.m?.kind === 3 && hypot(q, [u, v - 31]) < 22)
    );
  });
}
cv.onpointerdown = (e) => {
  if (!edit) {
    editing();
    return;
  }
  let q = pointer(e),
    h = hit(q);
  if (e.button === 2) {
    if (h && h.j !== undefined) {
      snap();
      P.a[h.i].v.splice(h.j, 1);
      editing();
    }
    return;
  }
  if (e.button) return;
  cv.setPointerCapture(e.pointerId);
  drag = { q, h, x: P.x, y: P.y, z: P.z };
};
cv.oncontextmenu = (e) => e.preventDefault();
cv.onpointermove = (e) => {
  let q = pointer(e),
    a = coord(q);
  $("pos").textContent = a.map((v) => v.toFixed(3) + "°").join("  ");
  if (!drag) {
    cv.style.cursor = edit && (hit(q) || nearest(q)) ? "move" : "crosshair";
    return;
  }
  if (!drag.moved && hypot(q, drag.q) < 5) return;
  if (!drag.moved) {
    snap();
    if (!drag.h) {
      let t = nearest(drag.q);
      if (t && P.a[t.i].v.length < 59) {
        P.a[t.i].v.splice(t.j, 0, a);
        drag.h = { i: t.i, j: t.j };
      }
    }
  }
  drag.moved = true;
  let h = drag.h;
  if (h) {
    if (h.q) a = coord([h.q[0] + q[0] - drag.q[0], h.q[1] + q[1] - drag.q[1]]);
    let p = P.a[h.i];
    if (h.j === undefined) [p.x, p.y] = a;
    else p.v[h.j].splice(0, 2, ...a);
  } else {
    P.x = drag.x - (q[0] - drag.q[0]) / P.z / cos(drag.y);
    P.y = clamp(drag.y + (q[1] - drag.q[1]) / P.z, -85, 85);
    if (online()) P.z = (drag.z * cos(drag.y)) / cos(P.y);
  }
  render();
};
cv.onpointercancel = () => (drag = null);
cv.onpointerup = (e) => {
  let d = drag;
  drag = null;
  if (d?.h && !d.moved) {
    showMarker(d.h.i, d.h.j);
    return;
  }
  if (!d || d.moved) {
    return;
  }
  let q = d.q,
    a = coord(q),
    target = nearest(q);
  if (target) {
    if (P.a[target.i].v.length >= 100) return;
    snap();
    P.a[target.i].v.splice(target.j, 0, a);
    editing();
  } else {
    let near = pick.find((t) => hypot(t.q, q) < 25);
    if (near) a = coord(near.origin);
    add(near?.name || "地点 " + (P.a.length + 1), ...a, false);
  }
};
cv.onwheel = (e) => {
  e.preventDefault();
  let dy = e.deltaY || (e.shiftKey ? e.deltaX : 0);
  if (!dy) return;
  let steps = clamp(
    dy / (e.deltaMode === 1 ? 3 : e.deltaMode === 2 ? 1 : 100),
    -1,
    1,
  );
  zoom(Math.pow(e.shiftKey ? 1.02 : 1.08, -steps), pointer(e));
};
$("minus").onclick = (e) => zoom(1 / (e.shiftKey ? 1.02 : 1.2));
$("plus").onclick = (e) => zoom(e.shiftKey ? 1.02 : 1.2);
$("fit").onclick = () => {
  fit();
  editing();
};
$("world").onclick = () => {
  P.x = 0;
  P.y = 0;
  P.z = 4.35;
  editing();
};

let adjustingIcon = false,
  iconTimer;
function updateIcon() {
  $("zoomIcon").value = P.icon;
  $("iconPct").textContent = P.icon + "%";
}
$("zoomIcon").oninput = () => {
  if (!adjustingIcon) snap();
  adjustingIcon = true;
  P.icon = +$("zoomIcon").value;
  updateIcon();
  render();
  clearTimeout(iconTimer);
  iconTimer = setTimeout(() => {
    adjustingIcon = false;
    if (!loading) render();
  }, 1100);
};
$("zoomIcon").ondblclick = () => {
  $("zoomIcon").value = 100;
  $("zoomIcon").oninput();
};
for (let k of ["cam", "style", "end", "size", "ink"])
  $(k).oninput = () => {
    let e = $(k);
    P[k] =
      e.tagName === "SELECT"
        ? e.selectedIndex
        : e.type === "checkbox"
          ? e.checked
          : k === "size"
            ? +e.value
            : e.value;
    unsaved = true;
    pens();
    render();
    if (k === "ink") list();
  };
$("edit").onclick = editing;
$("help").onclick = () => $("info").showModal();
$("undo").onclick = () => {
  if (undoStack.length) {
    P = JSON.parse(undoStack.pop());
    sync();
  }
};
$("clear").onclick = () => {
  snap();
  P.a = [];
  sync();
};
$("play").onclick = () => {
  if (playing) {
    stopPlayback();
    return;
  }
  if (edit || time >= duration()) time = 0;
  edit = false;
  playing = true;
  start = performance.now() - time * 1000;
  $("play").textContent = "Ⅱ 暂停";
  requestAnimationFrame(tick);
};
function tick(t) {
  if (!playing) return;
  time = clamp((t - start) / 1000, 0, duration());
  render();
  if (time >= duration()) stopPlayback();
  else requestAnimationFrame(tick);
}
$("seek").oninput = () => {
  stopPlayback();
  edit = false;
  time = +$("seek").value;
  render();
};
$("back").onclick = () => {
  stopPlayback();
  edit = false;
  time = 0;
  render();
};
document.onkeydown = (e) => {
  if (
    document.querySelector("dialog[open]") ||
    e.target.matches("input,select,button")
  )
    return;
  if (e.code === "Space") {
    e.preventDefault();
    $("play").click();
  }
  if (e.ctrlKey && e.key === "z") $("undo").click();
};
