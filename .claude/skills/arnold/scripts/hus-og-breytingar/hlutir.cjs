/* Hús í metrum → hlutir á TurboPaint-borði fyrir haminn „Hús og breytingar" (Agnar 25.12.2026).
 * x er metrar til hægri frá núllpunkti (ás 1), d metrar UPP á blaðinu frá núllpunkti (lína A). Hæðir eru metrar frá gólfi. */
const LITIR = { hus: "#1c1917", holf: "#1d4ed8", haed: "#57534e", loft: "#0f766e", brunaveggur: "#cc1420", hurd: "#0284c7", nyHurd: "#0f766e" };

/** Sömu mál og BILAR í lib/board/husgerd.ts: heiti, lengd, breidd. */
const BILAR = { folksbill: ["Fólksbíll", 4.6, 1.85], jeppi: ["Jeppi", 5, 2], breyttur: ["Breyttur jeppi", 5.3, 2.4], sendibill: ["Sendibíll", 6, 2.05] };

module.exports = function smidur({ ppm, x0, y0 }) {
  const X = (x) => x0 + x * ppm, Y = (d) => y0 - d * ppm;
  let n = 0;
  const grunnur = (name, a) => ({ id: "nHB" + String(++n).padStart(3, "0") + Math.random().toString(36).slice(2, 12), name, rotation: 0, opacity: 1, locked: false, hidden: false, ...a });
  const kassi = (nafn, [xa, da, xb, db], stroke, fill, husgerd, a = {}) =>
    grunnur(nafn, { type: "rect", x: X(xa), y: Y(db), width: (xb - xa) * ppm, height: (db - da) * ppm, stroke, fill, strokeWidth: 0.1 * ppm, cornerRadius: 0, husgerd, ...a });
  const lina = (nafn, [xa, da, xb, db], stroke, breidd, husgerd) =>
    grunnur(nafn, { type: "line", x: X(xa), y: Y(da), points: [0, 0, X(xb) - X(xa), Y(db) - Y(da)], stroke, strokeWidth: breidd * ppm, dash: "solid", opacity: 0.9, husgerd });
  return {
    /** Útlína hússins [x0, d0, x1, d1] og mál af sniði: { vegghaed, maenir, thak, bitar?, bitabil? } (salarhæðir). */
    hus: (nafn, r, mal) => kassi(nafn, r, LITIR.hus, "transparent", { gerd: "hus", ...mal }, { locked: true }),
    /** Rýmið sem breytist, hornin í röð [[x, d], …] eftir miðjum veggjum. alag: "lagt" | "medal" | "hatt". */
    holf(nafn, horn, alag = "medal") {
      const xs = horn.map((h) => X(h[0])), ys = horn.map((h) => Y(h[1])), x = Math.min(...xs), y = Math.min(...ys), width = Math.max(...xs) - x, height = Math.max(...ys) - y;
      return grunnur(nafn, { type: "rect", x, y, width, height, horn: horn.flatMap((_, i) => [(xs[i] - x) / width, (ys[i] - y) / height]), stroke: LITIR.holf, fill: LITIR.holf + "26", strokeWidth: 0.1 * ppm, cornerRadius: 0, husgerd: { gerd: "holf", alag } });
    },
    /** Hæð yfir hluta hússins (skrifstofur á 2. hæð). golf = hæð gólfsins þar uppi. */
    haed: (nafn, r, golf, thykkt = 0.26) => kassi(nafn, r, LITIR.haed, LITIR.haed + "26", { gerd: "loft", hlutverk: "haed", golf, thykkt, stada: "til" }),
    /** Pallur eða milliloft. stada: "til" (er fyrir) | "nytt" | "burt". */
    milliloft: (nafn, r, golf, thykkt = 0.25, stada = "nytt") => kassi(nafn, r, LITIR.loft, LITIR.loft + "33", { gerd: "loft", hlutverk: "milliloft", golf, thykkt, stada }),
    /** Brunaveggur: nu/verdur í mínútum. upp = hættir undir lofti í þeirri hæð, fra = byrjar ofan á hæð. */
    veggur: (nafn, p, { nu = 60, verdur = 90, ...a } = {}) => lina(nafn, p, LITIR.brunaveggur, 0.35, { gerd: "veggur", nu, verdur, ...a }),
    /** Hurð eða op. stada: "nytt" sé hún ekki til í dag. */
    hurd: (nafn, p, haed, stada) => lina(nafn, p, stada === "nytt" ? LITIR.nyHurd : LITIR.hurd, 0.5, { gerd: "op", haed, ...(stada ? { stada } : {}) }),
    /** Bíll á ákveðnum stað, miðjan í (x, d). Notað þegar tveir bílar deila breiðri hurð; annars dugar `bilar` í lýsingunni. */
    bill: (tegund, x, d, stefna = 270) => {
      const [heiti, l, b] = BILAR[tegund], langs = stefna % 180 === 0, w = langs ? l : b, h = langs ? b : l;
      return kassi(heiti, [x - w / 2, d - h / 2, x + w / 2, d + h / 2], "#334155", "#94a3b8cc", { gerd: "bill", tegund, stefna }, { strokeWidth: 0.06 * ppm, cornerRadius: 0.35 * ppm });
    },
    /** Herbergi eða svæði til skýringar, utan reikningsins: litaður kassi og nafn. */
    rymi: (nafn, [xa, da, xb, db], litur, letur = 0.8) => [
      grunnur(nafn, { type: "rect", x: X(xa), y: Y(db), width: (xb - xa) * ppm, height: (db - da) * ppm, stroke: litur, fill: litur + "26", strokeWidth: 0.12 * ppm, cornerRadius: 0 }),
      grunnur(nafn + " (nafn)", { type: "text", x: X(xa), y: Y((da + db) / 2) - (letur * ppm * nafn.split("\n").length * 1.2) / 2, width: (xb - xa) * ppm, text: nafn, fontSize: letur * ppm, fill: litur, fontStyle: "bold", align: "center" }),
    ],
  };
};
