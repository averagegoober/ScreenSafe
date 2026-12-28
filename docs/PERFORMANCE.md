# ScreenSafe measurements

Headless Chromium 161.0.8219.4 on Windows, AMD Ryzen 7 7445HS. No CPU throttling. Results describe this machine and the local fixtures. The live services were not benchmarked.

## Timing

The [raw timing results](bench.json) come from `npm run bench`. The test installs a copy with localhost pre-granted, instruments record collection and scan slices in that copy and uses an intercepted page response. No benchmark instrumentation ships in the extension.

| Measure | Samples | Median | 95th percentile | Maximum |
| --- | ---: | ---: | ---: | ---: |
| From start of fixture construction to ready | 15 | 35.8 ms | 50.0 ms | 50.0 ms |
| From end of fixture construction to ready | 15 | 34.1 ms | 47.3 ms | 47.3 ms |
| Initial scan slices | 46 | 1.4 ms | 4.2 ms | 4.3 ms |
| Append and protect ten messages | 150 | 0.3 ms | 0.4 ms | 10.1 ms |
| Incremental scan slices | 150 | 0.1 ms | 0.2 ms | 9.6 ms |
| Input value change to mask update | 120 | 0.2 ms | 0.3 ms | 0.4 ms |
| Animation frame intervals during scrolling and input | 119 | 6.9 ms | 7.1 ms | 7.2 ms |

- The first scan fixture creates 2,500 elements and 2,500 text nodes plus a small control panel. Every fifth message contains an email. All 15 runs checked for zero document opacity during construction and 500 masked rows at readiness. All finished within the 100 ms target. This measures the fixture, not network load or browser startup. Most visits reuse a warmed browser process.
- Ten-message batches met the typical 5 ms target at the median and 95th percentile. The slowest batch exceeded it. The fixture waits for the last expected mask and its pending flag to clear. Timing includes constructing and adding the rows.
- An extra burst appended 5,000 rows. The fixture stayed covered for three sampled frames, took 82.9 ms through the first uncovered frame and ended with 1,800 expected masks across 9,000 rows. The largest processing slice was 4.1 ms.
- The largest instrumented processing slice across these measurements was 9.6 ms. The largest observer collection callback was 0.2 ms. These timings do not bound every browser task. Rendering, page code, configuration changes, disabling, garbage collection and scheduling can take additional time.
- The scroll test moves 60 pixels per animation frame and alternates a field between public and email values. It checks the mask after each update. This is a latency proxy. Live typing, visual smoothness on real sites and lower-end hardware need separate checks.

## Memory method

`npm run soak` loads the unpacked extension in an isolated browser profile and intercepts a Discord URL with local HTML. It uses a synthetic selector contract. No live Discord data is fetched. The fixture keeps 1,250 message rows in the DOM and replaces five rows every 100 ms. Each row has a synthetic avatar, author and email-bearing text element. The test checks for 3,750 masks and an unblocked document every minute, forces garbage collection with the Chrome DevTools Protocol and records renderer JavaScript heap and DOM counts. The heap includes the test page and isolated worlds. It does not measure GPU memory or whole-browser resident memory.

The [per-minute samples](extension-soak.txt) come from the working build at the start of this long run. Subsequent changes tightened error handling, reattachment of shadow styles, semantic username and tooltip coverage, picker behavior and UI formatting. The exact shipping build was used for the short timing tests. The synthetic run cannot establish leak-free operation on a real Discord channel.

## Memory results

The extension run completed 18,000 batches and replaced 90,000 messages over 30 minutes. All 31 samples showed 7,507 DOM nodes and 3,750 masks, with no whole-page fallback. The heap started at 1,990,664 bytes, grew during warmup and reached 2,336,736 bytes at minute 2. Every sample from minute 11 through minute 30 was 2,321,948 bytes. There was no observed sustained growth after warmup. The end-to-start difference was +331,284 bytes, so the literal zero-growth target was not met from cold start. A live Discord test is still unverified.

An earlier [engine-only smoke run](soak.txt) replaced 90,000 simple rows in a 2,500-row fixture over 30 minutes with mocked extension APIs. It ended at 2,459,104 heap bytes and 5,012 DOM nodes. The current soak command runs the more representative unpacked-extension test above.
