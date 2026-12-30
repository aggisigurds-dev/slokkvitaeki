/* Snið verklýsingar fyrir setja-bord.cjs: tilbúin skemma, ekkert raunverulegt hús.
 * Verklýsing raunverulegs húss og teikningin sjálf eiga heima í vinnumöppu lotunnar, ALDREI í repói (repóin eru opinber). */
module.exports = {
  nafn: "Prófskemma · dæmi",
  mynd: null, // slóð á PNG/JPG af grunnmynd hæðarinnar (skorin að húsinu); null = autt blað
  pxPrMetra: { x: 35.65, y: 35.81 }, // mælt á málkeðju blaðsins, þvers og langs hvort í sínu lagi
  nullpunktur: { x: 200, y: 1600 }, // px á myndinni þar sem ás 1 sker línu A
  bilar: ["jeppi", "folksbill"],
  hlutir: (s) => [
    s.hus("Prófskemma", [0, 0, 40, 20], { vegghaed: 5.5, maenir: 7, thak: 0.3, bitar: { vidVegg: 4.6, iMaeni: 6.1 }, bitabil: 5 }),
    s.holf("Verkstæðið", [[0, 0], [25, 0], [25, 12], [0, 12]], "medal"),
    s.haed("2. hæð", [30, 0, 40, 20], 3.1),
    s.milliloft("Milliloft (tillaga)", [15, 6, 25, 12], 2.8, 0.3),
    s.veggur("Brunaveggur norður", [0, 12, 25, 12]),
    s.veggur("Brunaveggur austur", [25, 0, 25, 12]),
    s.hurd("Vöruhurð", [5.5, 0, 9.5, 0], 3.5),
    s.hurd("Ný innkeyrsluhurð", [10.5, 0, 14.5, 0], 3.5, "nytt"),
    s.hurd("Brunahurð", [25, 8, 25, 9], 2.1),
  ],
};
