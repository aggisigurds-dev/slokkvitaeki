// Pakkar vefhlutunum: WebP-áferð, magntölusetning og meshopt. node pakka.mjs <hrámappa> <úttaksmappa> [nafn …]
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'node:fs';
const [hra, ut, ...val] = process.argv.slice(2), STOR = { lyfta_sula: 512, lyfta_armar: 512, umfelgunarvel: 512, jafnvaegisvel: 512, lyftari: 512, dekkjarekki: 512, vinnubord: 512, slokkvitaeki: 512, hurdarblad: 512, sofi: 512 };
await MeshoptEncoder.ready; await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).setLogger?.(undefined);
const io2 = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
fs.mkdirSync(ut, { recursive: true }); let alls = 0; const skra = {};
await Promise.all(fs.readdirSync(hra).filter((f) => f.endsWith('.glb') && (!val.length || val.includes(f.slice(0, -4)))).map(async (f) => {
  const n = f.slice(0, -4), d = await io2.read(`${hra}/${f}`), px = STOR[n] ?? 256; d.setLogger({ debug() {}, info() {}, warn() {}, error: console.error });
  for (const m of d.getRoot().listMaterials()) { m.setOcclusionTexture(null); for (const e of m.listExtensions()) if (!/emissive/.test(e.extensionName)) e.dispose(); if (/^(gler|glass)/i.test(m.getName())) m.setAlphaMode('BLEND'); }
  await d.transform(dedup(), weld(), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [px, px], quality: 80, slots: /baseColor|emissive/i }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [px / 2, px / 2], quality: 82, slots: /normal|metallic/i }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io2.write(`${ut}/${f}`, d); const s = fs.statSync(`${ut}/${f}`).size; alls += s; skra[n] = [Math.round(s / 1024), d.getRoot().listMeshes().reduce((q, m) => q + m.listPrimitives().length, 0), d.getRoot().listTextures().length];
}));
console.log(Object.entries(skra).sort((a, b) => b[1][0] - a[1][0]).map(([n, v]) => `${n} ${v[0]}kB/${v[1]}net/${v[2]}myndir`).join(' · ')); console.log('SAMTALS', (alls / 1e6).toFixed(2), 'MB', Object.keys(skra).length, 'hlutir');
