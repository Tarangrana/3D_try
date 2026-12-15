import './style.css';
import { CAMERA_VIEWS, LANDMARKS } from './shared/geography.js';
import { createBabylonWorld } from './babylon/BabylonWorld.js';

const container = document.getElementById('canvas-container');
const loaderFill = document.getElementById('loader-bar-fill');
const loaderStatus = document.getElementById('loading-status');
const loadingScreen = document.getElementById('loading-screen');
const gpuBadge = document.getElementById('gpu-badge');
const toastBanner = document.getElementById('toast-banner');
const dropOverlay = document.getElementById('glb-drop-overlay');

const walkBanner = document.getElementById('walk-banner');
const walkBtn = document.getElementById('btn-walk-mode');
const tourBtn = document.getElementById('btn-auto-tour');
const audioBtn = document.getElementById('btn-audio-toggle');
const glbBtn = document.getElementById('btn-load-glb');
const glbInput = document.getElementById('glb-file-input');
const poisBtn = document.getElementById('btn-toggle-pois');
const poiLayer = document.getElementById('poi-layer');
const poiCard = document.getElementById('poi-card');
const poiZone = document.getElementById('poi-card-zone');
const poiTitle = document.getElementById('poi-card-title');
const poiDesc = document.getElementById('poi-card-desc');
const restoreBtn = document.getElementById('btn-restore-hud');

let world = null;
let walkMode = false;
let autoTour = false;
let audioEnabled = false;
let showPois = true;
let toastTimer = null;

function setProgress(pct, text) {
  if (loaderFill) loaderFill.style.width = `${pct}%`;
  if (loaderStatus && text) loaderStatus.textContent = text;
}

function showToast(msg, duration = 3200) {
  if (!toastBanner) return;
  toastBanner.textContent = msg;
  toastBanner.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBanner.classList.add('hidden'), duration);
}

// Create Landmark POI Pins
const poiPinMap = new Map();
for (const lm of LANDMARKS) {
  const el = document.createElement('button');
  el.className = 'poi-pin';
  el.innerHTML = `<span class="poi-dot"></span><span>${lm.name}</span>`;
  el.addEventListener('click', () => {
    selectView(lm.view, 1.35);
    poiZone.textContent = lm.zone;
    poiTitle.textContent = lm.name;
    poiDesc.textContent = lm.desc;
    poiCard.classList.remove('hidden');
  });
  poiLayer.appendChild(el);
  poiPinMap.set(lm.id, el);
}

document.getElementById('poi-card-close')?.addEventListener('click', () => {
  poiCard.classList.add('hidden');
});

function handleProjectedPois(projected) {
  if (!showPois || document.body.classList.contains('hud-hidden')) return;
  for (const p of projected) {
    const el = poiPinMap.get(p.id);
    if (!el) continue;
    if (p.visible) {
      el.style.display = 'inline-flex';
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
    } else {
      el.style.display = 'none';
    }
  }
}

function selectView(viewKey, duration = 1.45) {
  if (walkMode) toggleWalk(false);
  world?.flyToView(viewKey, duration);
  document.querySelectorAll('.cam-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewKey);
  });
}

function toggleWalk(enabled) {
  walkMode = enabled;
  if (enabled) {
    autoTour = false;
    tourBtn?.classList.remove('active');
    walkBanner.classList.remove('hidden');
    walkBtn?.classList.add('active');
  } else {
    walkBanner.classList.add('hidden');
    walkBtn?.classList.remove('active');
  }
  world?.setWalkMode(enabled);
}

function toggleAudio() {
  if (!world) return;
  audioEnabled = world.setAudioEnabled(!audioEnabled);
  audioBtn?.classList.toggle('active', audioEnabled);
  const icon = audioBtn?.querySelector('.btn-icon');
  if (icon) icon.textContent = audioEnabled ? '🔊' : '🔇';
  showToast(audioEnabled ? '🔊 Spatial Himalayan Ambience On' : '🔇 Audio Muted', 2000);
}

function toggleHud() {
  const hidden = document.body.classList.toggle('hud-hidden');
  restoreBtn.classList.toggle('hidden', !hidden);
}

async function handleGlbFile(file) {
  if (!world || !file) return;
  if (!/\.(glb|gltf)$/i.test(file.name)) {
    showToast('Please select a Blender .glb or .gltf file.');
    return;
  }
  showToast(`Loading ${file.name}…`, 5000);
  try {
    const info = await world.importGlbFile(file);
    showToast(`📦 Placed ${info.name} (${info.meshCount} meshes) onto terrain!`, 4000);
  } catch (err) {
    console.error('Failed to import .glb:', err);
    showToast(`Could not load ${file.name}. Check console for details.`);
  }
}

// Drag & Drop Blender .glb directly onto browser viewport!
let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragDepth++;
  dropOverlay?.classList.remove('hidden');
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dropOverlay?.classList.add('hidden');
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  dropOverlay?.classList.add('hidden');
  const file = e.dataTransfer?.files?.[0];
  if (file) handleGlbFile(file);
});

// HUD Wiring
document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => selectView(btn.dataset.view));
});

document.querySelectorAll('.time-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    world?.setTimeOfDay(btn.dataset.time);
    document.querySelectorAll('.time-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

walkBtn?.addEventListener('click', () => toggleWalk(!walkMode));
document.getElementById('btn-exit-walk')?.addEventListener('click', () => toggleWalk(false));
audioBtn?.addEventListener('click', toggleAudio);

glbBtn?.addEventListener('click', () => glbInput?.click());
glbInput?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) handleGlbFile(file);
  e.target.value = '';
});

tourBtn?.addEventListener('click', () => {
  if (walkMode) toggleWalk(false);
  autoTour = !autoTour;
  tourBtn.classList.toggle('active', autoTour);
  world?.setAutoTour(autoTour);
});

poisBtn?.addEventListener('click', () => {
  showPois = !showPois;
  poisBtn.classList.toggle('active', showPois);
  poiLayer.style.display = showPois ? 'block' : 'none';
});

document.getElementById('btn-toggle-hud')?.addEventListener('click', toggleHud);
restoreBtn?.addEventListener('click', toggleHud);

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'f') {
    toggleWalk(!walkMode);
  } else if (k === 'm') {
    toggleAudio();
  } else if (k === 'escape' && walkMode) {
    toggleWalk(false);
  } else if (k === 'h') {
    toggleHud();
  } else if (!walkMode && k >= '1' && k <= '7') {
    const keys = Object.keys(CAMERA_VIEWS);
    const chosen = keys[parseInt(k, 10) - 1];
    if (chosen) selectView(chosen);
  }
});

// Boot Pure Babylon.js WebGPU / WebGL2 Hybrid World
async function start() {
  try {
    world = await createBabylonWorld(container, {
      setProgress,
      onUserInterruptTour: () => {
        autoTour = false;
        tourBtn?.classList.remove('active');
      },
      onProjectPois: handleProjectedPois,
      onBackendReady: (backend) => {
        if (gpuBadge) {
          gpuBadge.textContent = `Babylon • ${backend}`;
          gpuBadge.classList.toggle('webgpu', backend === 'WebGPU');
        }
      },
    });
    setProgress(100, 'Welcome to the Himalayan Valley!');
    setTimeout(() => loadingScreen?.classList.add('fade-out'), 280);
  } catch (err) {
    console.error('Failed to boot Himalayan Valley:', err);
    setProgress(100, 'Error initializing WebGPU/WebGL2. Check console.');
  }
}

start();
