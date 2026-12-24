// Whether the community offers "Upload inspiration". Off until an image has
// somewhere to go: the form can check one, but nothing sends or stores it.
// Turning it on brings back every button, and the browser tests that use them.
//
// When you turn it on, also put back the header button's two stored style rows:
// `.cm-btn-line` under "/community", at 390 and at 1440, in
// tests/user-sim/fixtures/computed-style-baseline.json. They were taken out with
// the button, so `git log -p` on that file has them.
export const UPLOADS_OPEN = false
