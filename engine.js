import { artworks } from "./artworks.js";
import { artworks as hd } from "./artworks-hd.js";
import { vertex, loadShaders } from "./shaders.js";

let surface, renderer, sources;

function createProgram(gl, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getAttachedShaders(program).map(s => gl.getShaderInfoLog(s)).join("\n");
    gl.deleteProgram(program);
    throw new Error(log);
  }
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name.replace("[0]", "")] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

function upload(gl, image) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
  return texture;
}

function initialize({ background, layer, sparks }) {
  const gl = surface.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) throw new Error("WebGL 2 unavailable");
  return {
    gl,
    sky: createProgram(gl, background),
    lines: createProgram(gl, layer),
    lights: createProgram(gl, sparks)
  };
}

function draw(art, textures, phase, energy, {w, h, x, scale}) {
  const { gl, sky, lines, lights } = renderer;
  if (surface.width !== w || surface.height !== h) {
    surface.width = w;
    surface.height = h;
    gl.viewport(0, 0, w, h);
  }
  const width = w / scale, height = h / scale;
  function use({ program, uniforms: u }) {
    gl.useProgram(program);
    gl.uniform4f(u.view, x / 1920, .5, width / 1920, height / 1080);
    gl.uniform1f(u.phase, phase);
    return u;
  }

  gl.disable(gl.BLEND);
  const bg = use(sky);
  gl.bindTexture(gl.TEXTURE_2D, textures[0]);
  gl.uniform1f(bg.flow_amount, 1);
  gl.uniform4f(bg.area, (x - width / 2) / 1920, .5 - height / 2160, width / 1920, height / 1080);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const line = use(lines);
  gl.uniform1f(line.atlasScale, textures.scale);
  gl.bindTexture(gl.TEXTURE_2D, textures[1]);
  function paint([u, v, w, h, left, top], cx, cy, zoom, alpha, shine) {
    gl.uniform4f(line.area, (cx+(left-cx)*zoom)/1920, (cy+(top-cy)*zoom)/1080, w*zoom/1920, h*zoom/1080);
    gl.uniform2f(line.offset, u - left, v - top);
    gl.uniform4f(line.bounds, u, v, u + w, v + h);
    gl.uniform2f(line.center, cx / 1920, cy / 1080);
    gl.uniform1f(line.angle, 0);
    gl.uniform1f(line.zoom, zoom);
    gl.uniform1f(line.alpha, alpha);
    gl.uniform1f(line.shine, shine);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  paint(art.network, 960, 540, 1, .92, .6);
  art.circles.forEach(([cx, cy, , tile], i) => {
    paint(tile, cx, cy, 1 + energy * .055,
      Math.min(1, .91 + .07 * Math.sin(phase + i) + energy * .1), Math.min(3, 1 + energy * 1.1));
  });
  paint(art.labels, 960, 540, 1, 1, 0);

  // Each body shades only its own orbits, instead of looping over all bodies per screen pixel.
  gl.blendFunc(gl.ONE, gl.ONE);
  const light = use(lights);
  gl.uniform1f(light.phase, phase + energy * .12);
  art.circles.forEach(([cx, cy, radius], i) => {
    const extent = radius * 1.7 + 18;
    gl.uniform4f(light.area, (cx - extent)/1920, (cy - extent)/1080, extent/960, extent/540);
    gl.uniform1i(light.body_count, i + 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  });
}

async function decode(url) {
  const response = await fetch(new URL(url, import.meta.url));
  if (!response.ok) throw new Error(`Astral Veil | HTTP ${response.status} for ${url}`);
  return createImageBitmap(await response.blob(), { premultiplyAlpha: "premultiply" });
}


// Only one artwork is resident, either on screen or prepared for the next change.
export function createEngine(canvas, fail, onFirstFrame) {
  surface = canvas;
  let entry, active, frame, deadline, start, burstAt, view, drewFrame;

  function clear() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = active = undefined;
    if (entry?.textures) {
      for (const texture of entry.textures) renderer.gl.deleteTexture(texture);
    }
    entry = null;
    surface.width = surface.height = 1;
  }

  function error(reason) {
    const id = active;
    clear();
    fail(id, String(reason));
  }

  surface.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    renderer = null;
    if (entry) entry.textures = null;
    error("WebGL context lost");
  });

  async function prepare(item) {
    const { name, high, art } = item;
    sources ??= loadShaders().catch(reason => {
      sources = null;
      throw reason;
    });
    const loaded = await Promise.allSettled([
      sources, decode(`./assets/${name}-sky.webp`),
      decode(`./assets/${name}-lines${high ? "-hd" : ""}.webp`)
    ]);
    try {
      if (item !== entry) return;
      const failed = loaded.find(result => result.status === "rejected");
      if (failed) throw failed.reason;
      renderer ??= initialize(loaded[0].value);
      const { gl, lights } = renderer;
      item.textures = [];
      item.textures.scale = high ? 4 / 3 : 1;
      for (const image of loaded.slice(1)) item.textures.push(upload(gl, image.value));
      gl.useProgram(lights.program);
      gl.uniform2fv(lights.uniforms.centers, art.circles.flatMap(([x, y]) => [x / 1920, y / 1080]));
      gl.uniform1fv(lights.uniforms.radii, art.circles.map(([, , r]) => r / 2));
      gl.flush();
      if (active) tick(performance.now());
    } catch (reason) {
      error(reason);
    } finally {
      for (const image of loaded.slice(1)) image.value?.close();
    }
  }

  function tick(now) {
    if (!active) return;
    try {
      if (now >= deadline - .5) {
        const energy = 2.5 * Math.exp(-Math.max(0, now - burstAt) * .0026);
        draw(entry.art, entry.textures, (now - start) * .00052, energy, view);
        if (!drewFrame) {
          drewFrame = true;
          onFirstFrame(active);
        }
        deadline = (now - deadline > 1000 / 60 ? now : deadline) + 1000 / 60;
      }
      frame = requestAnimationFrame(tick);
    } catch (reason) { error(reason); }
  }

  return function handle({ type, id, name, high, size }) {
    if (type === "stop") {
      if (id === active) clear();
    } else if (type === "resize") {
      if (id === active) view = size;
    } else if (type === "burst") {
      if (id === active) burstAt = performance.now();
    } else if (type === "prepare" || type === "play") {
      if (entry?.name !== name || entry.high !== high) {
        clear();
        entry = { name, high, art: high ? hd[name] : artworks[name] };
        prepare(entry);
      }
      if (type === "play") {
        active = id;
        drewFrame = false;
        view = size;
        start = performance.now();
        burstAt = -Infinity;
        deadline = 0;
        if (entry.textures) tick(start);
      }
    }
  };
}
