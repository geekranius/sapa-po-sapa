/* Most za igru Brodske šape (most.html u skrivenom okviru igre, isti uređaj i preglednik).
   Igra i aplikacija su na istom siteu (paw-to-paw.com), pa okvir vidi podatke aplikacije s ovog uređaja.
   Poruke prima samo od igre; povezuje samo s poslužiteljem igre s kojeg je poruka stigla.
   Igra → {t:"psi"} → {t:"psi", psi:[{id, ime, pasmina, spol, xp, povezan}]}
   Igra → {t:"povezi", id, kod} → {t:"povezano", ime, imported, mojPas} ili {t:"greska", poruka} */
import { boot, dogs, xpOf } from "./core.js";
import { gameLink, linkGame } from "./gamelink.js";

const IGRE = /^https:\/\/brodske-sape\.paw-to-paw\.com$/;
const dozvoljeno = o => IGRE.test(o) || (location.hostname === "localhost" && /^http:\/\/localhost(:\d+)?$/.test(o));

const spreman = boot().then(() => true, () => false);
window.addEventListener("message", async e => {
  if (!dozvoljeno(e.origin) || e.source !== window.parent || !e.data || typeof e.data !== "object") return;
  const odg = o => window.parent.postMessage(Object.assign({most: "paw-to-paw", n: e.data.n}, o), e.origin);
  if (!(await spreman)) return odg({t: "greska", poruka: "Aplikacija nije dostupna."});
  if (e.data.t === "psi") {
    odg({t: "psi", psi: dogs().map(d => { const l = gameLink(d); return {id: d.id, ime: String(d.name || ""), pasmina: String(d.breed || ""), spol: d.sex === "f" ? "f" : "m", xp: xpOf(d.id), povezan: l && l.base === e.origin ? l.gameDog : null}; })});
  } else if (e.data.t === "povezi") {
    const d = dogs().find(x => x.id === e.data.id), kod = String(e.data.kod || "").replace(/\D/g, "");
    if (!d || kod.length !== 6) return odg({t: "greska", poruka: "Nepoznat pas ili kod."});
    try {
      const link = await linkGame(d, kod, e.origin);
      odg({t: "povezano", ime: d.name, imported: link.imported, mojPas: link.mojPas});
    } catch (err) { odg({t: "greska", poruka: String(err.message || err)}); }
  }
});
// javi igri da je most spreman (samo dozvoljenoj stranici koja ga je ugradila)
const roditelj = (() => { try { return document.referrer ? new URL(document.referrer).origin : ""; } catch (e) { return ""; } })();
spreman.then(ok => { if (window.parent !== window && dozvoljeno(roditelj)) window.parent.postMessage({most: "paw-to-paw", t: "spreman", ok, psi: ok ? dogs().length : 0}, roditelj); });

