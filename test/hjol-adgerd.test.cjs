// Músarhjól á teikningu: hjolAdgerd (383) verður að þysja á ÖLLUM tækjum.
// Agnar 30.11.2026: "the zoom button is broken again, I cant use the mouse wheel to zoom in and out"
// + "Everthing should work the same in all devices. important rule"
//
// Keyrsla: node --test test/hjol-adgerd.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROT, 'js/patches/383-teikning-hreinsa-3d.js'), 'utf8');

// Extract hjolAdgerd + HJOL from the source and expose them in a sandbox
function makeHjol() {
  const w = { performance: { now: () => Date.now() }, Date, Math, Number, document: { getElementById: () => null } };
  w.window = w;
  vm.createContext(w);
  // Run just enough to get hjolAdgerd defined
  const m = src.match(/const HJOL = \{[^}]+\};\s*function hjolAdgerd\(e\)\s*\{[\s\S]*?\n  \}\n  window\.TeiknHjolAdgerd = hjolAdgerd;/);
  assert.ok(m, 'hjolAdgerd not found in source');
  vm.runInContext(m[0], w);
  return { fn: w.TeiknHjolAdgerd, reset: () => { /* new call after 250ms gap resets snerti */ } };
}

const { fn } = makeHjol();

// Helper: synthetic wheel event
function ev(opts) {
  return Object.assign({
    deltaX: 0, deltaY: 0, deltaMode: 0,
    ctrlKey: false,
    // wheelDeltaY: undefined means absent (Firefox); set explicitly for Chrome
  }, opts);
}

function isZoom(r) { return typeof r.f === 'number'; }
function isPan(r) { return typeof r.dx === 'number' && typeof r.dy === 'number'; }

test('standard mouse (Chrome/Windows, wheelDeltaY=120) → zoom', () => {
  const r = fn(ev({ deltaY: -100, wheelDeltaY: 120 }));
  assert.ok(isZoom(r), 'should zoom: ' + JSON.stringify(r));
  assert.equal(r.f, 1.15, 'step zoom up');
  const r2 = fn(ev({ deltaY: 100, wheelDeltaY: -120 }));
  assert.ok(isZoom(r2));
  assert.equal(r2.f, 0.87, 'step zoom down');
});

test('standard mouse (Chrome/Windows, wheelDeltaY=-120) → zoom', () => {
  const r = fn(ev({ deltaY: 100, wheelDeltaY: -120 }));
  assert.ok(isZoom(r), 'should zoom');
});

test('fine-step mouse (wheelDeltaY=30, e.g. Logitech MX Master) → zoom step', () => {
  const r = fn(ev({ deltaY: -30, wheelDeltaY: 30 }));
  assert.ok(isZoom(r), 'fine-step must zoom: ' + JSON.stringify(r));
  assert.equal(r.f, 1.15, 'fine-step now hits tikk → step zoom');
});

test('fine-step mouse (wheelDeltaY=15) → zoom step', () => {
  const r = fn(ev({ deltaY: -15, wheelDeltaY: 15 }));
  assert.ok(isZoom(r), 'fine-step must zoom: ' + JSON.stringify(r));
  assert.equal(r.f, 1.15, 'fine-step now hits tikk → step zoom');
});

test('fine-step mouse (wheelDeltaY=40) → zoom step', () => {
  const r = fn(ev({ deltaY: -40, wheelDeltaY: 40 }));
  assert.ok(isZoom(r), 'fine-step must zoom: ' + JSON.stringify(r));
  assert.equal(r.f, 1.15, 'fine-step now hits tikk → step zoom');
});

test('Firefox (no wheelDeltaY, deltaY=3 line-mode) → zoom', () => {
  // Firefox uses deltaMode=1 (DOM_DELTA_LINE) by default
  const r = fn(ev({ deltaY: -3, deltaMode: 1 }));
  assert.ok(isZoom(r), 'Firefox line-mode must zoom: ' + JSON.stringify(r));
});

test('Firefox (no wheelDeltaY, deltaY=100 pixel-mode) → zoom', () => {
  const r = fn(ev({ deltaY: -100 })); // no wheelDeltaY property
  assert.ok(isZoom(r), 'Firefox pixel-mode must zoom: ' + JSON.stringify(r));
});

test('Windows 1-line scroll (deltaY=33, no wheelDeltaY) → zoom', () => {
  const r = fn(ev({ deltaY: -33 }));
  assert.ok(isZoom(r), 'Windows 1-line must zoom: ' + JSON.stringify(r));
});

test('ctrl+wheel (trackpad pinch) → proportional zoom', () => {
  const r = fn(ev({ deltaY: -5, ctrlKey: true }));
  assert.ok(isZoom(r));
  assert.ok(r.f > 1 && r.f <= 1.25);
});

test('mouse with tiny deltaX wobble during vertical scroll → zoom, not pan', () => {
  // Some mice produce small non-zero deltaX during vertical scrolling
  const { fn: fn2 } = makeHjol();
  const r = fn2(ev({ deltaX: 0.3, deltaY: -100, wheelDeltaY: 120 }));
  // deltaX is too small to disqualify — dxA < 1 so tikk fires
  assert.ok(isZoom(r), 'tiny deltaX wobble must zoom: ' + JSON.stringify(r));
});

test('snerti flag does NOT permanently lock vertical scroll into pan mode', () => {
  const { fn: fn2 } = makeHjol();
  // Simulate: one event with significant deltaX (sets snerti)
  fn2(ev({ deltaX: 50, deltaY: 10 }));
  // Then a pure vertical event immediately after (within 250ms)
  const r = fn2(ev({ deltaX: 0, deltaY: -100, wheelDeltaY: 120 }));
  assert.ok(isZoom(r), 'vertical after snerti must zoom: ' + JSON.stringify(r));
});

test('touchpad horizontal pan (dx dominant) → pan', () => {
  const { fn: fn2 } = makeHjol();
  const r = fn2(ev({ deltaX: 50, deltaY: 5 }));
  assert.ok(isPan(r), 'horizontal gesture should pan');
});

test('touchpad two-finger diagonal scroll → pan', () => {
  const { fn: fn2 } = makeHjol();
  const r = fn2(ev({ deltaX: 30, deltaY: 30 }));
  assert.ok(isPan(r), 'diagonal should pan');
  // Follow-up with more diagonal
  const r2 = fn2(ev({ deltaX: 25, deltaY: 20 }));
  assert.ok(isPan(r2), 'continued diagonal should pan');
});

test('pure horizontal (dy=0) → pan', () => {
  const r = fn(ev({ deltaX: 50, deltaY: 0 }));
  assert.ok(isPan(r), 'pure horizontal should pan');
});
