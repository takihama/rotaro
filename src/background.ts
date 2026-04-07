function syncBadge(): void {
  chrome.storage.local.get({ globalEnabled: true }, (r) => {
    if (chrome.runtime.lastError) return;
    if (r.globalEnabled === false) {
      chrome.action.setBadgeText({ text: 'OFF' });
      chrome.action.setBadgeBackgroundColor({ color: '#6b7280' });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  });
}

chrome.runtime.onInstalled.addListener(syncBadge);
chrome.runtime.onStartup.addListener(syncBadge);
chrome.storage.onChanged.addListener((_, area) => {
  if (area === 'local') syncBadge();
});

syncBadge();

export {};
