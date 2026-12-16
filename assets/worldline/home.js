(() => {
  const root = document.getElementById("yuhao-worldlines");
  const q = (s) => root.querySelector(s),
    all = (s) => [...root.querySelectorAll(s)];
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const targets = ["Human", "Rabbit", "Eagle", "Robot", "Coyote", "Fire ant", "Chicken"];
  const lines = ["", "0.684193", "0.571024", "1.130205", "0.337187", "0.409431", "1.382733"];
  const state = {
    target: 3,
    world: 4,
    paused: media.matches,
    held: false,
    frame: media.matches ? 42 : 0,
    night: false,
    route: "research",
    sam: 100,
    wide: false,
    rigWide: false,
    wipe: 46,
    line: 0,
  };
  const cast = ["", "Eagle", "Robot", "Rabbit", "Octopus", "Fire ant", "Chicken"];
  const subject = ["", "an eagle", "a robot", "a rabbit", "an octopus", "a fire ant", "a chicken"];
  // Play the first five seconds at the original 10 samples/s, skipping the idle tail.
  const ticksPerSample = 2,
    ticksPerSecond = 10 * ticksPerSample,
    cycle = 5 * ticksPerSecond;
  const waves = [];
  function unpackRig(rig) {
    // Coordinates and silhouettes share the same 60 timestamps per 6-second greeting.
    const decode = (value) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
    rig.coords = decode(rig.bytes);
    rig.active = rig.active || [rig.h, rig.p[rig.h]];
    const xy = decode(rig.shape);
    rig.outlines = [];
    for (let i = 0; i < xy.length; ) {
      const path = new Path2D();
      while (xy[i]) {
        const n = xy[i++];
        for (let j = 0; j < n; j++) {
          const x = (xy[i++] * 340) / 255,
            y = (xy[i++] * 300) / 255;
          if (j) path.lineTo(x, y);
          else path.moveTo(x, y);
        }
        path.closePath();
      }
      i++;
      rig.outlines.push(path);
    }
    return rig;
  }
  const paths = [
    "M16 3Q4 3 4 23T16 43T28 23T16 3Z",
    "M8 12L17 3V43M9 43H25",
    "M5 14C5 -1 28 -1 28 14C28 24 5 33 5 43H28",
    "M5 9Q9 1 19 3C31 5 30 20 16 22C32 20 33 42 17 43Q7 44 4 35",
    "M22 43V3L3 30H29",
    "M27 4H8L5 22C25 10 35 30 24 40Q12 48 4 36",
    "M25 4C14 -2 3 12 4 30C6 51 30 45 28 30C27 16 9 15 4 28",
    "M4 4H28Q16 23 11 43",
    "M16 22C-1 18 4 3 16 3S33 18 16 22C-3 28 2 43 16 43S35 28 16 22Z",
    "M7 42C18 47 29 33 28 16C26 -5 2 1 4 16C5 30 23 31 28 18",
  ];
  const digits = [];
  const ns = "http://www.w3.org/2000/svg";
  for (let j = 0; j < 7; j++) {
    const el = document.createElement("span"),
      svg = document.createElementNS(ns, "svg");
    el.className = "bulb";
    svg.setAttribute("viewBox", "0 0 32 46");
    for (let k = 0; k < 2; k++) {
      const wire = document.createElementNS(ns, "path");
      if (k === 0) wire.setAttribute("d", paths[8] + paths[4] + paths[0]);
      else digits.push(wire);
      svg.append(wire);
    }
    el.append(svg);
    q(".bulbs").append(el);
  }
  const dot = document.createElement("span");
  dot.className = "dot";
  q(".bulbs").append(dot);
  for (let i = 0; i < 24; i++) {
    const spark = document.createElement("i");
    spark.style.cssText =
      "left:" +
      ((17 * i) % 99) +
      "%;top:" +
      ((53 * i) % 95) +
      "%;animation-delay:-" +
      i * 1.33 +
      "s;animation-duration:" +
      (7 + (i % 5)) +
      "s";
    q(".glints").append(spark);
  }
  // Touch devices play just the selected pair, without copying an entire
  // multi-character video atlas to a canvas on every frame.
  const native = matchMedia("(any-pointer: coarse), (max-width: 639px)").matches;
  const mobileDir = "/assets/worldline/mobile/";
  const clips = {};
  root.classList.toggle("native-previews", native);
  for (const video of all("video[data-clip]")) {
    const key = video.dataset.clip;
    clips[key] = video;
    video.muted = true;
    if (!native) continue;
    const canvas = q({ motion: ".pair", rig: ".ensemble", drag: ".montage" }[key]);
    if (key === "drag") {
      video.className = canvas.className;
      video.setAttribute("aria-label", canvas.getAttribute("aria-label"));
      canvas.replaceWith(video);
    } else {
      video.setAttribute("aria-hidden", "true");
      canvas.before(video);
    }
  }
  const surfaces = {};
  for (const canvas of all("canvas")) surfaces[canvas.className] = canvas.getContext("2d");
  // One fixed front camera per rig. Joint and silhouette samples use the same clock.
  const tv = surfaces.phosphor;
  const screen = q(".tube-screen");
  let showWave = true,
    waveTick = 0,
    previous = 0;
  function joint(rig, j, t) {
    const n = rig.p.length,
      sample = t / ticksPerSample,
      frame = Math.floor(sample),
      weight = sample - frame;
    const from = (frame * n + j) * 2,
      to = (from + 2 * n) % rig.coords.length;
    const v = (a) => (rig.coords[from + a] * (1 - weight) + rig.coords[to + a] * weight) / 255;
    return [v(0) * 340, v(1) * 300];
  }
  function waveFrame() {
    if (state.night || !waves.length) return;
    const rig = waves[state.world - 1],
      t = Math.floor(state.frame);
    const nodes = rig.p.map((p, i) => joint(rig, i, t));
    const order = nodes
      .map((_, j) => j)
      .sort((a, b) => Number(rig.active.includes(a)) - Number(rig.active.includes(b)));
    tv.clearRect(0, 0, 340, 300);
    {
      const path = rig.outlines[Math.round(t / ticksPerSample) % rig.outlines.length];
      tv.fillStyle = "rgba(90,227,202,.18)";
      tv.fill(path);
      tv.lineJoin = "round";
      tv.lineWidth = 1.65;
      tv.strokeStyle = "rgba(145,255,226,.71)";
      tv.stroke(path);
    }
    function dot(point, r, color) {
      tv.fillStyle = color;
      tv.beginPath();
      tv.arc(point[0], point[1], r, 0, Math.PI * 2);
      tv.fill();
    }
    const hand = nodes[rig.h];
    {
      for (let i = Math.min(t, 12); i > 0; i--) {
        const b = joint(rig, rig.h, t - i);
        const a = joint(rig, rig.h, t - i + 1);
        tv.strokeStyle = "rgba(255,185,98," + (13 - i) * 0.072 + ")";
        tv.lineWidth = 1.5 + i * 0.11;
        tv.beginPath();
        tv.moveTo(b[0], b[1]);
        tv.lineTo(a[0], a[1]);
        tv.stroke();
      }
    }
    for (const j of order) {
      const p = rig.p[j];
      if (p < 0) continue;
      const a = nodes[p],
        b = nodes[j];
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        len = Math.hypot(dx, dy);
      if (len < 0.4) continue;
      const thickness = rig.active.includes(j)
        ? Math.min(5, len * 0.07 + 1.8)
        : rig.fine.includes(j)
          ? 1.2
          : Math.min(4.1, len * 0.05 + 1.25);
      const l = (-dy * thickness) / len,
        h = (dx * thickness) / len;
      const bx = a[0] + dx * 0.31,
        by = a[1] + dy * 0.31;
      tv.beginPath();
      tv.moveTo(a[0], a[1]);
      tv.lineTo(bx + l, by + h);
      tv.lineTo(b[0], b[1]);
      tv.lineTo(bx - l, by - h);
      tv.closePath();
      tv.fillStyle = rig.active.includes(j) ? "#ffba6b" : rig.fine.includes(j) ? "#9be7d3" : "#64cdb7";
      tv.fill();
      tv.strokeStyle = rig.active.includes(j) ? "#ffe1a7" : "#9ffce0";
      tv.lineWidth = 0.75;
      tv.stroke();
    }
    for (const j of order) {
      const radius = rig.fine.includes(j) ? 1.5 : j === rig.head ? 5.5 : 3.25;
      dot(nodes[j], radius, rig.active.includes(j) ? "#ffe4ae" : "#baffec");
    }
    if (cast[state.world] === "Octopus") {
      const tip = nodes[5];
      dot(tip, 8, "#ffcf762b");
      dot(tip, 4.75, "#ffd699");
      dot(tip, 2, "#fff7cf");
    }
    dot(hand, 12, "#ffad4d40");
    dot(hand, 7, "#ffab4c");
    dot(hand, 3, "#fff7cd");
    surfaces.bloom.clearRect(0, 0, 340, 300);
    surfaces.bloom.drawImage(tv.canvas, 0, 0);
    screen.dataset.frame = String(Math.floor(t));
    q(".frozen").textContent = state.held || state.paused ? "F" + String(Math.floor(t)).padStart(3, "0") : "";
  }
  function waveLoop(now) {
    const elapsed = previous ? Math.min(120, now - previous) : 0;
    previous = now;
    state.frame += (elapsed * ticksPerSecond) / 1000;
    if (state.frame >= cycle) shift(true);
    else waveFrame();
    waveTick = requestAnimationFrame(waveLoop);
  }
  function playWave() {
    cancelAnimationFrame(waveTick);
    previous = 0;
    if (state.night) {
      screen.removeAttribute("aria-pressed");
      screen.setAttribute("aria-describedby", "wl-dialogue");
      return;
    }
    screen.removeAttribute("aria-describedby");
    const held = state.held || state.paused;
    screen.setAttribute("aria-pressed", String(held));
    screen.setAttribute("aria-label", held ? "Resume the greeting" : "Pause the greeting at this frame");
    waveFrame();
    if (waves.length && !held && showWave && !document.hidden) waveTick = requestAnimationFrame(waveLoop);
  }
  function cut(selector, value) {
    const bar = q(selector + " .cut"),
      control = q(selector + " .wipe");
    bar.style.left = value + "%";
    if (native) bar.parentElement.style.setProperty("--split", value + "%");
    bar.querySelector("span").style.marginLeft = value < 6 ? "12px" : value > 94 ? "-12px" : "0";
    if (control.valueAsNumber !== value) control.value = value;
    control.setAttribute("aria-valuetext", value + "% mesh, " + (100 - value) + "% skeleton");
  }
  function source(k) {
    if (clips[k].readyState >= 2) return clips[k];
    return null;
  }
  const thumbs = [];
  for (let n = 1; n < targets.length; n++) {
    const btn = document.createElement("button"),
      thumb = document.createElement("canvas");
    btn.type = "button";
    btn.dataset.target = n;
    btn.setAttribute("aria-label", "Transfer motion to " + targets[n]);
    thumb.width = 108;
    thumb.height = 90;
    thumb.setAttribute("aria-hidden", "true");
    btn.append(thumb, document.createTextNode(targets[n]));
    q(".roster").append(btn);
    thumbs.push(thumb.getContext("2d"));
    btn.onclick = () => {
      if (state.target === n) return;
      const dir = Math.sign(n - state.target);
      state.target = n;
      if (native) loadClip("motion");
      target();
      if (!media.matches && !state.paused && thumb.animate)
        thumb.animate(
          [
            { transform: "translateX(" + dir * 3 + "px) translateY(1px)" },
            { transform: "translateY(-4px) scale(1.1)" },
            { transform: "translateY(0)" },
          ],
          { duration: 230 },
        );
    };
  }
  function portraits(m) {
    if (!m) return;
    const w = (m.videoWidth || m.naturalWidth) / 7,
      h = m.videoHeight ? m.videoHeight / 2 : m.naturalHeight;
    thumbs.forEach((ctx, i) => {
      const k = [1, 1.07, 1, 1, 1, 1][i];
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(m, w * (i + 1), 0, w, h, 54 - 46 * k, 45 - 50 * k, 92 * k, 100 * k);
    });
  }
  if (native) {
    const sheet = new Image();
    sheet.onload = () => portraits(sheet);
    sheet.src = mobileDir + "targets.webp";
  } else {
    clips.motion.addEventListener("loadeddata", () => portraits(source("motion")));
    clips.motion.addEventListener("seeked", () => portraits(source("motion")), { once: true });
  }
  // One frame contains two rows (mesh and skeleton) with source + six target columns.
  function drawMotion() {
    if (native) return drawOverlay("motion", surfaces.pair, state.sam);
    if (state.route !== "research") return;
    const c = surfaces.pair,
      m = source("motion");
    if (!m) return;
    const w = m.videoWidth / 7,
      h = m.videoHeight / 2;
    function row(n) {
      c.imageSmoothingQuality = "high";
      c.drawImage(m, 0, n * h, w, h, 0, 0, 490, 530);
      c.drawImage(m, state.target * w, n * h, w, h, 596, 0, 490, 530);
    }
    row(0);
    if (state.sam === 100) return;
    c.save();
    c.beginPath();
    c.rect(Math.round(10.86 * state.sam), 0, 1086, 530);
    c.clip();
    row(1);
    c.restore();
  }
  const inView = { motion: false, rig: false, drag: false };
  const isActive = (k) => !state.paused && !document.hidden && inView[k] && state.route === "research";
  function resizePair() {
    q(".sam-paper").classList.toggle("wide", state.wide);
    q(".expand-pair").setAttribute("aria-expanded", String(state.wide));
    q(".expand-pair").setAttribute("aria-label", state.wide ? "Reduce SAMoR" : "Enlarge SAMoR");
    q(".expand-pair path").setAttribute(
      "d",
      state.wide ? "M3 8H8V3M12 3V8H17M17 12H12V17M8 17V12H3" : "M3 8V3H8M12 3H17V8M17 12V17H12M8 17H3V12",
    );
    q(".am-paper").classList.toggle("wide", state.rigWide);
    q(".expand-rig").setAttribute("aria-expanded", String(state.rigWide));
    q(".expand-rig").setAttribute("aria-label", state.rigWide ? "Reduce Anymate" : "Enlarge Anymate");
    q(".expand-rig path").setAttribute(
      "d",
      state.rigWide ? "M3 8H8V3M12 3V8H17M17 12H12V17M8 17V12H3" : "M3 8V3H8M12 3H17V8M17 12V17H12M8 17H3V12",
    );
  }
  q(".expand-pair").onclick = () => {
    state.wide = !state.wide;
    resizePair();
  };
  q(".expand-rig").onclick = () => {
    state.rigWide = !state.rigWide;
    resizePair();
    drawRig();
  };
  // Both views are encoded in one frame, so the comparison never drifts.
  const fox = q(".foxview");
  function drawRig() {
    if (native) return drawOverlay("rig", surfaces.ensemble, state.wipe);
    if (state.route !== "research") return;
    const frame = source("rig");
    if (!frame) return;
    const c = surfaces.ensemble;
    const t = clips.rig.currentTime,
      turn = t >= 100 / 24;
    fox.dataset.pass = turn ? "turntable" : "motion";
    const w = frame.videoWidth || frame.naturalWidth,
      h = (frame.videoHeight || frame.naturalHeight) / 2;
    if (!w || !h) return;
    if (c.canvas.width !== w) {
      c.canvas.width = w;
      c.canvas.height = h;
    }
    const split = Math.round((w * state.wipe) / 100);
    if (split > 0) c.drawImage(frame, 0, 0, split, h, 0, 0, split, h);
    if (split < w) c.drawImage(frame, split, h, w - split, h, split, 0, w - split, h);
  }
  function drawDrag() {
    if (native || state.route !== "research") return;
    const m = source("drag");
    if (!m) return;
    const c = surfaces.montage;
    c.drawImage(m, 0, 0, c.canvas.width, c.canvas.height);
  }
  const draws = { motion: drawMotion, rig: drawRig, drag: drawDrag };
  // On phones object-fit shows the top (mesh) half of the video directly.
  // Only copy the lower half when the skeleton has actually been revealed.
  function drawOverlay(key, context, split) {
    const video = source(key);
    if (split === 100 || !video || state.route !== "research") return;
    const w = video.videoWidth, h = video.videoHeight / 2;
    if (context.canvas.width !== w) {
      context.canvas.width = w;
      context.canvas.height = h;
    }
    context.drawImage(video, 0, h, w, h, 0, 0, w, h);
  }
  function setPlayback(video, active) {
    if (!video.hasAttribute("src")) return;
    if (!active) {
      if (!video.paused) video.pause();
    } else if (video.paused) {
      // Some phones require a fresh gesture. Retry on interaction, never in a loop.
      video.play().catch(() => {});
    }
  }
  function syncClip(key) {
    setPlayback(clips[key], isActive(key));
  }
  function syncClips() {
    for (const key of Object.keys(clips)) syncClip(key);
  }
  function loadClip(key, small = navigator.connection?.saveData === true) {
    const video = clips[key];
    video.preload = "auto";
    if (native) {
      const name = key === "motion"
        ? "samor-" + targets[state.target].toLowerCase().replace(" ", "-")
        : key === "rig" ? "anymate" : "dragvideo";
      if (key === "motion") surfaces.pair.clearRect(0, 0, surfaces.pair.canvas.width, surfaces.pair.canvas.height);
      video.src = mobileDir + name + ".mp4";
    } else {
      video.onerror = small ? null : () => loadClip(key, true);
      video.src = small ? video.dataset.small : video.dataset.src;
    }
    syncClip(key);
  }
  for (const [key, video] of Object.entries(clips)) {
    const previewTime = key === "motion" ? 1.9 : key === "rig" ? 0.84 : 6.4;
    video.addEventListener("loadedmetadata", () => {
      if (!native || state.paused) video.currentTime = previewTime;
    });
    // Recover once after an OS interruption, respecting a deliberate pause.
    let lastRetry = -Infinity;
    video.addEventListener("pause", () => {
      if (!isActive(key) || performance.now() - lastRetry < 2000) return;
      lastRetry = performance.now();
      setTimeout(() => syncClip(key), 160);
    });
    if (native && key === "drag") continue;
    video.addEventListener("loadeddata", draws[key]);
    video.addEventListener("seeked", draws[key]);
    let pending = 0;
    function schedule() {
      if (pending || video.paused || !isActive(key)) return;
      pending = video.requestVideoFrameCallback
        ? video.requestVideoFrameCallback(tick)
        : requestAnimationFrame(tick);
    }
    function tick() {
      pending = 0;
      if (video.paused || !isActive(key)) return;
      try {
        draws[key]();
      } finally {
        schedule();
      }
    }
    video.addEventListener("playing", schedule);
    video.addEventListener("pause", () => {
      if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(pending);
      else cancelAnimationFrame(pending);
      pending = 0;
    });
  }
  const replay = q(".tv-replay");
  replay.muted = true;
  function syncReplay() {
    if (state.night && replay.preload === "none") replay.preload = "auto";
    const run = state.night && !state.paused && showWave && !document.hidden;
    if (!run) replay.pause();
    else if (replay.paused) replay.play().catch(() => {});
  }
  function syncVideo() {
    root.dataset.paused = String(state.paused);
    syncReplay();
    if (state.paused) finishText();
    const label = state.paused ? "Play animations" : "Pause animations";
    playWave();
    q(".run").setAttribute("aria-label", label);
    q(".run path").setAttribute("d", state.paused ? "M4 2L14 8L4 14Z" : "M3.5 2.4h3v11.2h-3zm6 0h3v11.2h-3z");

    if (state.paused) drawRig();
    syncClips();
  }
  if (window.IntersectionObserver) {
    const near = new IntersectionObserver(
      (entries, observer) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          loadClip(entry.target.dataset.video);
        }
      },
      { rootMargin: native ? "120px 0px" : "480px 0px" },
    );
    for (const [key, selector] of Object.entries({ motion: ".compare", rig: ".foxview", drag: ".montage" })) {
      const demo = q(selector);
      demo.dataset.video = key;
      near.observe(demo);
    }
    const seen = new Map();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => seen.set(e.target, e.isIntersecting));
      showWave = seen.get(q(".studio"));
      inView.motion = seen.get(q(".compare"));
      inView.rig = seen.get(q(".foxview"));
      inView.drag = seen.get(q(".montage"));
      syncVideo();
    });
    for (const s of [".studio", ".compare", ".foxview", ".montage"]) io.observe(q(s));
  } else
    for (const k of Object.keys(clips)) {
      inView[k] = true;
      loadClip(k);
    }
  document.addEventListener("visibilitychange", syncVideo);
  window.addEventListener("focus", syncVideo);
  document.addEventListener("touchend", syncClips, { passive: true });
  document.addEventListener("click", syncClips);
  if (!native) new ResizeObserver(drawRig).observe(q(".foxview"));
  const dialogue = [
    "Hello, I am Amadeus.",
    "I’m an AI based on|Kurisu Makise’s memories.",
    "Now I make memories|of my own.",
    "Like meeting you.",
  ];
  const speech = q(".tv-hello");
  let reel = 0,
    caption;
  function finishText() {
    caption?.cancel();
    caption = null;
  }
  function speak(animate = false) {
    const words = dialogue[state.line].replace("|", String.fromCharCode(10));
    const last = state.line === dialogue.length - 1;
    if (words === speech.textContent && screen.hasAttribute("aria-describedby")) return;
    finishText();
    speech.textContent = words;
    speech.classList.toggle("long", words.length > 20);
    screen.setAttribute("aria-label", last ? "Amadeus. Restart introduction" : "Amadeus. Next line");
    q(".tv-next path").setAttribute("d", last ? "M2 3v5h5M2 8a5.5 5.5 0 1 1 2 4" : "M3 6l5 5 5-5");
    if (animate && !media.matches && !state.paused && speech.animate)
      caption = speech.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 160, easing: "ease-out" });
  }
  function mark(animated = false, announce = true) {
    cancelAnimationFrame(reel);
    const night = state.night;
    root.dataset.page = night ? "night" : "day";
    q("#wl-night").hidden = !night;
    const code = night ? "1.048596" : lines[state.world],
      s = code.replace(".", ""),
      label = night ? "Amadeus" : cast[state.world];
    root.dataset.code = code;
    q(".plate span").textContent = night ? "Steins;Gate" : "Shift worldline";
    q(".meter").setAttribute("aria-label", code + " · " + (night ? "Exit Steins Gate" : "Shift worldline"));
    q(".portal span").textContent = night ? "Exit" : "Night";
    q(".portal path").setAttribute(
      "d",
      night ? "M5 5l10 10M15 5L5 15" : "M17 13A7.8 7.8 0 0 1 7 3a7.6 7.6 0 1 0 10 10Z M14 2v6m-3-3h6",
    );
    q(".portal").setAttribute("aria-label", night ? "Exit Steins;Gate" : "Enter Steins;Gate");
    q(".gate").setAttribute("aria-pressed", String(night));
    if (night) speak(animated);
    else finishText();
    const set = (time) =>
      digits.forEach((d, i) => {
        const n = time < 90 + i * 32 ? Math.floor(time / 48 + i * 2.7) % 10 : Number(s[i]);
        d.setAttribute("d", paths[n]);
      });
    if (animated && !media.matches && !state.paused) {
      let start = performance.now();
      function flicker(now) {
        const t = Math.max(0, now - start);
        set(t);
        if (t < 310) reel = requestAnimationFrame(flicker);
      }
      reel = requestAnimationFrame(flicker);
      if (!night && screen.animate) screen.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 250 });
    } else set(400);
    q(".readout").textContent = label;
    q(".greeting").textContent = "How would " + subject[state.world] + " wave hello?";
    q("#wl-current").textContent = announce ? "Worldline " + code + " · " + label : "";
    waveFrame();
  }
  function target() {
    const label = targets[state.target];
    for (const btn of all("[data-target]"))
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.target) === state.target));
    q(".pair").setAttribute("aria-label", "Human motion transferred to " + label);
    q(".transfer-status").textContent = "Selected target · " + label;
    cut(".compare", state.sam);

    drawMotion();
  }
  function shift(automatic = false) {
    if (state.night) {
      toggleGate();
      return;
    }
    state.world = (state.world % (cast.length - 1)) + 1;
    // Carry over the sub-frame remainder. A manual cut starts a fresh
    // greeting unless the viewer has frozen a pose to compare characters.
    if (automatic) state.frame %= cycle;
    else if (!state.held && !state.paused) state.frame = previous = 0;
    mark(true, !automatic);
  }
  q(".meter").onclick = () => shift();
  screen.onclick = () => {
    if (state.night) {
      state.line = (state.line + 1) % dialogue.length;
      speak(true);
      return;
    }
    if (state.paused) {
      state.paused = false;
      state.held = false;
      syncVideo();
    } else {
      state.held = !state.held;
      playWave();
    }
  };
  q(".run").onclick = () => {
    state.paused = !state.paused;
    if (!state.paused) state.held = false;
    syncVideo();
  };
  q(".compare .wipe").oninput = (e) => {
    state.sam = e.target.valueAsNumber;
    cut(".compare", state.sam);
    drawMotion();
  };
  q(".foxview .wipe").oninput = (e) => {
    state.wipe = e.target.valueAsNumber;
    cut(".foxview", state.wipe);
    drawRig();
  };
  function route(page, inPlace = false) {
    // A shorter panel would otherwise pull the tab bar down on tall screens.
    const paper = q(".paper");
    paper.style.minHeight = inPlace ? Math.ceil(innerHeight - paper.getBoundingClientRect().top) + "px" : "";
    state.route = page;
    for (const link of all("[data-route]")) {
      if (link.dataset.route === page) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    q("#wl-research").hidden = page !== "research";
    q("#wl-projects").hidden = page !== "projects";
    syncVideo();
    drawMotion();
    drawRig();
    drawDrag();
  }
  function toggleGate() {
    state.night = !state.night;
    if (state.night) state.line = 0;
    mark(true);
    syncVideo();
  }
  q(".portal").onclick = q(".gate").onclick = toggleGate;
  // Make the destination visible before the browser follows the anchor.
  for (const link of all("[data-route]"))
    link.onclick = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
      const page = link.dataset.route;
      const target = document.getElementById(link.hash.slice(1));
      // The tabs below About switch panels in place. Only the header links scroll.
      const inPlace = link === target;
      if (inPlace) {
        e.preventDefault();
        if (location.hash !== link.hash) history.replaceState(history.state, "", link.hash);
      }
      route(page, inPlace);
      if (!e.detail) target.focus({ preventScroll: true });
    };
  function linkedPage() {
    return location.hash === "#papers" ? "research" : location.hash === "#projects" ? "projects" : null;
  }
  window.addEventListener("hashchange", () => {
    const page = linkedPage();
    if (page && page !== state.route) route(page);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !e.repeat && state.night) toggleGate();
  });
  for (const a of all('a[href^="https"]')) {
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  }
  target();
  cut(".foxview", state.wipe);
  resizePair();
  mark();
  route(linkedPage() || state.route);
  // Restore deep links after the browser has applied the new panel height on reload.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      syncVideo();
      return;
    }
    if (!linkedPage()) return;
    requestAnimationFrame(() => {
      if (linkedPage()) q(".chapters").scrollIntoView({ block: "start" });
    });
  });

  // The navigation, publications and night mode remain available if the
  // independent greeting data fails to load.
  fetch("/assets/worldline/greetings.json")
    .then((r) => {
      if (!r.ok) throw Error(r.status);
      return r.json();
    })
    .then((items) => {
      waves.push(...items.map(unpackRig));
      playWave();
    })
    .catch(() => {
      q(".readout").textContent = "Signal lost";
    });
})();
