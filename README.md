<p align="center"><img src="public/icon128.png" width="76" alt="ScreenSafe shield"></p>
<h1 align="center">ScreenSafe</h1>
<p align="center"><strong>Privacy mode for any website.</strong><br>Mask sensitive details before you share your screen, go live or take a screenshot.</p>
<p align="center"><a href="https://github.com/averagegoober/ScreenSafe/releases/download/v1.0.0/ScreenSafe-1.0.0.zip"><strong>Download for Chrome · v1.0.0</strong></a> &nbsp; · &nbsp; <a href="#load-the-unpacked-extension">Install</a> &nbsp; · &nbsp; <a href="docs/PERFORMANCE.md">Benchmarks</a> &nbsp; · &nbsp; <a href="docs/CHECKLIST.md">Test checklist</a></p>

<img align="right" width="260" src="docs/popup.png" alt="ScreenSafe toolbar popup showing per-site masking preferences and keyboard shortcuts">

## When to use it

**Live streams** — Hide chat identities, contact details and profile pictures before switching to a browser window. Calibrate each chat layout in private first.

**Screen sharing** — Walk through an inbox, issue tracker or dashboard. Pick an account panel to hide it while keeping the rest of the interface usable.

**Screenshots and tutorials** — Save a rule for a recurring detail such as a customer name. Reuse it across takes and check the final capture before posting.

**Pair programming** — Hide a repository sidebar or account name while reviewing a change. Use test data for credentials and secrets. ScreenSafe does not automatically recognize API keys.

ScreenSafe runs locally in Chrome 120+ with Manifest V3. There is no account, analytics service or remote processing.

<br clear="right">

> [!IMPORTANT]
> ScreenSafe changes what is visible. The original text can still be copied. Check your screen privately before sharing. Browser controls, notifications, images and canvas content can expose information. See [known limits](#known-limits).

## Load the unpacked extension

1. Download **[ScreenSafe-1.0.0.zip](https://github.com/averagegoober/ScreenSafe/releases/download/v1.0.0/ScreenSafe-1.0.0.zip)** from [Releases](https://github.com/averagegoober/ScreenSafe/releases/latest) and extract it into a permanent folder. GitHub's automatic **Source code** archives require a build.
2. In Chrome, open `chrome://extensions` and turn on **Developer mode**.
3. Select **Load unpacked** and choose the folder containing the built `manifest.json` and `worker.js`. In this project that is **dist**. Leave the folder in place.
4. Pin ScreenSafe from Chrome's extensions menu. Open an ordinary HTTP or HTTPS page. **Do the first setup privately, before sharing.**

### Try it

- Click the shield, then **Turn on protection**. Grant access to that site when Chrome asks. The shortcut is **Alt + Shift + S**. Check `chrome://extensions/shortcuts` if Chrome or the operating system reserves it.
- A site setting covers the same protocol and hostname, all paths and ports, across open tabs. Subdomains and HTTP versus HTTPS have separate settings.
- Wait for the badge and check the actual screen before sharing. When you enable protection on a visible page, earlier frames were already visible. Reload once after setup.
- Open **Masking preferences** to change data types. Solid mode makes matched elements fully transparent while leaving their space and click targets in place. Blur uses a 12 px filter. **Weak blur can sometimes be reversed.** Use solid when privacy matters.
- With the page focused, hold **Alt + Shift + R** to reveal ordinary masks. Release R, Alt or Shift to restore them. Loss of focus, a visibility change, page exit or a 10-second timeout also resets reveal. A new press is needed after the timeout. Pending scans and whole-page guards stay covered. The tab title and suppressed native tooltips stay private.
- Choose **Pick an element to hide**, point to a visible element, and click once. Escape cancels. Rename or delete it under **Hidden elements and rules**. The picker stores the position and structural tags only. Check again after navigation.
- To cover repeated items, add a rule using a stable CSS selector such as `.private` or `main > .author`. The simple selector field accepts tags, classes, IDs, the universal selector, spaces and child combinators. Avoid personal text and IDs in both rule names and selectors.
- **All websites** opens settings for saved sites. Turn protection off before using **Forget site and remove access**. Disabling keeps your settings and optional host grant for the next toggle.

| Badge | Meaning |
| --- | --- |
| OFF | No active protection confirmed on this tab. |
| … | Starting. Keep sharing paused. |
| ON | The scan completed and all required patterns have at least one match. Inspect the screen for misses. |
| ! | Stop sharing. The adapter, a saved rule or activation failed. Missing matches block the page. Injection failures may leave it visible. Open the popup and choose **Mask the entire page** or redo setup privately. |
| ALL | The whole document is masked. Turn off **Entire page** to return to selective masking. |

## Set up Discord, Gmail, GitHub, WhatsApp Web or ChatGPT

The five site integrations are **calibrated locally**. They have been tested with synthetic layouts. No signed-in HTML was supplied, and the extension ships without guessed live selectors. The first time you enable one of these sites without setup, the page stays covered.

1. Stop sharing. With protection **off**, open the usual signed-in view and choose **Set up by clicking examples**.
2. Follow the banner. Click a stable part of the main content, a name, then an avatar. Use **Esc** to cancel. If an avatar is missing, choose a view where one is present.
3. Review the number of matches, then confirm to save and turn protection on. The tool derives patterns from up to five levels of ordinary HTML tags. Broad matches can hide unrelated text. A layout change can make the same pattern point to a different item.
4. Inspect a second name and avatar, scroll and change views. Use the picker or **layout patterns** editor to refine coverage. Missing required matches block the page. If you cannot verify a layout, use whole-page masking or leave sharing off.

The [manual checklist](docs/CHECKLIST.md) gives examples for each site. There is no need to send private account data to use setup.

## What to expect on your computer

On disabled sites ScreenSafe registers no page scanner. On enabled sites it covers the page during the initial scan, then processes changed elements in small batches. A large burst can briefly cover the page while it catches up. Use solid masks on long feeds. Blur adds rendering work, especially when many items move during scrolling.

| Local Chromium test | Result | What that means |
| --- | --- | --- |
| 5,000 DOM nodes, 15 loads | 35.8 ms median, 50 ms maximum | A short startup delay on the test PC |
| Ten added messages, 150 batches | 0.3 ms median, 0.4 ms at the 95th percentile | Most updates took under 1 ms. The slowest took 10.1 ms. |
| 120 field changes during scrolling | 0.2 ms median update | Measured value changes on a synthetic page |
| 30-minute simulated chat | 90,000 messages replaced | The measured page heap stabilized at about 2.21 MiB from minute 11 through minute 30. |

The tests ran on Windows with a Ryzen 7 7445HS. The heap measurement includes the fixture and extension scripts. It does not represent total Chrome RAM. We did not measure CPU percentage, GPU memory, battery drain, streaming FPS or live Discord performance. Results will vary by device and page.

**Verification for v1.0.0** — All 29 detector tests passed, including checks for dates, order numbers and version strings. Browser tests covered startup masking, dynamic fields, tooltips, shadow roots, same-origin frames, reveal resets, picker persistence, rule editing, disabling and missing site patterns. The five site layouts were simulated. Read the [measurement report](docs/PERFORMANCE.md) or [try the manual checks](docs/CHECKLIST.md).

## Build and test

Use Node.js 24 and npm. Run these commands from the project folder. In Windows PowerShell, use `npm.cmd` and `npx.cmd` if script execution is restricted.

```sh
npm ci
npm run build
npx playwright install chromium
npm test
npm run fixtures
```

The build type-checks TypeScript and bundles the extension into `dist/`. Only the browser tests need Playwright's Chromium. After changing the build, stop sharing, reload the extension at `chrome://extensions` and reload affected tabs. The fixture server listens only on loopback. Visit [dynamic examples](http://127.0.0.1:8048/dynamic.html) and [the benchmark](http://127.0.0.1:8048/benchmark.html). Enable protection on that hostname and reload. Stop the server with Ctrl+C.

Run `npm run bench` for timing measurements and `npm run soak` for a 30-minute chat simulation. Tests use temporary browser profiles with test-only host grants. Test site traffic is intercepted with local HTML. Load only `dist` in your own browser. See [results and methodology](docs/PERFORMANCE.md).

## Permissions and data

| Permission | Why it is used |
| --- | --- |
| activeTab | Read the current page address after you invoke ScreenSafe, to identify the site. |
| scripting | Register and unregister the matching scripts and startup CSS, apply them to existing tabs, and run the requested setup tool. |
| storage | Save settings, site patterns, chosen rule names and selectors locally. |
| Optional HTTP and HTTPS site access | Chrome needs a site grant for persistent protection on future visits. ScreenSafe requests the current protocol and hostname when you choose to enable or calibrate a site. |

No analytics, network calls, remote code, cloud sync or clipboard permissions. There are no runtime npm dependencies. Installation of build tools and test browsers uses the network. Page text, input values and matches are never persisted. Original tooltips and the current title are held temporarily in memory for restoration. The website itself can still send its own data.

## How it works

- `src/worker.ts` manages per-site registration, user commands and badges. No universal content script runs on disabled sites. The [Chrome scripting API](https://developer.chrome.com/docs/extensions/reference/api/scripting) supports early CSS and dynamic script registration.
- `src/content/main.ts` covers the document during startup and uses a MutationObserver, a weak cache and a time-sliced queue for changed elements. Large bursts keep the page covered while work is outstanding. Structural rules are also CSS rules so matching elements are covered as layouts change.
- `src/content/detect.ts` contains bounded detectors. `src/content/adapters/` contains one entry per site. Only the selected bundle runs. Other sites use the generic entry, which recognizes semantic username fields and alternate-name metadata.
- `src/content/shadow.ts` runs in the page world to signal open shadow roots and programmatic value changes. The events carry no field values. `picker.ts`, `setup.ts` and `reveal.ts` handle interaction. Reveal uses keydown and keyup in the focused document.
- `public/` contains the manifest, extension pages, icons and startup CSS. `src/ui.ts` drives the popup and options. `tests/` contains browser automation and local fixtures.

## Known limits

- This is visual masking. Selecting, copying, inspecting the DOM, screen readers, downloads and page scripts can still access original content. Hidden controls can still receive clicks and keystrokes. Stop sharing before pasting anything you copied.
- Browser UI, address bar, tab previews, browser history, autofill menus, native dialogs, desktop notifications, other apps, Chrome internal pages, the Web Store and the built-in PDF viewer are outside the reliable coverage area. Replacing the page title cannot guarantee that Chrome never displays the original title or URL.
- No OCR or video processing. Canvas, pixels inside images, video, CSS-generated text, background images, closed shadow roots and unauthorized cross-origin or opaque frames can leak information. Same-origin frames run their own detectors. Picking across frame boundaries and revealing every frame at once are unsupported.
- Detectors can miss split text, partial values while typing, unusual international formats, a number adjacent to other digits, unlabeled avatars or usernames, native SVG tooltips, and field changes that bypass events and the standard setter. A whole text-owning element is hidden when a match is found. Very long text nodes over 16,384 characters are masked conservatively when detection is on.
- Matching validates the presence of a pattern. It cannot prove its meaning or that every instance is covered. Picked paths can shift, and a missing custom rule on another view can deliberately block that view. SPA changes are observed through the DOM. Pages with no DOM change do not trigger a new scan.
- Startup CSS is designed to prevent a visible first scan on already-enabled sites. No absolute no-flash guarantee applies to browser startup, session restoration, discarded tabs, newly granted access, extension updates, revoked permissions, injection failures, pages that override CSS, top-layer browser surfaces or hostile scripts. A page can manipulate extension attributes or replace the JavaScript hooks. Test privately after changes.
- Scanning yields at small intervals. Very large single operations, scheduling pauses, garbage collection, expensive selectors, CSS or page code can still exceed a frame budget. Blur and many overlapping rules can make scrolling slower.
