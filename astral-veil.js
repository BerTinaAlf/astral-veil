import { animate, chooseArtwork, prepareNext, randomArtworkName } from "./renderer.js";
import { artworks } from "./artworks.js";

const MODULE = "astral-veil";
const SETTING = "sharedArtwork";
const ARRIVAL_MS = 360;
const MIN_FRAME_MS = 250;
const FIRST_FRAME_TIMEOUT_MS = 1000;
const MAP_REVEAL_TIMEOUT_MS = 15000;
let current;
let prefetchTimer;
let pending = Promise.resolve();
Hooks.once("init", () => {
  game.settings.register(MODULE, SETTING, {
    scope: "world", config: false, type: String, default: "",
    onChange: syncArtwork
  });
  game.modules.get(MODULE).api = {
    show: () => setVisible(true),
    hide: () => setVisible(false)
  };
});

Hooks.once("setup", () => {
  const name = game.settings.get(MODULE, SETTING);
  if (Object.hasOwn(artworks, name)) syncArtwork(name);
  else prepareNext();
});

// Serialize rapid macro presses so a hide cannot overtake a pending show.
function setVisible(visible) {
  if (!game.user.isGM) {
    ui.notifications.warn("星辰帷幕 | 只有 GM 可以开启或关闭全员星空。");
    return;
  }
  pending = pending.then(async () => {
    const name = game.settings.get(MODULE, SETTING);
    if (visible === Object.hasOwn(artworks, name)) return;
    await game.settings.set(MODULE, SETTING, visible ? randomArtworkName() : "");
  }).catch(error => {
    console.error("Astral Veil | Shared artwork update failed", error);
    ui.notifications.error("星辰帷幕 | 无法同步星空，请检查世界设置权限和连接。");
  });
  return pending;
}

function syncArtwork(name) {
  if (!Object.hasOwn(artworks, name)) {
    if (current?.manual) fadeOut();
    return;
  }
  if (current?.manual && !current.dismiss && current.name === name) return;
  begin(null, null, name);
}

function sceneName(scene) {
  if (scene.active || scene.isView || (scene.navigation && scene.visible) || game.user.isGM) {
    return scene.navName || scene.name;
  }
  return "";
}

function close() {
  if (!current) return;
  clearInterval(current.monitor);
  clearTimeout(current.timeout);
  clearTimeout(current.dismiss);
  cancelAnimationFrame(current.revealFrame);
  current.notification?.classList.remove("astral-veil-progress");
  current.stop();
  current.root.remove();
  current = null;
  prefetchTimer = setTimeout(prepareNext, 350);
}

function advance(value) {
  if (!current || value <= current.progress) return;
  current.progress = value;
  current.fill.style.transform = `scaleX(${value})`;
}

function setTitle(scene) {
  const name = sceneName(scene);
  current.title.textContent = name;
  current.label = game.i18n.format("SCENE.Loading", { name });
}

// Read Foundry v14's own per-scene texture progress without wrapping the loader.
function monitor() {
  const { board, root, label } = current;
  if (!board.loading) {
    if (board.ready && board.scene === current.scene) finish(board);
    else close();
    return;
  }
  const hotbar = document.getElementById("hotbar")?.getBoundingClientRect();
  const inset = hotbar?.height && hotbar.top > innerHeight / 2 ? innerHeight - hotbar.top : 0;
  root.style.setProperty("--av-bottom", `${Math.max(inset + 22, innerHeight * .10)}px`);
  if (current.progress >= .88) return;
  if (!current.notification) {
    const bars = document.querySelectorAll("#notifications .notification.progress");
    current.notification = Array.from(bars).find(bar => bar.querySelector("p")?.textContent === label);
    current.notification?.classList.add("astral-veil-progress");
  }
  const pct = parseFloat(current.notification?.style.getPropertyValue("--pct"));
  if (Number.isFinite(pct)) advance(.12 + .74 * Math.min(1, pct / 100));
}

function begin(board, scene, sharedName = "") {
  const manual = Boolean(sharedName);
  if (!manual && current?.manual && !current.dismiss) return;
  close();
  if (!scene && !manual) return;
  const root = document.createElement("div");
  root.id = "astral-veil";
  document.body.append(root);
  clearTimeout(prefetchTimer);
  const artwork = chooseArtwork(sharedName || undefined);
  const veil = { root, manual, name: artwork.name, board, scene, mountedAt: performance.now() };
  current = veil;
  veil.stop = animate(root, artwork, () => {
    if (manual && current?.root === root) {
      close();
      ui.notifications.warn("星辰帷幕 | 星空渲染失败，请检查 WebGL 2 和模组资源。");
    } else veil.renderFailed = true;
  }, () => {
    veil.firstFrameAt = performance.now();
  });
  if (manual) {
    root.classList.add("av-manual");
    return;
  }
  // The renderer has already mounted its canvas. Append the caption without replacing it.
  root.insertAdjacentHTML("beforeend", `
    <div class="av-caption" role="status">
      <div class="av-title"></div>
      <div class="av-status"></div>
      <div class="av-track" aria-hidden="true"><div class="av-fill"></div></div>
    </div>`);
  const lang = game.i18n.lang;
  const message = /^zh/i.test(lang) ? "正在加载地图" : /^ja/i.test(lang) ? "マップを読み込み中" : "Loading scene";
  root.querySelector(".av-status").textContent = message;
  current.progress = 0;
  current.title = root.querySelector(".av-title");
  current.fill = root.querySelector(".av-fill");
  current.monitor = setInterval(monitor, 100);
  current.timeout = setTimeout(close, 120000);
  setTitle(scene);
  advance(.05);
  monitor();
}

function finish(board) {
  const veil = current;
  if (!veil || veil.manual || board.scene !== veil.scene || veil.revealFrame !== undefined) return;
  clearInterval(veil.monitor);
  advance(1);
  const readyAt = performance.now();
  function reveal(now) {
    if (current !== veil) return;
    // v14 can report canvasReady before its Region callbacks and scene transition finish.
    const mapReady = !board.loading && board.root?.visible !== false;
    const frameVisible = veil.firstFrameAt === undefined
      ? veil.renderFailed || now - readyAt >= FIRST_FRAME_TIMEOUT_MS
      : now - veil.firstFrameAt >= MIN_FRAME_MS;
    if (now - readyAt >= MAP_REVEAL_TIMEOUT_MS ||
        (mapReady && frameVisible && now - veil.mountedAt >= ARRIVAL_MS)) fadeOut();
    else veil.revealFrame = requestAnimationFrame(reveal);
  }
  veil.revealFrame = requestAnimationFrame(reveal);
}

function fadeOut() {
  if (!current || current.dismiss) return;
  clearInterval(current.monitor);
  clearTimeout(current.timeout);
  const { root } = current;
  root.addEventListener("animationend", event => {
    if (event.animationName === "av-depart" && current?.root === root) close();
  });
  root.classList.add("av-leaving");
  current.dismiss = setTimeout(close, 750);
}

Hooks.on("canvasTearDown", (board, options) => begin(board, options?.nextScene));
Hooks.on("canvasInit", board => {
  if (current?.manual && !current.dismiss) return;
  // The first map has no tear-down. A redraw can also interrupt an earlier fade.
  if (!current || current.scene !== board.scene || current.initialized) begin(board, board.scene);
  if (!current) return;
  current.initialized = true;
  setTitle(board.scene);
  advance(.12);
});
Hooks.on("canvasDraw", board => {
  if (current && !current.manual && current.scene === board.scene) advance(.88);
});
Hooks.on("canvasReady", finish);
Hooks.on("error", location => {
  if (location === "Canvas#draw" && !current?.manual) close();
});
window.addEventListener("pagehide", close);
