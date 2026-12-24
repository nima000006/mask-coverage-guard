# Mask Coverage Guard

Small TypeScript helper for measuring the union of Playwright screenshot masks in CSS viewport pixels, with an explicit limit and protected-control checks. Masks can be appropriate for dynamic timestamps; an accidental mask on a Save button may hide a visual regression.

Open `demo.html` in a browser to explore three synthetic examples offline. It visualizes the same geometric algorithm; the real browser screenshot evidence is in `tests/guard.spec.ts`.

## Run the tests

```sh
npm ci
npx playwright install chromium
npm run test:all
```

## Usage

```ts
import { test, expect } from "@playwright/test";
import { assertMaskCoverage } from "./dist/index.js";

test("settings screenshot", async ({ page }) => {
  await page.goto("/settings"); // Use your application's configured baseURL.
  const masks = [page.getByTestId("timestamp")];
  const protectedControls = [
    { name: "Save", locator: page.getByRole("button", { name: "Save" }) }
  ];
  await assertMaskCoverage(page, { masks, protectedControls, maxRatio: 0.05 });
  await expect(page).toHaveScreenshot({ mask: masks });
});
```

`inspectMasks` also returns a structured report without throwing on coverage violations. The area ratio is a fraction between 0 and 1; overlapping masks are counted once. Unmatched mask selectors and absent/invisible protected controls are violations. Any positive intersection with a protected control is a violation, independent of the overall ratio limit.

## Why the real browser check matters

The test captures actual Chromium screenshots of a synthetic settings card before and after deliberately changing Save's background. Screenshot buffers are unequal without masking; when Save is included in the mask they are equal. The guard rejects that mask even though it fits the global threshold. A separate timestamp-only test allows changing time while still exposing the changed Save background. This is a deterministic screenshot-buffer equality test, not a claim about a project's production snapshots.

## Scope and limits

- Designed for viewport screenshots at the current scroll position, not full-page screenshots, clip rectangles, or locator screenshots.
- Run after animations, fonts and layout have settled and immediately before capturing the screenshot. The API does not capture an atomic snapshot of all boxes.
- Uses CSS bounding boxes (including transformed rectangle bounds), not pixel-perfect painted geometry, stacking/occlusion, clipping ancestors, SVG shapes, or accessibility-tree boundaries. Conservative overlap warnings may include occluded or clipped content.
- Explicit protected selectors are required for checking essential controls. No automatic discovery or accessibility certification.
- Does not replace screenshot comparisons or visual review. Geometry thresholds are policy choices.
- Synthetic data only. AI-assisted implementation and verification.

Related documentation: [Playwright screenshot mask option](https://playwright.dev/docs/api/class-pageassertions#page-assertions-to-have-screenshot), [Playwright locator boundingBox](https://playwright.dev/docs/api/class-locator#locator-bounding-box).

## Verification (24 December 2026)

- Node 24.24.0, Playwright 1.66.1, TypeScript 7.1.2 and Linux Chromium 158.0.8127.0 (external Chromium executable; official browser download was unavailable).
- `npm run build` succeeded. `CHROMIUM_EXECUTABLE=/path/to/chromium npm test` passed **10/10** tests.
- The Save mask and timestamp mask cover 3.29% of the viewport, beneath the configured 10% limit, but overlap Save by 4,704 CSS px². Screenshot buffers before/after the regression are equal when masked and different when unmasked. The guard rejects the hidden regression; timestamp-only mask covers 1.25%, passes the guard and exposes the Save change.
- Offline demo exercised at widths 1440, 390 and 320 px with no horizontal overflow, failed script or external network requests.
- Windows, Safari, Firefox and production applications were not tested.

For a custom compatible Chromium executable, set `CHROMIUM_EXECUTABLE` before running tests.
