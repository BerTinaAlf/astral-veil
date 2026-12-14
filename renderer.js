import { artworks } from "./artworks.js";
import { effects } from "./impulses.js";
import { createEngine } from "./engine.js";

const names = Object.keys(artworks);
let surface, worker, send, next, playing;
let sequence = 0;

export function randomArtworkName() {
  return names[Math.floor(Math.random() * names.length)];
}

function layout(name) {
  const ratio = Math.min(devicePixelRatio, 2560 / innerWidth, 1440 / innerHeight);
  const w = Math.max(1, Math.round(innerWidth * ratio));
  const h = Math.max(1, Math.round(innerHeight * ratio));
  const scale = Math.min(w / 1540, h / 1080);
  const mainX = artworks[name].circles[0][0];
  const x = 960 + (mainX - 960) * Math.min(1, Math.max(0, (1.55 - w / h) * 1.5));
  return { w, h, x, scale };
}

function canvas() {
  const el = document.createElement("canvas");
  el.setAttribute("aria-hidden", "true");
  return el;
}

function firstFrame(id) {
  if (playing?.id === id) playing.onFirstFrame();
}

function fallback(reason) {
  console.warn("Astral Veil | Using local rendering", reason);
  worker?.terminate();
  worker = null;
  const replacement = canvas();
  surface.replaceWith(replacement);
  surface = replacement;
  send = createEngine(surface, (id, error) => {
    console.warn("Astral Veil | Unable to render", error);
    if (playing && playing.id === id) playing.fail();
  }, firstFrame);
  if (playing) send(playing.command);
}

function initialize() {
  if (send) return;
  surface = canvas();
  if (surface.transferControlToOffscreen && globalThis.Worker) {
    try {
      worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
      worker.onerror = event => fallback(event.message);
      worker.onmessage = ({ data }) => {
        if (data.type === "first-frame") firstFrame(data.id);
        else fallback(data.reason);
      };
      const offscreen = surface.transferControlToOffscreen();
      worker.postMessage({ canvas: offscreen }, [offscreen]);
      send = message => worker.postMessage(message);
      return;
    } catch (error) {
      fallback(error);
      return;
    }
  }
  fallback("OffscreenCanvas unavailable");
}

export function prepareNext() {
  if (playing || next) return;
  initialize();
  next = randomArtworkName();
  // In the local fallback, defer loading until the artwork is requested.
  if (worker) send({ type: "prepare", name: next, high: layout(next).scale > 1.05 });
}

export function chooseArtwork(name) {
  name ||= next ?? randomArtworkName();
  next = null;
  return { name };
}

export function animate(container, { name }, onFailure, onFirstFrame) {
  initialize();
  const id = ++sequence;
  const size = layout(name);
  const command = { type: "play", id, name, size, high: size.scale > 1.05 };
  const impulses = [];
  let ctx, frame, seed = 0;
  function resize() {
    command.size = layout(name);
    send({ type: "resize", id, size: command.size });
  }
  function burst(event) {
    if (event.button !== 0 || !event.isPrimary) return;
    send({ type: "burst", id });
    impulses.push({ time: performance.now(), seed: seed++ });
    if (impulses.length > 12) impulses.shift();
    frame ??= requestAnimationFrame(paintImpulses);
  }
  function paintImpulses(now) {
    const { w, h, scale, x } = command.size;
    frame = undefined;
    while (impulses.length && now - impulses[0].time >= 1300) impulses.shift();
    if (!impulses.length) {
      ctx?.canvas.remove();
      ctx = null;
      return;
    }
    if (!ctx) {
      const overlay = document.createElement("canvas");
      overlay.className = "av-impulses";
      overlay.setAttribute("aria-hidden", "true");
      ctx = overlay.getContext("2d");
      if (!ctx) return;
      surface.after(overlay);
    }
    if (ctx.canvas.width !== w) ctx.canvas.width = w;
    if (ctx.canvas.height !== h) ctx.canvas.height = h;
    ctx.clearRect(0, 0, w, h);
    for (const impulse of impulses) {
      effects(ctx, artworks[name].circles, scale, x, Math.max(0, now - impulse.time) / 1000, impulse.seed);
    }
    frame = requestAnimationFrame(paintImpulses);
  }

  function stop() {
    if (playing?.id !== id) return;
    playing = null;
    send({ type: "stop", id });
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
    container.removeEventListener("pointerdown", burst);
    surface.remove();
    ctx?.canvas.remove();
  }
  playing = { id, command, onFirstFrame, fail() { stop(); onFailure(); } };
  container.prepend(surface);
  container.addEventListener("pointerdown", burst);
  window.addEventListener("resize", resize);
  send(command);
  return stop;
}
