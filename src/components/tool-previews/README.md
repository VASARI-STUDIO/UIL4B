# Shared tool previews

This module owns framing, use navigation and export feedback. It has no tool registry, tool state, serializers, account gate, allowance checks, analytics or scene library. Each page imports it locally. Gradient keeps its existing implementation.

## Frozen composition contract

`ToolPreview({ toolId, uses, activeUseId, onUseChange, model, renderScene, action })`

- `toolId`: the page's stable tool identifier.
- `uses`: a tool-local array of 3 to 6 entries with unique ids. Each entry is `{ id, label, scene, viewport, exportId, caption }`. Labels name destinations, not formats. `scene` is a tool-owned identifier; shared code does not interpret it.
- `viewport`: `{ width, height }` in logical CSS pixels, both finite positive numbers. Alternatively `(model) => ({ width, height })` resolves live custom dimensions. Invalid dimensions throw; the page must show its invalid or empty state before supplying invalid dimensions.
- `activeUseId`: controlled by the page and present in `uses`.
- `onUseChange(id)`: selects a destination. It preserves edits and must not generate output, consume credits or save. Any intended destination preset or output format change must also appear in the existing page controls.
- `model`: the current page-owned result and settings, passed unchanged to `renderScene(activeUse, model)`. Only this active scene is rendered. There is no scene key, so the same child component type and position can retain a canvas and viewer across switches. Keep its creation effect independent of the use and update it through its existing API.
- `action`: `{ label, description, callback, ready, busy?, code? }`. The callback closes over the current result. `ready` must be explicitly `true`; `busy` represents work already running on the page. Optional `code` is text, never HTML.

Use entries may also supply `loading`, `error`, `attribution` and `overlay` nodes, passed to SceneFrame. Supply a useful error node with the page-owned retry control. SceneFrame and ExportFooter are also available independently.

## Frame and interaction

`SceneFrame({ viewport, children, label?, caption?, loading?, error?, attribution?, overlay? })` measures its stage with ResizeObserver and applies one scale, `min(availableWidth / logicalWidth, availableHeight / logicalHeight)`, to the whole logical viewport. The stage letterboxes unused space. Width and height never respond to host width unless the page explicitly resolves another viewport. Text uses logical CSS sizes; shared code never clamps individual text sizes. Container queries inside the viewport measure logical width.

The logical size and fit percentage remain outside the artwork. Inspect at logical size sets the scale to one with scroll access; Fit preview restores fitting. Set `--tp-stage-height` on the host to allocate the available centre height. Defaults are 420px on desktop and 50dvh on phones. The frame, caption and toolbar have no panel borders or nested cards.

Children keep native pointer, focus and keyboard events. The frame does not capture events, set inert, set an image role or disable pointer events on content. Loading and error hide the artwork without unmounting the child. The optional overlay is outside the scaled artwork; its empty area passes pointer events through and its children can be interactive. Static mock controls must be decorative markup without keyboard stops. Real editors and canvases keep their accessible controls. A canvas adapter must translate pointer coordinates using its displayed bounding rectangle when its API needs logical coordinates.

`UsesList({ uses, activeUseId, onUseChange, label? })` is a labelled nav of native buttons. Tab reaches each use; Enter and Space activate it. Current state uses fill and weight, with visible keyboard focus. At 767px and below, ToolPreview initially shows the list. Selection opens the preview and focuses its heading. Back to uses restores focus to the selected button. Returning to the list hides, but does not unmount, the scene. Desktop selection keeps focus on its button. No forced animation is used; reduced motion also disables inherited button motion. The frame toolbar never wraps and adds no extra actions or format menu; future extras belong in the host's More menu.

## Export outcome contract

ExportFooter awaits the page's callback exactly once per activation and blocks duplicate activation while pending. The page owns all existing gates, allowance checks, analytics and export logic. Adapters must await the actual copy, conversion or download initiation, not fire and forget. The footer cannot verify that the operating system saved a file.

- Resolving `undefined`, `true` or `{ ok: true }` means success, allowing existing void callbacks.
- Throwing, rejecting, returning `false` or `{ ok: false }` means failure. Feedback offers another attempt and no model is changed.
- Returning `{ cancelled: true }` means no export occurred, for example after an account gate opens. It returns to idle without a success claim. Adapt existing gate callbacks to this outcome when they return early.

`ExportFooter({ action, contextKey? })` uses `contextKey` to associate completed feedback with an output context. ToolPreview supplies tool, use and export identifiers. A pending callback keeps the shared footer busy even if the destination changes; old feedback is not shown for a new destination. Existing advanced exports remain outside this footer. No clipboard, download, gradient serialization or entitlement dependency is introduced here.

## Ingredient and sample policy

Exports are ingredients such as CSS, text, dimensions, Unicode or a model file unless a tool explicitly implements a composition export. A preview does not promise a screenshot or a whole app export. Caption what the scene demonstrates and what the action exports. Shared captions always start with Sample outside the artwork. Attribution also stays outside the artwork.

Use current tool values, real user text, neutral existing artwork and concrete task copy such as Choose a pickup address, Edit delivery details, Read the article and Save changes. No lorem ipsum, invented metrics, revenue, reviews, availability, prices, ETAs or delivery promises. Existing fictional facts are not approved by reuse. Sample scenes must not appear to be live services. Preserve artwork provenance and required credits. Use UI L4B with a space and plain Australian English.

## Ownership and verification

Shared ownership: SceneFrame.jsx, UsesList.jsx, ExportFooter.jsx, ToolPreview.jsx, this README, shared.css, the contract unit test and the shell user-sim spec. The fixture HTML and JSX live under tests/user-sim/fixtures. Tool batches own their page adapters, uses, scene bodies, styles and tests. They do not edit this shared module or existing shared utilities. Missing shared capabilities require a separate shared step.

Run `node --test --test-isolation=none tests/unit/tool-preview-contract.test.js` for real JSX compilation, viewport maths, readiness, awaited outcomes and active-only composition. The shell spec imports the repo's base test and watch helper. It starts its own test-local Vite server with no app config, route changes or production build inputs. Run it through the normal Playwright configuration using `npx playwright test tests/user-sim/tool-previews-shell.spec.js`. Its fixture server creates its Vite cache under its own fixture directory. Browser coverage includes focus, phone list/back, ratios, logical-size inspection, live edits, interactive children, readiness, pending exports, failure/retry, cancellation, loading/error and reduced motion.

## PreviewStage props for the check, the footer and inline use

All optional; a host that leaves them out gets the previous behaviour.

- `checkLabel?: string` names the check toggle. Defaults to `"Show roles"`.
- `defaultCheck?: boolean` starts the check on. Defaults to `false`.
- `traceOnCheck?: boolean` defaults to `true`: turning the check on traces the first legend colour at once. Pass `false` when the scene prints its own notes under the check (Contrast): the ring and the "used in N places" tag then appear only after a legend chip is tapped, and tapping the same chip again clears them. Turning the check off resets it.
- Ring offset: a scene can set the CSS custom property `--ps-ring-pad` (a number of px, on its root) to hold the trace ring further from its content. Without it the ring sits 3 px off.
- `check?: boolean` and `onCheckChange?: (on: boolean) => void` make the check controlled. `onCheckChange` also fires when the stage itself turns the check on or off (tracing a legend colour, the phone's three-second pin).
- On phones the check is a switch in the dock, beside the scene picker, when the host controls it (`check` or `defaultCheck` set) or has no legend. With a legend and neither set, Colours traces instead.
- `flag?: { tone: 'error' | 'ok', text: string }` is the footer result. `error` shows a warning icon; `ok` a check icon in the ok colour. A bare string still means an error.
- `overlay?: ReactNode` renders over the scene, inside the stage's positioned box. The wrapper ignores pointer events; its children take them. Coordinates are in stage pixels.
- `footerActions?: ReactNode` sits at the left of the footer row. On phones it moves into the dock when the dock has room for a 44 px control (the picker plus one other control); otherwise it is hidden.
- `legendLabel?: string` is the text of the phone dock button that opens the legend. Defaults to `"Colours"`.
- `inline?: boolean` removes the dialog title, close button and scrim, and the stage fills its parent.
- Inline on a phone has no head row. The Light / Dark switch lives in the scene picker sheet, as a "Scene theme" group under the scene list, at 44 px. The picker button reads "Article, Dark" when the scene theme differs from the site theme, and the scene name alone otherwise. Non-inline phone dialogs (Palette, Gradient) keep their head row.
- One scene (`scenes.length < 2`): the tabs, the rail list and the phone scene list are hidden. An inline phone's picker becomes "Theme" and opens the sheet with only the theme group; a non-inline phone shows no picker.
- `siteTheme?: 'light' | 'dark'` is the site's theme, used for that picker label. Read from the page's `data-theme` when not given.
- The legend wraps to a second line at most. Beyond that it scrolls sideways with no scrollbar and a mask that fades each edge with more behind it.
