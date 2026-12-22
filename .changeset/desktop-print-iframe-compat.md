---
"@mj-biz-apps/voting-ng": patch
---

Replace the `window.open` + `document.write` report printer in `PrintReport` with a hidden same-origin `<iframe srcdoc>` helper (with `script-src 'none'` CSP and `afterprint` + fallback timeout cleanup) for desktop/Electron compatibility.
