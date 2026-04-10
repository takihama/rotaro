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

function storageSet(partial: Record<string, unknown>): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set(partial, () => resolve());
  });
}

function queryActiveTab(): Promise<chrome.tabs.Tab | undefined> {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      resolve(tabs[0]);
    });
  });
}

function tabHostname(tab: chrome.tabs.Tab | undefined): { host: string | null; reason: 'ok' | 'internal' | 'unknown' } {
  const url = tab?.url;
  if (!url) return { host: null, reason: 'unknown' };
  try {
    const u = new URL(url);
    const p = u.protocol;
    if (p === 'chrome:' || p === 'chrome-extension:' || p === 'edge:' || p === 'about:' || p === 'brave:' || p === 'opera:') {
      return { host: null, reason: 'internal' };
    }
    if (!u.hostname) return { host: null, reason: 'internal' };
    return { host: u.hostname, reason: 'ok' };
  } catch {
    return { host: null, reason: 'unknown' };
  }
}

const globalToggle = document.getElementById('global-toggle') as HTMLInputElement | null;
const siteToggle = document.getElementById('site-toggle') as HTMLInputElement | null;
const siteHostEl = document.getElementById('site-host') as HTMLSpanElement | null;
const siteHint = document.getElementById('site-hint') as HTMLParagraphElement | null;

function hasChromeExtensionApis(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    chrome.storage != null &&
    chrome.storage.local != null &&
    chrome.tabs != null &&
    typeof chrome.tabs.query === 'function'
  );
}

async function refresh(): Promise<void> {
  if (!globalToggle || !siteToggle || !siteHostEl) return;
  if (!hasChromeExtensionApis()) return;

  try {
    const tab = await queryActiveTab();
    const { host, reason } = tabHostname(tab);
    const s = await storageGet();

    globalToggle.checked = s.globalEnabled;

    document.documentElement.classList.toggle('popup--global-off', !s.globalEnabled);

    if (host) {
      siteHostEl.textContent = host;
      if (siteHint) siteHint.hidden = true;
      siteToggle.disabled = !s.globalEnabled;
      siteToggle.checked = s.globalEnabled && !s.disabledHosts.includes(host);
    } else {
      siteHostEl.textContent =
        reason === 'internal' ? '(browser internal page)' : '(no site URL)';
      if (siteHint) siteHint.hidden = false;
      siteToggle.disabled = true;
      siteToggle.checked = false;
    }
  } catch {
    /* popup: evita rechazos no capturados si chrome.* falla */
  }
}

globalToggle?.addEventListener('change', async () => {
  if (!globalToggle || !hasChromeExtensionApis()) return;
  try {
    await storageSet({ globalEnabled: globalToggle.checked });
    await refresh();
  } catch {
    /* ignore */
  }
});

siteToggle?.addEventListener('change', async () => {
  if (!siteToggle || !hasChromeExtensionApis()) return;
  try {
    const tab = await queryActiveTab();
    const { host } = tabHostname(tab);
    if (!host) return;

    const s = await storageGet();
    const set = new Set(s.disabledHosts);
    if (siteToggle.checked) {
      set.delete(host);
    } else {
      set.add(host);
    }
    await storageSet({ disabledHosts: [...set] });
    await refresh();
  } catch {
    /* ignore */
  }
});

void refresh().catch(() => {});

export {};
