fresh();
initMap();
(() => {
  const listen = new AbortController();
  function cancelHome() {
    listen.abort();
  }
  for (const k of ["pointerdown", "wheel", "keydown"])
    window.addEventListener(k, cancelHome, {
      capture: true,
      passive: true,
      signal: listen.signal,
    });
  const timer = setTimeout(cancelHome, 10000);
  listen.signal.onabort = () => clearTimeout(timer);
  try {
    if (!navigator.geolocation) return cancelHome();
    navigator.geolocation.getCurrentPosition(
      ({ coords: { longitude: x, latitude: y } }) => {
        if (listen.signal.aborted || P.a.length || loading) return;
        cancelHome();
        if (
          !Number.isFinite(x) ||
          !Number.isFinite(y) ||
          Math.abs(y) > 85 ||
          Math.abs(x) > 180
        )
          return;
        home.x = P.x = x;
        home.y = P.y = y;
        render();
      },
      cancelHome,
      { enableHighAccuracy: false, timeout: 7500, maximumAge: 60000 },
    );
  } catch {
    cancelHome();
  }
})();
