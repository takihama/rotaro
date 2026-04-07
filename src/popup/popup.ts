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

const globalToggle = document.getElementById('global-toggle') as HTMLInputElement;
const siteToggle = document.getElementById('site-toggle') as HTMLInputElement;
const siteHostEl = document.getElementById('site-host') as HTMLSpanElement;
const siteHint = document.getElementById('site-hint') as HTMLParagraphElement;

async function refresh(): Promise<void> {
  const tab = await queryActiveTab();
  const { host, reason } = tabHostname(tab);
  const s = await storageGet();

  globalToggle.checked = s.globalEnabled;

  if (host) {
    siteHostEl.textContent = host;
    siteHint.hidden = true;
    siteToggle.disabled = !s.globalEnabled;
    siteToggle.checked = s.globalEnabled && !s.disabledHosts.includes(host);
  } else {
    siteHostEl.textContent =
      reason === 'internal' ? '(browser internal page)' : '(no site URL)';
    siteHint.hidden = false;
    siteHint.textContent =
      'Per-site control only applies on normal web pages (http/https) with a hostname.';
    siteToggle.disabled = true;
    siteToggle.checked = false;
  }
}

globalToggle.addEventListener('change', async () => {
  await storageSet({ globalEnabled: globalToggle.checked });
  await refresh();
});

siteToggle.addEventListener('change', async () => {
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
});

void refresh();

export {};
