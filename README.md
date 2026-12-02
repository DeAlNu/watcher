# Watcher

**English** · [Bahasa Indonesia](README.id.md)

A Chromium browser extension (Brave, Chrome, Edge, Manifest V3): a floating panel that shows what the page
you're on **uses, sends, receives, and monitors**. Faint when left alone, bold when you touch it with the
cursor. Tested directly in Brave and against Google Apps Script apps (`script.google.com`).

Its purpose is awareness: seeing a page's access, capabilities, and monitoring. It only reads — it does not
change or fake anything on the site. The only action is the **Block permissions** button, which uses the
browser's own permission settings and looks to the site like an ordinary denial.

## Install

1. Open `brave://extensions` (or `chrome://extensions`, `edge://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and pick this folder.
4. Reload any tabs that are already open.

## Use

- Touch the panel: colors appear and the numbers bolden. Click: open details. Drag: move it.
- `Alt+Shift+W`: show or hide the panel in this tab.
- `Alt+Shift+X`: **emergency off** — the panel disappears and this tab's data is wiped from memory.
- Extension icon: adjust clarity, pick **Safe mode** (no trace on the page), **Display-only**, the
  **Semi-Formal** preset, hide-while-recording, hide per site, or the wipe-and-off button.
- **Scan page functions**: reads the page's event listeners and the capabilities present in its code,
  reaching into cross-origin frames such as Apps Script apps.
- The **Active** tab has a **Restricted or locked by the page** list: right-click, copy-paste, keyboard
  shortcuts, text selection, and the guard on close or refresh — so you can see at a glance what's locked
  during a test.

## Access tab: what they can learn

36 items across four tiers. Press **Scan page functions** first so the monitoring statuses fill in — except
**text selection disabled**, which is read straight from the page's styles without a scan.

| Tier | Contents |
| --- | --- |
| Conservative | Leaving the page, time remaining, answers, test number, name, email, position, blocking right-click, copy-paste, keyboard shortcuts (Ctrl+C/V/P/U), text selection disabled |
| Moderate | Typing, clicks, mouse movement, pasted text, time per question, browser and OS, screen size, language, time zone |
| Maximum | Location, clipboard contents, files, camera, microphone, screen recording |
| Window and cursor | Window size, scale/zoom, fullscreen, window minimized, cursor leaving the page, cursor position outside, window position, screen count, idle, screen capture/recording |

| Status | Meaning |
| --- | --- |
| In use, Allowed, Sent | Proven right now |
| Monitored, Blocked by page | An event listener is present on the page |
| In the code | Mentioned in the code, not necessarily run |
| Possible | Any site can, without permission |
| Needs permission, You choose | Requires your consent |
| Denied | Permission refused through the browser |
| Not possible | Cannot be read from inside the browser |

For **Apps Script**, the app runs in a frame inside a Google-owned frame, so the permissions that apply are
the **frame's**, not those of the outer `script.google.com` page. Watcher reads each frame's permissions and
uses the ones that apply to the app.

**Block permissions on this site** denies camera, microphone, location, notifications, and clipboard. If the
site requires one of them, that feature won't work. Screen recording and files always wait for your choice,
so they don't need blocking.

## Window, cursor, and screen capture

- **Size, scale/zoom, fullscreen, window position** are readable by any site without permission. Fullscreen
  via F11 is still read from the window-size change. Scale is a single number combining page zoom and Windows
  scaling.
- **Cursor leaving the page** is readable. **The cursor's position while outside the page is not**, unless you
  hold a mouse button while dragging.
- **Window minimized** and **tab switching** read the same way, via the Page Visibility API.

## Keeping the panel out of screenshots

If the screen is recorded **through the browser** (`getDisplayMedia`) and Watcher detects it, the panel is
hidden automatically and reappears when recording stops. The `Alt+Shift+W` shortcut can still force it to show
if you want.

But there's an honest limit: **the Print Screen key, screen recorders, and monitoring apps outside the browser
cannot be detected by any extension.** If they capture, whatever is on screen — the panel included — is
captured too, and no extension can prevent it. The only sure way: use **Safe mode** (extension icon →
*here only*), which draws nothing on the page. See the details in the Access tab.

## Safe mode, display-only, and emergency off

These are all under your own control. Nothing runs automatically to "avoid being caught."

- **Safe mode** (extension icon → *here only*): draws nothing on the page. The only sure way to keep the panel
  out of screenshots, and the page sees no extra element at all.
- **Display-only** (click-through): the panel stays visible and clear, but `pointer-events: none` — clicks and
  hover pass through to the page, and the panel can't be clicked or dragged. Details open automatically so
  they're readable without touching. This is a display choice, **not** concealment: the element is still there
  and still visible.
- **Semi-Formal**: a preset that turns on overlay + display-only + hide-while-recording + low clarity.
- **Emergency off** (`Alt+Shift+X` or the popup button): the panel disappears instantly, this tab's data (log,
  hosts) is wiped from memory, and collection stops until you reload the page or turn it back on with
  `Alt+Shift+W`.

**Deliberately absent:** there is no mode that automatically detects "we might be caught" and then wipes traces
to deceive a proctor. That's outside this tool's purpose, and it's impossible anyway: proctoring or
device-management apps running **outside the browser** can still see the list of extensions, and screenshots
capture whatever is on screen. The only truly clean way during an exam is to **install no extensions at all** —
use a fresh, empty Brave profile.

## Lab: see for yourself

```
npm run lab
```

- `http://localhost:4173` — a page that plays the role of an ordinary site, tries all 36 capabilities, then
  writes **Success** or **Failed**.
- `http://localhost:4173/gas` — a version wrapped in a sandboxed cross-origin frame, mimicking the Apps Script
  layout, to test scanning through frames.

The server only accepts connections from this computer, and a CSP forbids the page from sending data anywhere.

To test against the real `script.google.com`, use your own account:

```
npm run lab:gas
```

Then create a new Apps Script project, copy the generated `lab/apps-script/Code.gs` and
`lab/apps-script/Index.html`, **Deploy › Web app**, and open the URL. It reads no account, stores nothing,
sends no results.

## What it reads

| Part | Source |
| --- | --- |
| Sent, received, log | `chrome.webRequest`, outside the page |
| Camera, microphone, screen, permissions, storage, window | DOM and permission state, from the isolated world |
| What the page listens to, code contents, per-frame permissions | `chrome.debugger`, only when the scan button is pressed |
| Trackers | a short list in `src/trackers.js` |

Only sizes, hosts, paths, and field **names** are recorded. Values are not stored. Data lives in browser memory
(`storage.session`), is gone when the browser closes, and is sent nowhere.

## How visible it is to sites

No extension can be guaranteed 100% undetectable. Here's the real state:

| Thing | Visible to the site? |
| --- | --- |
| Extension files and ID | No, there are no `web_accessible_resources` |
| Patched browser functions, global variables | None |
| Extra network requests | None |
| **Safe mode** (*here only*) | No element in the DOM at all |
| **Over the page** mode | Yes: one empty `<div popover>` on `<html>`. Its contents are closed, its existence is not |
| Scan button | Yes: the browser's debug bar triggers one `resize` event |
| Recording or screen sharing through the browser | The panel is hidden automatically |
| Device admin, exam apps, monitoring extensions | Yes, the extension list can be read from outside the page |

## For tests, exams, or job screening

**Do not run this extension while a test is in progress.** It is **not** built to deceive a proctor: it does
not hide itself from proctoring apps, does not fake page-leave detection, and does not unblock copy-paste. That
is deliberate. Using a tool to deceive an exam proctor is an integrity violation (academic dishonesty /
proctoring circumvention) and can void your results or lead to sanctions.

The safe, rule-abiding way: create a fresh browser profile with no extensions and no other accounts, open only
the test page, allow only what is actually required, then revoke those permissions afterward. Clear sensitive
data from the clipboard. To find out what data a site stores, ask the organizer directly; Indonesia's PDP law
(Law 27/2022) gives you that right.

## Limits

- Sent size is counted from the body and query, without headers. Received size may fall short when a
  cross-origin server doesn't state `Content-Length`.
- WebSocket message contents are not read, only the connection opening.
- Camera and microphone are detected when their stream is attached to a `<video>` or `<audio>` element.
- "In the code" means the capability is written in a script, not proof it is running.
- Sent field names are read only at the top level, so "not seen sent" is not proof it wasn't sent.
- "Not visible" holds as of the scan. A page can attach monitors later, so rescan when needed.
- Hide-while-recording applies only to recording through the browser. Screenshots and recorders outside the
  browser are invisible — use Safe mode.

## Tests

`npm test` — 31 dependency-free logic tests, including hide-while-recording, display-only, per-frame Apps
Script permissions, detection of cancelled keyboard shortcuts, and text selection locked via CSS. Emergency
off and click-through are also tested in real Brave (outside this repo).
