# Upute za AI agente (Claude, Codex i sl.)

## STROGO pravilo
- **Nikad ne pokreći generirane EXE datoteke, PowerShell `.ps1`, `.bat`, `.cmd` skripte, lokalne testove ni izgrađenu aplikaciju na Vedranovom Windows računalu bez njegovog izričitog odobrenja.**
- Sve buildove, testove i pakiranje radi kroz **GitHub Actions CI**. Ako nešto mora raditi lokalno, prvo pitaj.

## Javni repozitorij
- Ovaj repozitorij je **javan**: kod, povijest, PR-ovi, komentari i Actions zapisi vidljivi su svima. Bez tajni, ključeva, osobnih podataka i tekstova prijava korisnika, ni privremeno. Jednom objavljeno ne može se pouzdano obrisati.
- Prijašnja povijest i prijave korisnika su u privatnom `geekranius/sapa-po-sapa-arhiva`; ne prenosi commitove ni grane odande.

## Projekt
- Statična PWA u `public/` (vanilla JS ES moduli, bez build koraka). Cloudflare Worker (`worker.js`, `wrangler.toml`) poslužuje `public/` i API rute iz `functions/`.
- Podaci: IndexedDB na uređaju; sinkronizacija preko Google Drive mape „Paw to Paw” (ranije „Šapa po šapa”) (svaki uređaj piše svoju datoteku `sync/<uređaj>.json`, spajanje po zapisu: noviji `u` pobjeđuje).
- Sadržaj (vještine, problemi, članci, pasmine, novosti) je u `public/js/data.js`; novosti i u `public/news.json`.
- **Naziv i dvojezičnost (obavezno):** aplikacija se zove „Paw to Paw” (engleski je zadan; glavna adresa paw-to-paw.com s jezikom preglednika, uz nju paw-to-paw.geekranius.stream), a „Šapa po šapa” je naziv samo na hrvatskom (sapa-po-sapa.geekranius.stream ili odabran hrvatski). Svaki novi ili promijenjeni tekst mora odmah imati oba jezika:
  - izvorni tekst u kodu je hrvatski; novi kod koristi `t("…")` ili `L("hr", "en")` iz `public/js/i18n.js`;
  - prijevodi sučelja: `node tools/i18n-ui-add.mjs < prijevodi.tsv` (hrvatski<TAB>engleski) → `public/js/i18n/en-ui.js`; uzorci s brojevima/imenima, pasmine i množina u `en-extra.js`;
  - baza znanja (`data*.js`): `node tools/i18n-extract.mjs --missing` pa `node tools/i18n-add.mjs < prijevodi.tsv` (putanja<TAB>engleski);
  - `public/news.json`: svaka stavka ima i polje `en` {type, title, summary};
  - `node tests/i18n.mjs` (u CI-ju) pada ako ijedan tekst nema prijevod ili se u pregledniku na engleskom pojavi hrvatski tekst.
- Popis korisnika i anonimna statistika samo uz pristanak (pita se pri ulasku; `public/js/reg.js`, `functions/api/users.js`). Ne šalji na poslužitelj ništa osobno bez tog pristanka i svaku novu vrstu podataka upiši u `privatnost.html` i `privacy.html`.
- Tekst za korisnike piše se na hrvatskom i engleskom. Samo humane metode dresure (AVSAB 2021.): bez prong, šok, sprej i davilica, bez kažnjavanja.
- Kupnja i cijene (`#kupnja`, `public/js/views/shop.js`, `functions/api/prices.js`, parseri `functions/api/price-parse.js`, pravila `public/js/price-core.js`): korisnik sam dodaje trgovine i proizvode (poveznica), Worker cron čita cijenu (schema.org, Shopify, WooCommerce), poštuje robots.txt, potpisuje zahtjeve (Web Bot Auth, `/.well-known/http-message-signatures-directory`) i šalje Web Push. Službeni cjenici (CSV/XML, NN 101/2026) čitaju se jednom dnevno po šifri ili barkodu; datoteku na stranici cjenika nalazi `pricelistFiles` (poveznice, `data-` atributi, izbornik, JSON u stranici kao kod Pet Centra, .zip/.gz; web cjenik prije poslovnica), a zbunjujuće stupce i kodiranje rješavaju `fixCols` i `decodeText`; traženje po barkodu u trgovinama korisnika (`/api/prices/find`) uz potvrdu korisnika; skener `public/js/barcode.js` (BarcodeDetector ili ZXing u `public/vendor/zxing/`); zaliha hrane iz obroka (`stock` u shop.js). Stranica za trgovine: `public/bot.html`. Test `tests/prices.mjs` (lažna trgovina, bez stvarnih trgovina).
- Moje kartice (`#kartice`, `public/js/views/cards.js`, crtanje kodova `code-draw.js`) i hrana (`public/js/views/foods.js`: privatna ocjena, bilješka o podnošenju, prijelaz na novu hranu; pravila `food-core.js`): sve ostaje na uređaju i u Driveu kućanstva, **ništa od toga ne ide na poslužitelj** ni u sažetak za AI (AI vidi samo naslove podsjetnika). Podsjetnici prijelaza imaju `sw` i stalan id; naslovi su hrvatski ključevi (prijevod u `en-extra.js`). Test `tests/foods.mjs`.
- Pucnjava (`#pucnjava`, `public/js/bangs.js`, pravila `bang-core.js`, `functions/api/bangs.js`): prijave iz Šapokalipse (sapokalipsa.com). **Veza je isključena dok autori ne pristanu**: uključuje se varijablama `SAPOKALIPSA_URL` i `SAPOKALIPSA_KEY` u Cloudflareu; bez njih ne šalji njihovoj stranici nijedan zahtjev. Prijava ide samo na dodir korisnika, lokacija se uvijek zaokružuje. Android sluša pucnjeve (`BangDetector.kt` + YAMNet na uređaju, `ListenService.kt`), zvuk se nikad ne sprema ni ne šalje. Test `tests/bangs.mjs` i `android/app/src/test`.
- Kliker (`#kliker`, `public/js/clicker.js`, stranica `views/clicker.js`, zvukovi `click-sounds.js`): plutajući gumb iznad cijele aplikacije (klik na `pointerdown`, povlačenje ručicom, veličina, zvuk, glasnoća; postavke samo na uređaju, ključ `clk`), kliker preko cijelog zaslona i rad na zaključanom mobitelu kroz Media Session (slušalice, zaključani zaslon). Svaki klik mora biti potpuno isti (isti uzorci i glasnoća, bez slučajnosti; zahtjev Vedrana). Drugi kliker (NE, zadano isključen) znači samo „bez nagrade, probaj ponovno”, nikad kaznu, i uvijek ima drukčiji zvuk od DA; na Androidu je zadano glasnije DA, a tiše NE (korisnik bira tipke, `ClickKeys`). DA (`#clk`) i NE (`#clk2`) su odvojeni plutajući gumbi, svaki s vlastitim mjestom, veličinom i izbornikom (`KEYSET`). Tipke za glasnoću web ne vidi: to radi Android `ClickerService.kt` (medijska sesija s `VolumeProvider`, pravila `ClickGate.kt`). Zvukovi se izrađuju računski; nakon promjene pokreni `node tools/clicker-sounds.mjs` (WAV za Android) i drži isti redoslijed u `clk_sounds`. Vježbe, programi i članak su u `data-click.js` (kategorija „Kliker”, 3D kliker je u slobodnoj ruci, osim `off: null`). Test `tests/clicker.mjs`.
- Higijena (`#higijena`, `public/js/views/hygiene.js`): 25 vodiča u `data-care.js` (koraci kao u vježbama, dijelovi, znakovi za veterinara, izvori), 3D upute po koraku u `stage-care.js`, pribor, točke na dlaci i efekti u `care-fx.js`, animirani crteži izbliza u `care-art.js` (`viz2`). Ruka i alat prate stvarnu dlaku (`at` = točka iz `SPOT`), pa novu točku dodaj ondje, a novi pribor i u `TOOLS` i u `NAMES` (`stage-plan.js`). Razmaci po vrsti dlake: `COAT`. Zapisi `hyg` i `hygset` te podsjetnik s poljem `hyg` ostaju na uređaju i u Driveu. Tvrdnje o zdravlju samo prema veterinarskim izvorima, bez doza. Test `tests/hygiene.mjs` (i ruka na psu svake građe).
- Instalacija (PWA): `public/js/install.js` (kartica na dobrodošlici i na Danas, gumb pod Više, upute po uređaju); APK se ondje ne nudi. Test `tests/install.mjs`.
- Vodič kroz aplikaciju: `public/js/tour.js` (poglavlja i koraci s CSS selektorima). Kad mijenjaš izgled stranice, provjeri da selektori i dalje postoje: `node tests/tour.mjs` pada ako istaknuti dio ne postoji.
- Vizuali vježbi: 3D pozornica `public/js/stage3d.js` (three.js) po planu iz `public/js/stage-plan.js` (tko što drži, gdje stoji, natpisi); svaka nova vještina treba unos u tablici `ST`. Trener i rekviziti (`public/models/trainer.glb`, `props.glb`) izrađeni su skriptama u `tools/blender/` (Python paket `bpy`, samo u oblaku). Bez WebGL-a prikazuje se 2D crtež (`scene.js`).
- Pretraga, filtri i prijedlog vježbe: `public/js/views/skillfind.js`; za novu vještinu upiši riječi za pretragu (HR i EN) u `D.skillTags` i mjesto u `D.skillPlace` (`data-more.js`). Test `tests/train.mjs`.
- Pretraga cijele aplikacije (`#trazi`, povećalo u zaglavlju, polje na Danas, Ctrl+K): `public/js/views/search.js` (što se pretražuje i kako se otvara) i `public/js/search-core.js` (padeži, istoznačnice HR/EN, tipfeleri, datumi). Nova vrsta zapisa → dodaj je u `personal()`; nova stranica ili važan gumb → u `APP_LIST()`; novi pojmovi → `SYN`. Upit se nikad ne šalje na poslužitelj. Test `tests/search.mjs`.
- Testovi: `node --experimental-vm-modules tests/check.mjs` (sintaksa) i `node tests/smoke.mjs` (Playwright), oba u CI-ju.
- U testove, primjere i commit poruke nikad ne upisuj podatke iz stvarnih dokumenata, prijava ni razgovora (putovnica, čip, imena, serije): uvijek izmišljene vrijednosti.

## Android aplikacija (`android/`)
- Kotlin, bez Composea; gradi se samo u CI-ju (`.github/workflows/android.yml`) i objavljuje kao izdanje `android-latest` (PawToPaw.apk). Ne pokreći Gradle na Vedranovom računalu.
- Prepoznaje hodanje (senzor koraka, usluga u pozadini), pita „U šetnji sa psom?”, snima GPS i predaje šetnju web aplikaciji preko `https://paw-to-paw.com/#setnja&nw=<JSON, deflate-raw, base64url>` (Trusted Web Activity); uvoz je u `public/js/android.js`, test `tests/android.mjs`.
- `worker.js` poslužuje `/.well-known/assetlinks.json` s otiskom ključa za potpis. Ključ i lozinka su samo u tajnama GitHub Actionsa (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`), nikad u repozitoriju; za Google Play napraviti novi.
- Tekstovi: `values/strings.xml` (engleski) i `values-hr/strings.xml` (hrvatski), uvijek oba.

## Prijave iz aplikacije („?” u zaglavlju)
- Obrazac šalje na `/api/feedback` (`functions/api/feedback.js`): zapis u D1, GitHub issue u privatnom repozitoriju `geekranius/sapa-po-sapa-arhiva` (oznake `prijava`, `prijedlog` ili `suradnja` + `iz-aplikacije`, bez e-adrese) i e-mail na vedran.art@gmail.com (s e-adresom za odgovor). Tajne: `GITHUB_TOKEN` (fine-grained, samo Issues) u Cloudflareu; e-mail preko Email Routinga (binding `MAIL`).
- Kad Vedran kaže „provjeri prijave” (u Claude sesijama radi samo REST, ne GraphQL):
  - popis: `gh api "repos/geekranius/sapa-po-sapa-arhiva/issues?labels=iz-aplikacije&state=open&per_page=50" --jq '.[] | "#\(.number) [\(.labels|map(.name)|join(","))] \(.title)"'`
  - jedna prijava: `gh api repos/geekranius/sapa-po-sapa-arhiva/issues/<broj> --jq .body`
  - odgovor korisniku: `gh api repos/geekranius/sapa-po-sapa-arhiva/issues/<broj>/comments -f body="Odgovor: …"`
  - oznaka: `gh api repos/geekranius/sapa-po-sapa-arhiva/issues/<broj>/labels -f "labels[]=u-izradi"`; zatvaranje: `gh api -X PATCH repos/geekranius/sapa-po-sapa-arhiva/issues/<broj> -f state=closed -f state_reason=completed` (ili `not_planned`)
  - `prijava` (problem): reproduciraj, popravi, dodaj test, PR na `main` bez prepisivanja prijave (ovaj repozitorij je javan), pa issue u arhivi zatvori ručno.
  - `prijedlog`: ne implementiraj sam; kratko predloži Vedranu (isplati li se, trud) i čekaj odluku. Odbijeno: zatvori s `state_reason=not_planned`. Oznake `planirano` i `u-izradi` korisnik vidi kao status.
  - `suradnja`: ništa ne diraj, to rješava Vedran preko e-maila.
- Korisnik u aplikaciji („Moje prijave”) vidi status i komentar koji počinje s `Odgovor:` (ili `Reply:`). Piši ga na jeziku prijave (piše u issueu), kratko i ljubazno.
- Administracija (rezerva ako GitHub ili e-mail ne rade): `GET /api/feedback/admin` s `Authorization: Bearer <ADMIN_TOKEN>`.

## Licenca
- Aplikacija je vlasnička („sva prava pridržana”, `LICENSE`); ne vraćaj GPL ni drugu otvorenu licencu.
- Meshtastic je zaseban GPL program u `public/mesh/` (konektor u iframeu). Aplikacija s njim razgovara samo JSON porukama (`postMessage`, opis na vrhu `public/mesh/connector.js`) i **nikad ne uvozi** kod iz `public/mesh/` ni GPL biblioteke. Novi tekst u konektoru: `L("hr", "en")` iz `public/mesh/l10n.js`.
- Nove biblioteke trećih strana: samo dozvoljavajuće licence (MIT, BSD, Apache, ISC, CC0); upiši ih u `THIRD-PARTY-NOTICES.md`.
