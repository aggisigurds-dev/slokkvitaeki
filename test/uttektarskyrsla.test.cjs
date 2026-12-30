"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("Úttektarskýrsla-takkinn opnar Kjarnaritilinn og skráir sig á Tilboð & samningar", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "js", "patches", "529-uttektarskyrsla.js"), "utf8");
  assert.match(src, /slokkvitaeki\.vercel\.app\/kjarni\/officecraft\/skyrslur/);
  assert.doesNotMatch(src, /fyrirtaeki_id/);
  let opened = "";
  const ctx = {
    setTimeout: () => 0,
    window: {
      open(url) { opened = url; },
      TilbodHub: { skra(tegund, o) { ctx.window.TilbodHub._skrad = { tegund, o }; } },
    },
  };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  const skrad = ctx.window.TilbodHub._skrad;
  assert.equal(skrad.tegund, "uttektarskyrsla");
  assert.equal(skrad.o.takki, "Úttektarskýrsla");
  skrad.o.opna();
  assert.equal(opened, ctx.window.UttektarSkyrsla.url);
});
