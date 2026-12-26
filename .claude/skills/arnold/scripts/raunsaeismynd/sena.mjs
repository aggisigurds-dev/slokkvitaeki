/* Borð úr TurboPaint („Hús og breytingar") → sena.json, sama lýsing og raunmyndin í vafranum notar. Blender teiknar hana svo
 * í ljósmyndagæðum með sena.py. Les aðeins, skrifar ekkert í grunninn.
 *   node sena.mjs <auðkenni borðs | bord.json> <út.json> [--rada] [--skilti "NAFN"] [--undir "DEKKJAÞJÓNUSTA"] [--litur "#c4161c"] [--klaedning stal|hvit|dokk]
 * Reglurnar eru lesnar af origin/main í kjarna-repóinu (git archive í bráðamöppu), svo þær eru alltaf þær sömu og á vefnum og
 * vinnumappan sjálf er ósnert. KJARNI=<mappa> les í staðinn óbirtan kóða úr þeirri möppu.
 * --rada raðar upp verkstæði í minni þótt borðið sé óinnréttað. Það gerist sjálfkrafa þegar enginn hlutur er á borðinu. */
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { createRequire } from "node:module"; import { execFileSync } from "node:child_process"; import { pathToFileURL } from "node:url";
const UNDIR = "apps/slokkvitaeki/app/kjarni/turbopaint/lib/board", REPO = process.env.KJARNI || [ "C:/projects/kjarni", path.join(os.homedir(), "projects/kjarni")].find((r) => fs.existsSync(r + "/.git"));
if (!REPO) { console.error("Kjarna-repóið fannst ekki. Settu KJARNI=<mappa>."); process.exit(2); }
const a = process.argv.slice(2), val = (n) => (a.includes(n) ? a[a.indexOf(n) + 1] : undefined), [HVAD, UT] = a;
if (!UT) { console.error("node sena.mjs <borð> <út.json> [--rada] [--skilti …]"); process.exit(2); }
let K = REPO, rusl = null;
if (!process.env.KJARNI) {
  execFileSync("git", ["-C", REPO, "fetch", "-q", "origin", "main"]); K = rusl = fs.mkdtempSync(path.join(os.tmpdir(), "kjarni-"));
  const tar = path.join(K, "b.tar"); execFileSync("git", ["-C", REPO, "archive", "--format=tar", "-o", tar, "origin/main", UNDIR]); execFileSync("tar", ["-xf", "b.tar"], { cwd: K });
}
process.on("exit", () => rusl && fs.rmSync(rusl, { recursive: true, force: true }));
const BR = path.join(K, UNDIR).replaceAll("\\", "/");
if (!fs.existsSync(BR + "/raunmynd-sena.ts")) { console.error("Vantar raunmynd-sena.ts í " + BR); process.exit(2); }
// esbuild fylgir kjarna; pnpm geymir það undir .pnpm
const esbuild = (() => {
  for (const r of [REPO, "C:/projects/kjarni", path.join(os.homedir(), "projects/kjarni")]) for (const m of [r + "/node_modules", r + "/node_modules/.pnpm", r + "/apps/slokkvitaeki/node_modules"]) {
    if (!fs.existsSync(m)) continue; const e = m.endsWith(".pnpm") ? fs.readdirSync(m).filter((q) => q.startsWith("esbuild@")).map((q) => `${m}/${q}/node_modules/esbuild`)[0] : m + "/esbuild";
    if (e && fs.existsSync(e)) return createRequire(import.meta.url)(e);
  }
  console.error("esbuild fannst ekki: keyrðu pnpm install í kjarna."); process.exit(2);
})();
const buntur = path.join(os.tmpdir(), `sena-${process.pid}.mjs`);
await esbuild.build({ stdin: { contents: `export * from "${BR}/husgerd"; export * from "${BR}/innretting"; export * from "${BR}/raunmynd-sena";`, resolveDir: BR, loader: "ts" }, bundle: true, format: "esm", platform: "node", outfile: buntur, logLevel: "error" });
const T = await import(pathToFileURL(buntur).href); fs.unlinkSync(buntur);
let doc;
if (fs.existsSync(HVAD)) doc = JSON.parse(fs.readFileSync(HVAD, "utf8"));
else {
  const s = fs.readFileSync(BR + "/supabase.ts", "utf8"), slod = s.match(/https:\/\/\w+\.supabase\.co/)[0], lykill = s.match(/"(eyJ[\w.-]+|sb_publishable_[\w-]+)"/)[1]; // opni lesturinn sem appið sjálft notar
  const r = await fetch(`${slod}/rest/v1/turbopaint_boards?select=name,doc&id=eq.${encodeURIComponent(HVAD)}`, { headers: { apikey: lykill, authorization: "Bearer " + lykill } }), l = await r.json();
  if (!l.length) { console.error("Borðið fannst ekki:", HVAD); process.exit(1); } doc = l[0].doc; console.log("borð:", l[0].name);
}
const ppm = doc.pixelsPerMeter ?? doc.ppm; let objects = doc.objects, h = T.lesaHusid(objects);
if (!h.hus || !(ppm > 0)) { console.error(`Borðið vantar ${[!(ppm > 0) && "kvarða (K)", !h.hus && "útlínu hússins"].filter(Boolean).join(" og ")}. Opnaðu það með &ham=husgerd og fylgdu leiðsögninni.`); process.exit(1); }
if (a.includes("--rada") || !h.hlutir.length) {
  const u = T.radaUpp(h, ppm); objects = objects.filter((o) => o.husgerd?.gerd !== "hlutur" && o.husgerd?.gerd !== "herbergi");
  objects = [...objects, ...u.hlutir.map((t, i) => ({ id: "n" + i, type: "rect", name: t.heiti, rotation: 0, ...t.kassi, husgerd: t.husgerd })), ...u.op.map((o, i) => ({ id: "o" + i, type: "line", name: o.heiti, x: o.lina[0], y: o.lina[1], points: [0, 0, o.lina[2] - o.lina[0], o.lina[3] - o.lina[1]], rotation: 0, strokeWidth: 4, husgerd: { gerd: "op", haed: o.haed, stada: "nytt" } }))];
  h = T.lesaHusid(objects); for (const t of u.athugasemdir) console.log("ath:", t);
}
const utlit = { ...h.hus.husgerd.utlit }; for (const [r, n] of [["skilti", "--skilti"], ["undirskilti", "--undir"], ["litur", "--litur"], ["klaedning", "--klaedning"]]) if (val(n)) utlit[r] = val(n);
h.hus = { ...h.hus, husgerd: { ...h.hus.husgerd, utlit } };
const sena = T.smidaSenu(h, ppm); fs.writeFileSync(UT, JSON.stringify(sena));
console.log("sena:", UT, "kassar", sena.kassar.length, "hlutir", sena.likon.length, "ljós", sena.ljos.length, "sjónarhorn", sena.sjonarhorn.map((q) => q.id).join(" "), JSON.stringify(T.innrettingMal(h, ppm)));
