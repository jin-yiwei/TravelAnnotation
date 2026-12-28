function download(blob, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function filename() {
  return (
    (P.a[0].n + "-" + P.a.at(-1).n)
      .replace(/[<>:"/\\|?*]/g, "-")
      .slice(0, 65) || "TravelAnnotation"
  );
}
let cancel = false;
function settings() {
  return exportSpec(+$("res").value, +$("fps").value, P.aspect, duration());
}
function sizeLabel(bytes) {
  return bytes < 1e6
    ? Math.ceil(bytes / 1e3) + " KB"
    : bytes < 1e9
      ? (bytes / 1e6).toFixed(1) + " MB"
      : (bytes / 1e9).toFixed(2) + " GB";
}
function estimate() {
  let { w, h, fps, n, bitrate } = settings();
  $("spec").textContent =
    "MP4 · H.264　" +
    (n / fps).toFixed(2) +
    " 秒 · " +
    n +
    " 帧 · " +
    (P.cam ? "跟随镜头" : "固定镜头");
  // Static shots reuse most pixels. Model keyframes separately from moving overlays.
  const budget = (bitrate * n) / fps / 8,
    simple = P.style === 2 || broken;
  const keys = Math.ceil(n / (fps * 2)),
    pixelScale = (w * h) / (3840 * 2160);
  const fixed =
    keys * (simple ? 46000 : 930000) * pixelScale ** 0.72 +
    (n - keys) * (simple ? 6250 : 28000) * pixelScale ** 0.69;
  const bytes = P.cam ? budget : Math.min(budget, fixed + 1500);
  $("estimate").textContent = "约 " + sizeLabel(bytes);
  $("status").textContent =
    (P.cam
      ? "按目标码率 " + (bitrate / 1e6).toFixed(1) + " Mbps"
      : "按固定镜头、底图和帧数") + " 估算，实际大小取决于画面和编码器。";
}
$("res").onchange = $("fps").onchange = estimate;
function cleanName(value) {
  let n = value
    .trim()
    .replace(/(?:\.mp4)+$/i, "")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "-")
    .replace(/[. ]+$/, "");
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(n)) n = "_" + n;
  return n || "TravelAnnotation";
}
const canSave = typeof window.showSaveFilePicker === "function";
if (!canSave) {
  $("pickSave").checked = false;
  $("pickSave").hidden = true;
  $("saveHint").textContent = "当前浏览器使用默认下载设置";
}
$("out").onclick = () => {
  stopPlayback();
  $("nameOut").value = cleanName(filename());
  for (const opt of $("res").options) {
    const key = +opt.value;
    opt.textContent =
      (key === 3840 ? "4K" : (key === 854 ? 480 : (key * 9) / 16) + "p") +
      " · " +
      dimensions(key, P.aspect).join(" × ");
  }
  estimate();
  $("exporter").showModal();
};
$("exporter").oncancel = (e) => {
  if (loading) {
    e.preventDefault();
    cancel = true;
  }
};
$("cancel").onclick = () => {
  if (loading) cancel = true;
  else $("exporter").close();
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
$("go").onclick = async () => {
  const { w, h, fps, n, bitrate, codec } = settings();
  let video = document.createElement("canvas"),
    encoder,
    mux,
    failure;
  video.width = w;
  video.height = h;
  cancel = false;
  loading = true;
  $("cancel").textContent = "停止";
  $("prog").hidden = false;
  $("prog").value = 0;
  for (let k of ["go", "fps", "res", "pickSave", "nameOut"])
    $(k).disabled = true;
  const status = (s) => ($("status").textContent = s);
  status("准备编码，请保持页面打开…");
  try {
    const name = cleanName($("nameOut").value || filename()) + ".mp4";
    $("nameOut").value = name.slice(0, -4);
    let handle;
    if (canSave && $("pickSave").checked) {
      try {
        handle = await window.showSaveFilePicker({
          id: "travelvideo",
          suggestedName: name,
          types: [
            { description: "MP4 视频", accept: { "video/mp4": [".mp4"] } },
          ],
          excludeAcceptAllOption: true,
        });
      } catch (err) {
        status(
          err.name === "AbortError"
            ? "已取消保存，未开始导出。"
            : "无法打开保存窗口，请取消勾选后使用浏览器下载。",
        );
        return;
      }
    }
    const usingMap = online();
    if (usingMap) {
      status("加载高清地图…");
      let begin = Date.now();
      while (!ready && !broken && !cancel && Date.now() - begin < 30000)
        await wait(100);
      if (!ready || broken) throw Error("地图不可用，请重试或改用离线底图");
    }
    let config = {
      codec,
      width: w,
      height: h,
      framerate: fps,
      bitrate,
      avc: { format: "avc" },
    };
    if (
      !window.VideoEncoder ||
      !(await VideoEncoder.isConfigSupported(config)).supported
    )
      throw Error("当前浏览器不支持此规格的 H.264 编码");
    mux = new Mp4Muxer.Muxer({
      target: new Mp4Muxer.ArrayBufferTarget(),
      video: { codec: "avc", width: w, height: h, frameRate: fps },
      fastStart: "in-memory",
    });
    encoder = new VideoEncoder({
      output: (a, b) => {
        try {
          mux.addVideoChunk(a, b);
        } catch (e) {
          failure = e;
        }
      },
      error: (e) => (failure = e),
    });
    encoder.configure(config);
    const us = (i) => Math.round((i * 1e6) / fps);
    for (let i = 0; i < n; i++) {
      if (cancel) throw Error("已停止");
      if (failure) throw failure;
      if (usingMap) {
        if (broken) throw Error("地图加载失败，请切换离线底图或重试");
        if (!i || P.cam) {
          render(video, i / fps, false, true);
          let begin = Date.now();
          while (
            !ml.areTilesLoaded() &&
            !broken &&
            !cancel &&
            Date.now() - begin < 30000
          )
            await wait(35);
          if (broken || !ml.areTilesLoaded()) throw Error("底图未就绪，请重试");
          ml.redraw();
          last = "";
        }
      }
      render(video, i / fps, false);
      let f = new VideoFrame(video, {
        timestamp: us(i),
        duration: us(i + 1) - us(i),
      });
      try {
        encoder.encode(f, { keyFrame: i % Math.round(2 * fps) === 0 });
      } finally {
        f.close();
      }
      while (encoder.encodeQueueSize > 4 && !failure && !cancel) await wait(8);
      if (i % 3 === 0 || i === n - 1) {
        $("prog").value = (i + 1) / n;
        status("渲染中 · " + (i + 1) + " / " + n + " 帧");
        await wait(1);
      }
    }
    await encoder.flush();
    if (cancel || failure) throw failure || Error("已停止");
    mux.finalize();
    const file = new Blob([mux.target.buffer], { type: "video/mp4" });
    let saved = false;
    if (handle) {
      $("cancel").disabled = true;
      status("正在保存视频…");
      let writer;
      try {
        writer = await handle.createWritable();
        await writer.write(file);
        await writer.close();
        saved = true;
      } catch (err) {
        if (writer) await writer.abort().catch(() => {});
      } finally {
        $("cancel").disabled = false;
      }
    }
    if (!saved) download(file, name);
    unsaved = false;
    if (handle && !saved) {
      status("写入失败，已改用浏览器下载，请检查下载列表。");
      return;
    }
    status(
      (saved ? "已保存 " + handle.name + " · " : "已发起下载 " + name + " · ") +
        w +
        " × " +
        h +
        " · " +
        fps +
        " fps · " +
        n +
        " 帧，实际大小 " +
        sizeLabel(file.size),
    );
  } catch (e) {
    status(
      cancel
        ? "已停止"
        : e.message + "。请检查地图加载状态，或调低分辨率和帧率后重试。",
    );
  } finally {
    if (encoder && encoder.state !== "closed") encoder.close();
    loading = false;
    $("cancel").textContent = "关闭";
    $("prog").hidden = true;
    for (let k of ["go", "fps", "res", "pickSave", "nameOut"])
      $(k).disabled = false;
    render();
  }
};
