const MIN_IMG = 48;
const HOTSPOT_BTN = 32;
const HOTSPOT_WRAP_W = HOTSPOT_BTN;
const HOTSPOT_ZONE_H = 44;
const HOTSPOT_EDGE_PAD = 4;
const HOTSPOT_SHIFT_STEP = 4;
const HOTSPOT_RECT_SAMPLE_STEP = 5;
const HOTSPOT_ZONE_PAD_X = 12;
const HOTSPOT_ZONE_PAD_Y = 10;

const DEFAULTS = {
  globalEnabled: true,
  disabledHosts: [] as string[],
};

function storageGet(): Promise<{ globalEnabled: boolean; disabledHosts: string[] }> {
  return new Promise((resolve) => {
    chrome.storage.local.get(DEFAULTS, (r) => {
      resolve({
        globalEnabled: Boolean(r.globalEnabled),
        disabledHosts: Array.isArray(r.disabledHosts) ? r.disabledHosts : [],
      });
    });
  });
}

function effectiveEnabled(s: { globalEnabled: boolean; disabledHosts: string[] }): boolean {
  const h = window.location.hostname;
  if (!s.globalEnabled) return false;
  if (h && s.disabledHosts.includes(h)) return false;
  return true;
}

function iconRotateCcw(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`;
}

function iconX(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
}

let listenersBound = false;
let rafMove = 0;
let pendingMove: MouseEvent | null = null;

const hotspotWrap = document.createElement('div');
hotspotWrap.className = 'rotaro-hotspot-wrap';

const btnInlineRotate = document.createElement('button');
btnInlineRotate.type = 'button';
btnInlineRotate.className = 'rotaro-hotspot-btn';
btnInlineRotate.setAttribute('aria-label', 'Open viewer to rotate image');
btnInlineRotate.innerHTML = iconRotateCcw();

hotspotWrap.append(btnInlineRotate);
document.documentElement.appendChild(hotspotWrap);

let hotspotTarget: HTMLImageElement | null = null;

function hideHotspot(): void {
  hotspotWrap.classList.remove('rotaro-hotspot-wrap--visible');
  hotspotTarget = null;
}

function topElementAtPoint(clientX: number, clientY: number): Element | null {
  const stack = document.elementsFromPoint(clientX, clientY);
  for (const el of stack) {
    if (!(el instanceof Element)) continue;
    if (isRotaroUI(el)) continue;
    return el;
  }
  return null;
}

function isPixelStackTopTargetImg(img: HTMLImageElement, clientX: number, clientY: number): boolean {
  const hit = topElementAtPoint(clientX, clientY);
  if (!hit) return false;
  return hit instanceof HTMLImageElement && hit === img;
}

/** True only if hit-testing every sample in the fixed-size button rect shows the photo on top (no foreign controls on top). */
function isHotspotRectClear(img: HTMLImageElement, left: number, top: number): boolean {
  const x1 = left + HOTSPOT_WRAP_W;
  const y1 = top + HOTSPOT_BTN;
  const xs: number[] = [];
  for (let x = left; x < x1; x += HOTSPOT_RECT_SAMPLE_STEP) xs.push(x + 0.5);
  if (xs.length === 0 || xs[xs.length - 1] < x1 - 0.25) xs.push(x1 - 0.5);
  const ys: number[] = [];
  for (let y = top; y < y1; y += HOTSPOT_RECT_SAMPLE_STEP) ys.push(y + 0.5);
  if (ys.length === 0 || ys[ys.length - 1] < y1 - 0.25) ys.push(y1 - 0.5);
  for (const sx of xs) {
    for (const sy of ys) {
      if (!isPixelStackTopTargetImg(img, sx, sy)) return false;
    }
  }
  return true;
}

function getHotspotPlacement(img: HTMLImageElement): { left: number; top: number } | null {
  const r = img.getBoundingClientRect();
  const maxOffset = Math.max(0, r.width - HOTSPOT_WRAP_W - HOTSPOT_EDGE_PAD * 2);
  const topPx = r.top + HOTSPOT_EDGE_PAD;

  for (let offset = 0; offset <= maxOffset; offset += HOTSPOT_SHIFT_STEP) {
    const left = r.right - HOTSPOT_WRAP_W - HOTSPOT_EDGE_PAD - offset;
    if (left < r.left + 2) break;
    if (isHotspotRectClear(img, left, topPx)) {
      return { left: Math.round(left), top: Math.round(topPx) };
    }
  }

  return null;
}

function hotZoneContains(
  placement: { left: number; top: number },
  img: HTMLImageElement,
  clientX: number,
  clientY: number,
): boolean {
  const r = img.getBoundingClientRect();
  if (r.width < MIN_IMG || r.height < MIN_IMG) return false;
  const { left, top } = placement;
  return (
    clientX >= left - HOTSPOT_ZONE_PAD_X &&
    clientX <= left + HOTSPOT_WRAP_W + HOTSPOT_ZONE_PAD_X &&
    clientY >= r.top &&
    clientY <= Math.max(r.top + HOTSPOT_ZONE_H, top + HOTSPOT_BTN + HOTSPOT_ZONE_PAD_Y)
  );
}

function isRotaroUI(el: Element): boolean {
  return el.closest('.rotaro-hotspot-wrap, .rotaro-lightbox') !== null;
}

function targetImg(ev: MouseEvent): HTMLImageElement | null {
  const stack = document.elementsFromPoint(ev.clientX, ev.clientY);
  if (stack.length > 0) {
    for (const el of stack) {
      if (!(el instanceof Element)) continue;
      if (isRotaroUI(el)) return null;
      if (el instanceof HTMLImageElement) {
        const r = el.getBoundingClientRect();
        if (r.width >= MIN_IMG && r.height >= MIN_IMG) return el;
      }
    }
  }

  for (const n of ev.composedPath()) {
    if (!(n instanceof HTMLImageElement)) continue;
    if (isRotaroUI(n)) continue;
    const r = n.getBoundingClientRect();
    if (r.width >= MIN_IMG && r.height >= MIN_IMG) return n;
  }

  return null;
}

function onMouseMove(ev: MouseEvent): void {
  pendingMove = ev;
  if (rafMove) return;
  rafMove = requestAnimationFrame(() => {
    rafMove = 0;
    const e = pendingMove;
    pendingMove = null;
    if (!e) return;

    if (e.target instanceof Node && hotspotWrap.contains(e.target)) {
      return;
    }

    const img = targetImg(e);
    if (!img) {
      hideHotspot();
      return;
    }

    const placement = getHotspotPlacement(img);
    if (!placement || !hotZoneContains(placement, img, e.clientX, e.clientY)) {
      hideHotspot();
      return;
    }

    hotspotTarget = img;
    hotspotWrap.style.left = `${placement.left}px`;
    hotspotWrap.style.top = `${placement.top}px`;
    hotspotWrap.classList.add('rotaro-hotspot-wrap--visible');
  });
}

let overlay: HTMLDivElement | null = null;
let rotationDeg = 0;
let escapeHandler: ((k: KeyboardEvent) => void) | null = null;

const STAGE_PAD = 10;

function layoutLightboxImage(preview: HTMLImageElement, stage: HTMLElement, deg: number): void {
  preview.style.transform = '';
  void preview.offsetWidth;

  const innerW = stage.clientWidth - STAGE_PAD * 2;
  const innerH = stage.clientHeight - STAGE_PAD * 2;
  if (innerW <= 0 || innerH <= 0) return;

  const w = preview.offsetWidth;
  const h = preview.offsetHeight;
  if (w === 0 || h === 0) return;

  const rad = (deg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const bboxW = w * cos + h * sin;
  const bboxH = w * sin + h * cos;

  const s = Math.min(1, innerW / bboxW, innerH / bboxH);
  preview.style.transform = `scale(${s}) rotate(${deg}deg)`;
}

function closeLightbox(): void {
  if (escapeHandler) {
    document.removeEventListener('keydown', escapeHandler, true);
    escapeHandler = null;
  }
  overlay?.remove();
  overlay = null;
  rotationDeg = 0;
}

function openLightbox(source: HTMLImageElement): void {
  closeLightbox();
  rotationDeg = 0;

  const root = document.createElement('div');
  root.className = 'rotaro-lightbox';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'rotaro image viewer');
  root.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight BracketLeft BracketRight Escape');

  const backdrop = document.createElement('div');
  backdrop.className = 'rotaro-lightbox__backdrop';

  const panel = document.createElement('div');
  panel.className = 'rotaro-lightbox__panel';

  const viewport = document.createElement('div');
  viewport.className = 'rotaro-lightbox__viewport';

  const stage = document.createElement('div');
  stage.className = 'rotaro-lightbox__stage';

  const chrome = document.createElement('div');
  chrome.className = 'rotaro-lightbox__chrome';

  const toolbar = document.createElement('div');
  toolbar.className = 'rotaro-lightbox__toolbar';

  const btnRotate = document.createElement('button');
  btnRotate.type = 'button';
  btnRotate.className = 'rotaro-lightbox__btn';
  btnRotate.setAttribute('aria-label', 'Rotate 90 degrees counterclockwise');
  btnRotate.innerHTML = iconRotateCcw();

  const btnClose = document.createElement('button');
  btnClose.type = 'button';
  btnClose.className = 'rotaro-lightbox__btn';
  btnClose.setAttribute('aria-label', 'Close viewer');
  btnClose.innerHTML = iconX();

  const preview = document.createElement('img');
  preview.className = 'rotaro-lightbox__img';
  preview.alt = source.alt || '';
  preview.decoding = 'async';
  preview.src = source.currentSrc || source.src;
  if (source.referrerPolicy) preview.referrerPolicy = source.referrerPolicy;
  if (source.crossOrigin) preview.crossOrigin = source.crossOrigin;

  function rotateBy(deltaDeg: number): void {
    rotationDeg += deltaDeg;
    layoutLightboxImage(preview, stage, rotationDeg);
  }

  btnRotate.addEventListener('click', (ev) => {
    ev.stopPropagation();
    rotateBy(-90);
  });

  btnClose.addEventListener('click', (ev) => {
    ev.stopPropagation();
    closeLightbox();
  });

  backdrop.addEventListener('click', () => closeLightbox());
  panel.addEventListener('click', (ev) => ev.stopPropagation());

  escapeHandler = (k: KeyboardEvent) => {
    if (k.key === 'Escape') {
      k.preventDefault();
      k.stopPropagation();
      closeLightbox();
      return;
    }
    const ccw = k.key === 'ArrowLeft' || k.code === 'BracketLeft';
    const cw = k.key === 'ArrowRight' || k.code === 'BracketRight';

    if (ccw) {
      k.preventDefault();
      k.stopPropagation();
      rotateBy(-90);
      return;
    }
    if (cw) {
      k.preventDefault();
      k.stopPropagation();
      rotateBy(90);
    }
  };
  document.addEventListener('keydown', escapeHandler, true);

  toolbar.append(btnRotate, btnClose);
  chrome.append(toolbar);
  stage.append(preview);
  viewport.append(stage, chrome);
  panel.append(viewport);
  root.append(backdrop, panel);
  document.documentElement.appendChild(root);
  overlay = root;

  const runLayout = () => layoutLightboxImage(preview, stage, rotationDeg);
  if (preview.complete) runLayout();
  else preview.addEventListener('load', runLayout, { once: true });

  btnClose.focus();
}

btnInlineRotate.addEventListener('click', (ev) => {
  ev.preventDefault();
  ev.stopPropagation();
  if (hotspotTarget) openLightbox(hotspotTarget);
});

function bindListeners(): void {
  if (listenersBound) return;
  listenersBound = true;
  document.addEventListener('mousemove', onMouseMove, true);
}

function unbindListeners(): void {
  if (!listenersBound) return;
  listenersBound = false;
  document.removeEventListener('mousemove', onMouseMove, true);
  if (rafMove) {
    cancelAnimationFrame(rafMove);
    rafMove = 0;
  }
  pendingMove = null;
  hideHotspot();
  closeLightbox();
}

async function applyState(): Promise<void> {
  const s = await storageGet();
  if (effectiveEnabled(s)) bindListeners();
  else unbindListeners();
}

void applyState();

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.globalEnabled || changes.disabledHosts) void applyState();
});

export {};
