const state = {
  image: null,
  imageName: "",
  frames: [],
  activeFrame: 0,
  playing: true,
  direction: 1,
  lastTick: 0,
  recorder: null,
  recordedChunks: [],
};

const els = {
  fileInput: document.querySelector("#fileInput"),
  sheetMeta: document.querySelector("#sheetMeta"),
  canvas: document.querySelector("#previewCanvas"),
  emptyState: document.querySelector("#emptyState"),
  frames: document.querySelector("#frames"),
  frameCount: document.querySelector("#frameCount"),
  sampleSheet: document.querySelector("#sampleSheet"),
  columns: document.querySelector("#columns"),
  rows: document.querySelector("#rows"),
  startFrame: document.querySelector("#startFrame"),
  totalFrames: document.querySelector("#totalFrames"),
  offsetX: document.querySelector("#offsetX"),
  offsetY: document.querySelector("#offsetY"),
  gapX: document.querySelector("#gapX"),
  gapY: document.querySelector("#gapY"),
  fps: document.querySelector("#fps"),
  fpsValue: document.querySelector("#fpsValue"),
  scale: document.querySelector("#scale"),
  scaleValue: document.querySelector("#scaleValue"),
  pingPong: document.querySelector("#pingPong"),
  playPause: document.querySelector("#playPause"),
  restart: document.querySelector("#restart"),
  downloadWeb: document.querySelector("#downloadWeb"),
  downloadFrame: document.querySelector("#downloadFrame"),
  recordWebm: document.querySelector("#recordWebm"),
};

const ctx = els.canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

function numberValue(input, fallback) {
  const value = Number.parseInt(input.value, 10);
  return Number.isFinite(value) ? value : fallback;
}

function controls() {
  const columns = Math.max(1, numberValue(els.columns, 1));
  const rows = Math.max(1, numberValue(els.rows, 1));
  const maxFrames = columns * rows;
  return {
    columns,
    rows,
    startFrame: Math.min(Math.max(1, numberValue(els.startFrame, 1)), maxFrames),
    totalFrames: Math.min(Math.max(1, numberValue(els.totalFrames, maxFrames)), maxFrames),
    offsetX: Math.max(0, numberValue(els.offsetX, 0)),
    offsetY: Math.max(0, numberValue(els.offsetY, 0)),
    gapX: Math.max(0, numberValue(els.gapX, 0)),
    gapY: Math.max(0, numberValue(els.gapY, 0)),
    fps: Math.max(1, numberValue(els.fps, 12)),
    scale: Math.max(1, numberValue(els.scale, 2)),
    pingPong: els.pingPong.checked,
  };
}

function loadFile(file) {
  if (!file || !file.type.startsWith("image/")) return;

  const reader = new FileReader();
  reader.onload = () => {
    const image = new Image();
    image.onload = () => {
      state.image = image;
      state.imageName = file.name;
      state.activeFrame = 0;
      state.direction = 1;
      resetDefaultGrid(image);
      rebuildFrames();
    };
    image.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function loadSample(filename) {
  const image = new Image();
  image.onload = () => {
    state.image = image;
    state.imageName = filename;
    state.activeFrame = 0;
    state.direction = 1;
    resetDefaultGrid(image);
    rebuildFrames();
  };
  image.src = encodeURI(filename);
}

function resetDefaultGrid(image) {
  const columns = 4;
  const rows = 3;
  els.columns.value = columns;
  els.rows.value = rows;
  els.startFrame.value = 1;
  els.totalFrames.value = columns * rows;
  els.sheetMeta.textContent = `${state.imageName} - ${image.width} x ${image.height}px`;
}

function rebuildFrames() {
  if (!state.image) return;

  const c = controls();
  const usableWidth = state.image.width - c.offsetX * 2 - c.gapX * (c.columns - 1);
  const usableHeight = state.image.height - c.offsetY * 2 - c.gapY * (c.rows - 1);
  const frameWidth = Math.floor(usableWidth / c.columns);
  const frameHeight = Math.floor(usableHeight / c.rows);
  const startIndex = c.startFrame - 1;
  const lastIndex = Math.min(c.columns * c.rows, startIndex + c.totalFrames);

  state.frames = [];

  for (let index = startIndex; index < lastIndex; index += 1) {
    const column = index % c.columns;
    const row = Math.floor(index / c.columns);
    state.frames.push({
      sourceX: c.offsetX + column * (frameWidth + c.gapX),
      sourceY: c.offsetY + row * (frameHeight + c.gapY),
      width: frameWidth,
      height: frameHeight,
    });
  }

  if (state.activeFrame >= state.frames.length) state.activeFrame = 0;
  els.emptyState.hidden = true;
  els.frameCount.textContent = `${state.frames.length} frame${state.frames.length === 1 ? "" : "s"} - ${frameWidth} x ${frameHeight}px`;
  drawPreview();
  drawTimeline();
}

function drawPreview() {
  if (!state.image || state.frames.length === 0) {
    ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
    return;
  }

  const frame = state.frames[state.activeFrame];
  const c = controls();
  els.canvas.width = Math.max(1, frame.width * c.scale);
  els.canvas.height = Math.max(1, frame.height * c.scale);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
  ctx.drawImage(
    state.image,
    frame.sourceX,
    frame.sourceY,
    frame.width,
    frame.height,
    0,
    0,
    els.canvas.width,
    els.canvas.height
  );
  markActiveTile();
}

function drawTimeline() {
  els.frames.replaceChildren();
  state.frames.forEach((frame, index) => {
    const tile = document.createElement("button");
    tile.className = "frame-tile";
    tile.type = "button";
    tile.setAttribute("aria-label", `Frame ${index + 1}`);
    tile.addEventListener("click", () => {
      state.activeFrame = index;
      drawPreview();
    });

    const canvas = document.createElement("canvas");
    const tileCtx = canvas.getContext("2d");
    const scale = Math.min(62 / frame.width, 62 / frame.height);
    canvas.width = Math.max(1, Math.floor(frame.width * scale));
    canvas.height = Math.max(1, Math.floor(frame.height * scale));
    tileCtx.imageSmoothingEnabled = false;
    tileCtx.drawImage(state.image, frame.sourceX, frame.sourceY, frame.width, frame.height, 0, 0, canvas.width, canvas.height);

    const label = document.createElement("span");
    label.textContent = index + 1;
    tile.append(canvas, label);
    els.frames.append(tile);
  });
  markActiveTile();
}

function markActiveTile() {
  [...els.frames.children].forEach((tile, index) => {
    tile.classList.toggle("active", index === state.activeFrame);
  });
}

function nextFrame() {
  if (state.frames.length <= 1) return;

  const c = controls();
  if (c.pingPong) {
    if (state.activeFrame === state.frames.length - 1) state.direction = -1;
    if (state.activeFrame === 0) state.direction = 1;
    state.activeFrame += state.direction;
  } else {
    state.activeFrame = (state.activeFrame + 1) % state.frames.length;
  }
  drawPreview();
}

function tick(timestamp) {
  const c = controls();
  if (state.playing && timestamp - state.lastTick >= 1000 / c.fps) {
    nextFrame();
    state.lastTick = timestamp;
  }
  requestAnimationFrame(tick);
}

function downloadCurrentFrame() {
  if (!state.image || state.frames.length === 0) return;

  const link = document.createElement("a");
  const base = state.imageName.replace(/\.[^.]+$/, "") || "sprite";
  link.download = `${base}-frame-${state.activeFrame + 1}.png`;
  link.href = els.canvas.toDataURL("image/png");
  link.click();
}

function imageToDataUrl() {
  const canvas = document.createElement("canvas");
  canvas.width = state.image.naturalWidth || state.image.width;
  canvas.height = state.image.naturalHeight || state.image.height;
  const exportCtx = canvas.getContext("2d");
  exportCtx.drawImage(state.image, 0, 0);
  return canvas.toDataURL("image/png");
}

function escapeScriptJson(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function downloadWebHtml() {
  if (!state.image || state.frames.length === 0) return;

  const c = controls();
  const base = state.imageName.replace(/\.[^.]+$/, "") || "sprite";
  const firstFrame = state.frames[0];
  const sprite = {
    name: base,
    image: imageToDataUrl(),
    fps: c.fps,
    scale: c.scale,
    pingPong: c.pingPong,
    frameWidth: firstFrame.width,
    frameHeight: firstFrame.height,
    frames: state.frames,
  };
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${base} Sprite Animation</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: transparent;
    }

    canvas {
      image-rendering: pixelated;
      max-width: 100vw;
      max-height: 100vh;
    }
  </style>
</head>
<body>
  <canvas id="sprite"></canvas>
  <script>
    const sprite = ${escapeScriptJson(sprite)};
    const canvas = document.querySelector("#sprite");
    const ctx = canvas.getContext("2d");
    const image = new Image();
    let frameIndex = 0;
    let direction = 1;
    let lastTick = 0;

    image.onload = () => {
      canvas.width = sprite.frameWidth * sprite.scale;
      canvas.height = sprite.frameHeight * sprite.scale;
      ctx.imageSmoothingEnabled = false;
      requestAnimationFrame(tick);
    };

    image.src = sprite.image;

    function drawFrame() {
      const frame = sprite.frames[frameIndex];
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(
        image,
        frame.sourceX,
        frame.sourceY,
        frame.width,
        frame.height,
        0,
        0,
        canvas.width,
        canvas.height
      );
    }

    function advanceFrame() {
      if (sprite.frames.length <= 1) return;
      if (sprite.pingPong) {
        if (frameIndex === sprite.frames.length - 1) direction = -1;
        if (frameIndex === 0) direction = 1;
        frameIndex += direction;
      } else {
        frameIndex = (frameIndex + 1) % sprite.frames.length;
      }
    }

    function tick(timestamp) {
      if (timestamp - lastTick >= 1000 / sprite.fps) {
        drawFrame();
        advanceFrame();
        lastTick = timestamp;
      }
      requestAnimationFrame(tick);
    }
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = `${base}-web-animation.html`;
  link.href = url;
  link.click();
  URL.revokeObjectURL(url);
}

function recordWebm() {
  if (!state.image || state.frames.length === 0) return;
  if (!("MediaRecorder" in window)) {
    alert("This browser cannot record canvas video.");
    return;
  }

  state.recordedChunks = [];
  const stream = els.canvas.captureStream(controls().fps);
  state.recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
  state.recorder.ondataavailable = (event) => {
    if (event.data.size > 0) state.recordedChunks.push(event.data);
  };
  state.recorder.onstop = () => {
    const blob = new Blob(state.recordedChunks, { type: "video/webm" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const base = state.imageName.replace(/\.[^.]+$/, "") || "sprite";
    link.download = `${base}-animation.webm`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
    els.recordWebm.textContent = "Record WebM";
  };

  state.playing = true;
  els.playPause.textContent = "Pause";
  els.recordWebm.textContent = "Recording...";
  state.recorder.start();
  setTimeout(() => state.recorder?.stop(), Math.max(1000, (state.frames.length / controls().fps) * 1000 * 2));
}

function bindEvents() {
  els.fileInput.addEventListener("change", (event) => loadFile(event.target.files[0]));
  els.sampleSheet.addEventListener("change", (event) => loadSample(event.target.value));

  for (const input of document.querySelectorAll("input[type='number'], input[type='range'], input[type='checkbox']")) {
    input.addEventListener("input", () => {
      els.fpsValue.textContent = els.fps.value;
      els.scaleValue.textContent = `${els.scale.value}x`;
      rebuildFrames();
    });
  }

  els.playPause.addEventListener("click", () => {
    state.playing = !state.playing;
    els.playPause.textContent = state.playing ? "Pause" : "Play";
  });

  els.restart.addEventListener("click", () => {
    state.activeFrame = 0;
    state.direction = 1;
    drawPreview();
  });

  els.downloadFrame.addEventListener("click", downloadCurrentFrame);
  els.downloadWeb.addEventListener("click", downloadWebHtml);
  els.recordWebm.addEventListener("click", recordWebm);

  document.addEventListener("dragover", (event) => {
    event.preventDefault();
    document.body.classList.add("drop-ready");
  });

  document.addEventListener("dragleave", () => document.body.classList.remove("drop-ready"));

  document.addEventListener("drop", (event) => {
    event.preventDefault();
    document.body.classList.remove("drop-ready");
    loadFile(event.dataTransfer.files[0]);
  });
}

bindEvents();
loadSample(els.sampleSheet.value);
requestAnimationFrame(tick);
