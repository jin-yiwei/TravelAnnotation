"use strict";
let W = 1600,
  H = 900;
const $ = (id) => document.getElementById(id),
  cv = $("view"),
  geo = JSON.parse(unpack("@@data/geo.zlib@@"));
function unpack(encoded) {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return fflate.strFromU8(fflate.unzlibSync(bytes));
}
const NO_VEHICLE = 5;
const tools = ["汽车", "火车", "轮船", "飞机", "步行", "无"],
  palette = [
    ["#acd9df", "#eff0d9", "#60acc5", "#203d41", "#ffffff"],
    ["#c5dce5", "#fcf6e8", "#81b6cf", "#433e30", "#fffdf2"],
    ["#112434", "#284354", "#50859c", "#f3faf2", "#132838"],
  ];
let P,
  undoStack = [],
  time = 0,
  playing = false,
  edit = true,
  start,
  drag,
  handles = [],
  segs = [],
  base = document.createElement("canvas"),
  last = "",
  loading = false;
function snap() {
  unsaved = true;
  undoStack.push(JSON.stringify(P));
  if (undoStack.length > 60) undoStack.shift();
}
function point(n, x, y, m = NO_VEHICLE, d = 3, v = []) {
  return { n, x, y, m, d, v };
}
const home = { x: 121.4737, y: 31.2304 };
function fresh() {
  P = {
    ...home,
    z: 960,
    aspect: 0,
    ink: "#e84328",
    size: 6,
    icon: 100,
    style: 0,
    cam: 0,
    labels: true,
    brush: 0,
    end: "#efab25",
    a: [],
  };
  sync();
}
