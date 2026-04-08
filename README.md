# Rotaro

Chrome extension: when you move the pointer to the top-right corner of a large image, a control appears; clicking it opens a floating viewer where you can rotate the image without changing the page layout.

**Viewer shortcuts** (only while the viewer is open): **←** or **[** = 90° counterclockwise, **→** or **]** = 90° clockwise, **Esc** = close.

## Popup

Click the extension icon:

- **Extension enabled**: global toggle (when off, the badge shows `OFF`).
- **Enabled on this site**: only on `http`/`https` pages with a hostname; turning it off adds the host to a local list.

Settings are stored in `chrome.storage.local` (only in your browser).

## Development

Requires [Bun](https://bun.sh/).

```bash
bun install
bun run dev
```

Load the `dist` folder in `chrome://extensions` with Developer mode enabled.

## Build for the Chrome Web Store

```bash
bun run build
```

Zip the **contents** of `dist/` and upload to the [developer dashboard](https://chrome.google.com/webstore/devconsole).

## Permissions (useful store copy)

- **`storage`**: save preferences (global toggle and per-site disabled hosts).
- **`activeTab`**: read the active tab URL when opening the popup for the per-site toggle.
- **Content scripts on `<all_urls>`**: the script is injected broadly but stays idle when the extension is disabled globally or for that host; it does not send data to external servers.

Store listings often require a **privacy policy** stating that you do not collect personal data.

## Store review

Approval can take hours to several days; uploading a ZIP the same day does not guarantee same-day listing.
