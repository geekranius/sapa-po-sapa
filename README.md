# Paw to Paw · Šapa po šapa

Aplikacija se zove **Paw to Paw**; „Šapa po šapa” je njezin naziv samo kad je odabran hrvatski jezik.

**English (zadano):** https://paw-to-paw.geekranius.stream · **Hrvatski:** https://sapa-po-sapa.geekranius.stream (ista aplikacija; jezik se bira na prvom ekranu ili u Postavkama). Glavna adresa: **https://paw-to-paw.com** (jezik preglednika; vidi „Domena paw-to-paw.com”).

PWA aplikacija za psa i cijelo kućanstvo: trening isključivo nagrađivanjem, šetnje s GPS-om i treningom, hrana i težina, zdravlje i EU putovnica, dnevnik stanja s AI analizom, podsjetnici, Google Drive sinkronizacija i dijeljenje u Telegram/WhatsApp.

## Postavljanje (jednom, ~20 minuta)

### 1. Cloudflare (Workers)
1. Cloudflare → **Workers & Pages → Create → Import a repository** → odaberi ovaj repo.
2. Build command: *prazno*. Deploy command: `npx wrangler deploy` (zadano). `wrangler.toml` poslužuje `public/` i API iz `worker.js`.
3. Nakon prve objave dobiješ adresu tipa `https://sapa-po-sapa.<tvoj-subdomen>.workers.dev` (može i vlastita domena).

Radi i kao Cloudflare **Pages** projekt (output directory `public`, funkcije iz `functions/`).

### 2. Google (registracija aplikacije)
Podaci korisnika **nikad ne idu na račun vlasnika aplikacije**: svaki korisnik se prijavljuje svojim Google računom, a mapa „Paw to Paw” (ili „Šapa po šapa”) i kalendar su u **njegovom** računu. Google Cloud projekt je samo registracija aplikacije (kao „Prijava s Googleom” bilo gdje).

1. <https://console.cloud.google.com> → novi projekt (npr. „Paw to Paw”).
2. **APIs & Services → Library** → uključi:
   - Google Drive API
   - Google Picker API
   - Google Calendar API
3. **Google Auth Platform → Branding**: naziv „Paw to Paw”, logo (`public/icons/google-120.png`; ikone i znak se rade s `node tools/brand/build.mjs --png`), početna stranica `https://paw-to-paw.geekranius.stream`, pravila privatnosti `…/privacy.html`, uvjeti `…/terms.html`, autorizirana domena `geekranius.stream`.
4. **Audience**: *External*, **In production** (sve dozvole su neosjetljive pa Googleova provjera nije obavezna; tko smije ući, određuje zatvorena beta u aplikaciji, vidi niže).
5. **Data access → Add or remove scopes**:
   - `…/auth/drive.file` (ne-osjetljiv: samo datoteke koje aplikacija napravi ili ih korisnik odabere)
   - `…/auth/calendar.app.created` (ne-osjetljiv: samo kalendar koji aplikacija napravi)
   - `openid`, `email`, `profile`
6. **Clients → Create client → Web application**:
   - Authorized JavaScript origins: `https://sapa-po-sapa.geekranius.stream`, `https://paw-to-paw.geekranius.stream`
7. **Credentials → Create credentials → API key** → *Edit*: Application restrictions *Websites* → `https://sapa-po-sapa.geekranius.stream/*` i `https://paw-to-paw.geekranius.stream/*`; API restrictions → *Google Picker API*.
8. Cloudflare → Worker `sapa-po-sapa` → **Settings → Variables and Secrets**:
   | Ime | Tip | Vrijednost |
   |---|---|---|
   | `GOOGLE_CLIENT_ID` | Text | Client ID |
   | `GOOGLE_CLIENT_SECRET` | Secret | Client secret |
   | `GOOGLE_API_KEY` | Text | API ključ iz 7. koraka |
   | `GOOGLE_APP_ID` | Text | Broj projekta (Project number, Dashboard) |
   | `ADMIN_TOKEN` | Secret | Nasumični token za administraciju (beta, izazovi partnera) |

   S tajnom korisnici dobivaju trajnu prijavu (refresh token) koja ostaje na njihovom uređaju. Bez tajne prijava traje oko sat vremena.

#### Objava i zatvorena beta
- Sve dozvole su neosjetljive (`drive.file`, `calendar.app.created`, prijava), pa aplikacija može biti *In production* bez Googleove provjere i bez plaćene sigurnosne procjene. Provjera brenda (prikaz naziva i logotipa na ekranu za prijavu) je po izboru.
- **Zatvorena beta** (umjesto Googleovog popisa testera): **Postavke → Administracija bete** (`#admin`, traži `ADMIN_TOKEN`). Način *Samo s pozivnicom* i najveći broj novih korisnika; pozivnica je link `…/?invite=KOD` koji možeš poslati bilo kome, a mjesto dobiva tko se prvi prijavi Google računom. Ostali vide da su mjesta popunjena. Ukućani koje korisnik pozove ne troše mjesto; korisnici od prije zadržavaju pristup. Na poslužitelju je samo hash Google ID-ja.

#### Vlastiti Google projekt (po izboru)
Tko ne želi koristiti zajedničku registraciju, napravi isto (koraci 1–7) u svom Google Cloudu i u aplikaciji upiše Client ID, API ključ i broj projekta: **Više → Postavke → Napredno: vlastiti Google projekt** (origin u 6. koraku mora biti adresa aplikacije).

### 3. Instalacija na mobitel
Otvori adresu u Chromeu (Android) ili Safariju (iPhone) → *Dodaj na početni zaslon*. Aplikacija radi i bez interneta, a sinkronizira se kad je veza dostupna.

### 4. Kućanstvo
1. Prva osoba: **Više → Ukućani i Google Drive → Spoji Google → Napravi kućanstvo**.
2. Upiše Gmail ukućana → **Pozovi** (Drive im podijeli mapu „Šapa po šapa”).
3. Ukućanin: otvori aplikaciju → *Pridruži se kućanstvu (Google)*. Ako aplikacija ne pronađe mapu sama, otvori se Googleov prozor za odabir: odabere mapu „Šapa po šapa” iz *Shared with me*. Zatim odabere sebe ili se doda.

### 5. Fotografije i videi
- Uz svaki zapis (trening, šetnja, obrok, dnevnik, veterinar): **Foto / video** otvara odabir na mobitelu (na Androidu i iz Google Photosa); prilozi se kopiraju u mapu kućanstva i vide ih svi ukućani.
- **YouTube link**: ubaci link videa koji je već na YouTubeu. Video iz aplikacije šalje se na YouTube preko **Podijeli** (YouTube aplikacija).
- Preporučeni videi trenera gledaju se izravno u aplikaciji.

### 6. Podsjetnici na mobitel
**Više → Podsjetnici → Pošalji u Google kalendar**: nastaje kalendar „Šapa po šapa” s obrocima, šetnjama i rokovima kod veterinara. Google Calendar aplikacija javlja ih i kad je Šapa po šapa zatvorena. Kalendar je jedan po Google računu: njegov ID sinkronizira se kroz kućanstvo (zapis `gcal_…`, `public/js/gcal.js`), pa ga dijele svi uređaji i adrese. Promjene podsjetnika upisuju se same. Kalendar obrisan u Googleu ne vraća se dok ga korisnik ponovno ne uključi; „Obriši kalendar” briše ga iz aplikacije.

### 7. AI (svatko svoj)
**Više → Postavke → Moj AI**: Claude (Anthropic), ChatGPT (OpenAI), Gemini, Grok (xAI), OpenRouter ili vlastiti OpenAI-kompatibilni servis. Ključ ostaje samo na tom uređaju. Pretplate (ChatGPT Plus, Claude Pro) ne uključuju API ključ, pa postoje i dva načina bez ključa:

| Način | Kako radi |
|---|---|
| **Markdown** (AI trener → *Izvezi i pitaj*) | Aplikacija složi `.md` sa svime o psu, pitanjem i formatom odgovora. Kopiraš, preuzmeš ili podijeliš u ChatGPT/Claude/Gemini (na mobitelu izravno iz izbornika *Dijeli*, i s dokumentima). Odgovor zalijepiš, učitaš kao `.md` ili ga iz aplikacije AI-a podijeliš na *Šapa po šapa* (Web Share Target). |
| **MCP** (Više → *AI i MCP*) | Tajni link `https://…/api/mcp/<id>.<ključ>` dodaš kao *custom connector* u Claudeu (radi i u mobilnoj aplikaciji) ili kao aplikaciju u ChatGPT developer modeu. AI sam čita podatke (`get_dog_data`, `list_dogs`) i predlaže upise (`propose_actions`). |

U oba slučaja AI na kraju odgovora vraća blok ` ```sapa ` s JSON radnjama (`note`, `reminder`, `health`, `medication`, `weight`, `profile`, `focus`; shema u `public/js/action-schema.js`). Aplikacija ih prikaže na pregled, a upisuje samo označene: dnevnik, zdravlje s rokovima, podsjetnike (i razdoblje od–do za terapije), Google kalendar (`RRULE … UNTIL`), težinu, fokus treninga.

**Dokumenti u Zdravlju** (*Učitaj dokument* ili *AI: pročitaj priloge* u zapisu): fotografija ili PDF nalaza, recepta, upute ili potvrde. Sa spojenim AI-em dokument ide izravno pružatelju (Claude i Gemini čitaju PDF, OpenAI kao `file`), bez ključa preko Markdowna. PDF se otvara u aplikaciji ili preuzima.

MCP poslužitelj (`functions/api/mcp.js`, Streamable HTTP bez SSE-a): sažetak se šifrira na uređaju (AES-GCM, ključ je dio linka), u D1 su samo šifrirani zapis i hash ključa. Neosvježeni podaci brišu se nakon 120 dana, neprihvaćeni prijedlozi nakon 30 (cron).

### 8. Telegram
**Više → Dijeljenje**: napravi bota preko @BotFather, dodaj ga u grupu, zalijepi token i odaberi grupu. Odaberi što se automatski šalje (achievementi, šetnje, cijepljenja…).

## Domena paw-to-paw.com

`paw-to-paw.com` je glavna adresa (jezik preglednika, zadano engleski); `www.paw-to-paw.com` na početnoj stranici preusmjerava na nju (301, `worker.js`); da se preusmjeri i svaka druga adresa, u Cloudflareu dodaj Redirect Rule (predložak „Redirect from WWW to root”). Stare adrese `paw-to-paw.geekranius.stream` (engleski) i `sapa-po-sapa.geekranius.stream` (hrvatski) rade paralelno. Sve domene su u `wrangler.toml`: domena dodana samo u dashboardu nestaje pri sljedećoj objavi.

1. **Google Auth Platform → Clients → OAuth klijent:** u *Authorised JavaScript origins* dodaj `https://paw-to-paw.com` (bez toga prijava Googleom na novoj adresi ne radi).
2. **Credentials → API key** (Google Picker): u *Website restrictions* dodaj `https://paw-to-paw.com/*`.
3. **Google Auth Platform → Branding:** autorizirana domena `paw-to-paw.com`; početna stranica `https://paw-to-paw.com`, privatnost `https://paw-to-paw.com/privacy.html`, uvjeti `https://paw-to-paw.com/terms.html` (promjena brandinga može tražiti ponovnu provjeru).
4. **Google Search Console** (po želji): potvrdi `paw-to-paw.com` TXT zapisom u Cloudflare DNS-u.
5. Podaci su po adresi (IndexedDB je vezan uz domenu): korisnik na novoj adresi napravi „Prijava Googleom” i odabere sebe s popisa (Drive kućanstva), ili prenese izvoz (Postavke → Izvoz/Uvoz). Tek kad svi pređu, staru domenu preusmjeri (Cloudflare Redirect Rule, 301).
6. Pozivnice za betu: administracija (`#admin`) nudi linkove za sve tri adrese.

## Popis korisnika i anonimna statistika

Pri ulasku u aplikaciju (dobrodošlica, a korisnici od prije na Danas) aplikacija pita dvije dobrovoljne stvari, bez unaprijed označenih kućica:

- **Popis korisnika** (`functions/api/users.js`, D1 `app_user`): ime iz aplikacije, imena i pasmine pasa, jezik, adresa, država, uređaj; uz prijavu Googleom e-adresa i Google ime. Autoru stiže e-mail o novom upisu i o prijavi Googleom (najviše jednom u 12 h po korisniku), s Reply-To na korisnika. Bez pristanka stiže samo obavijest da se netko prijavio (bez imena i e-adrese). Isključivanje u Postavkama briše zapis; zapis bez aktivnosti briše se nakon godinu dana.
- **Anonimni podaci** (isti pristanak kao anonimni podaci o treningu): dnevni zbrojevi (aktivni uređaji, jezik, platforma, instalacija, otvoreni dijelovi i radnje), bez ID-a uređaja (D1 `usage`).
- Pregled: `#admin` → Korisnici i Korištenje (ADMIN_TOKEN).

## Zajednica, statistika i izazovi partnera (Cloudflare D1)

Bez ovoga aplikacija radi normalno; dijelovi „Iskustvo zajednice” i „Izazovi partnera” se samo ne prikazuju.

1. D1 baza `sapa-po-sapa` stvara se **automatski pri objavi** (Wrangler ≥ 4.45; u `wrangler.toml` je binding `DB` bez ID-a). ID se poslije vidi u Cloudflare dashboardu. Tablice se stvaraju same pri prvom zahtjevu.
2. (Preskoči.)
3. Workers → sapa-po-sapa → **Settings → Variables and Secrets → Add → Secret** `ADMIN_TOKEN` (dugi nasumični niz, npr. `openssl rand -hex 24`).
4. Otvori `/partner.html`, upiši ADMIN_TOKEN: dodaj partnera (dobiješ ključ `pk_…` koji šalješ trgovini) i objavi izazov za program.
5. Trgovina otvara `/partner.html` sa svojim ključem, provjerava objavu (javna, #suradnja, označen profil, bez sile) i upisuje kod. Korisnik kod vidi u aplikaciji.

Besplatni plan D1: 5 milijuna pročitanih i 100.000 zapisanih redaka dnevno, 500 MB po bazi. Kad se prijeđe, upiti staju do ponoći UTC (nema naplate). Sesija treninga troši 2 zapisana retka.

## Praćenje psa (GPS, Meshtastic, Google Find Hub)

Više → **Praćenje i GPS**: karta uživo, povijest kretanja po danima (prijeđeni put, zadržavanja, reprodukcija), zone (krug ili poligon, sigurna ili zabranjena), obavijesti (Web Push na mobitel, Telegram), upozorenje za bateriju i uređaj koji se ne javlja, te način **„Pas se izgubio”** (poveznica uživo za pomagače `/p.html`, plakat, prijava na vratisekuci.com).

Lokacije stižu na `/api/track` (Cloudflare D1, čuvaju se 30 dana) iz bilo kojeg izvora:

| Izvor | Kako |
|---|---|
| **Meshtastic** | Aplikacija preko Bluetootha/USB-a (Chrome/Edge) sama postavi vlasnikov uređaj i ogrlicu: privatni kanal s nasumičnim ključem, ogrlica u ulozi TRACKER sa štednjom (profili Štednja / Uravnoteženo / Šetnja), prosljeđuje samo svoje kanale, vlasnikov uređaj ostaje i na javnoj LongFast mreži, PKI ključ vlasnika na ogrlici za daljinski profil potrage, zvono (BEL) ako ogrlica ima zujalicu. Drugi pas i uređaji ukućana dobiju isti kanal, pa jedan uređaj prati sve ogrlice. Uživo preko vlasnikovog uređaja dok je aplikacija otvorena: nakon prekida se sam ponovno spaja, a lokacije bez interneta šalju se naknadno. |
| **Google Find Hub** | Nema javnog API-ja. Aplikacija otvara Find Hub, upućuje kako oznaku podijeliti s ukućanima (do 10) i čuva poveznicu „Podijeli lokaciju predmeta” (7 dana) koju u potrazi dijeli ukućanima i pomagačima. Poveznica stiže izravno iz Find Huba (Podijeli → Paw to Paw, `share_target`) ili gumbom „Zalijepi iz Find Huba”; vrstu, psa i oznaku aplikacija prepozna iz poruke (`public/js/findhub.js`). Napredno, za kartu i zone: [FindHub Guard](https://github.com/vedranius/findhub-guard) (Android) ili GoogleFindMyTools šalju lokacije na URL uređaja (OsmAnd protokol). |
| **PawTrack** | [PawTrack](https://github.com/vedranius/paw-tracker) → ljubimac → „Proslijedi lokacije (OsmAnd URL)”. |
| **Traccar Client / OsmAnd / GPS tragači** | Adresa `…/api/track/osmand`, oznaka uređaja = tajni ključ za slanje. |
| **Mobitel** | Lokacija mobitela dok je aplikacija otvorena. |

Testovi: `tests/track-unit.mjs`, `tests/track-api.mjs` (Worker + D1 lokalno), `tests/track-ui.mjs` (cijeli tok u pregledniku, HR i EN), `tests/mesh-ui.mjs` (Meshtastic od postavljanja do potrage u pregledniku, s lažnim Bluetooth uređajima), `tests/mesh-sim.mjs` (dva simulirana `meshtasticd` čvora u Dockeru: postavljanje vlasnika i ogrlice, provjera svih postavki nakon ponovnog pokretanja).

## Dva jezika (HR / EN)

Izvorni tekst je hrvatski; engleski prijevodi su u `public/js/i18n/` (sučelje, uzorci, pasmine) i `en-data.js` (baza znanja, s provjerom zastarjelosti). `tests/i18n.mjs` u CI-ju pada ako tekst nema prijevod ili se na engleskom pojavi hrvatski. Upute za dodavanje prijevoda su u `CLAUDE.md`/`AGENTS.md`.

## 3D pas

- Three.js (MIT) je u `public/vendor/three/`, učitava se u pozadini (import map u `index.html`).
- Modeli `public/models/shiba.glb` i `husky.glb`: Quaternius, CC0. Optimizirani gltf-transformom (uklonjene neiskorištene animacije, kvantizacija).
- `public/js/dog3d.js`: animacije iz modela (mirovanje, hod, trk, njuškanje), poze sjedi/leži/šapa/igra izračunate inverznom kinematikom i pretvorene u isječke, boje i uzorci sjenčačem, uši/rep/proporcije kostima, dodaci.
- Bez WebGL-a ili uz „Lagani 2D prikaz” u Postavkama koristi se 2D crtež (`dog2.js`).
- Test: `node tests/three.mjs` (Chromium uz SwiftShader), pokreće se u CI-ju.

## Razvoj
- Bez build koraka: `public/` se objavljuje kakav jest.
- `functions/api/config.js`: Client ID za preglednik · `functions/api/google/*`: zamjena i obnova tokena · `functions/api/proxy.js`: prosljeđivanje prema dopuštenim servisima kad preglednik blokira poziv (CORS).
- Testovi se vrte u GitHub Actions (`.github/workflows/ci.yml`): sintaksa, praćenje (jedinični, API, sučelje), dvojezičnost, AI bez ključa (`tests/ai-md.mjs`, lažni AI servis), MCP (`tests/mcp.mjs`, lokalni Worker + D1), smoke i 3D.
- Novosti: `public/news.json` (nadopunjuje se tjedno).

## Ograničenja
- Pametni satovi: Garmin se povezuje osobnim API ključem i dohvaća snimljene aktivnosti (ne i korake po satima). Apple, Samsung i ostali satovi uvoze se kao GPX, TCX ili FIT. Automatsko prepoznavanje šetnje radi u Android aplikaciji (`android/`).
- GPS bilježi dok je aplikacija otvorena (zaslon ostaje upaljen tijekom šetnje).
- WhatsApp ne dopušta automatsko slanje u grupu; dijeljenje otvara WhatsApp s gotovom porukom i fotografijom.

## Licenca

**Sva prava pridržana** (© 2026 Vedran Papeš, vidi `LICENSE`). Kod nije otvoren: kopiranje, mijenjanje, postavljanje na vlastiti poslužitelj ili korištenje za uslugu drugima traži pisano dopuštenje (vedran.art@gmail.com). Korištenje aplikacije na službenim adresama uređuju Uvjeti korištenja.

Iznimka je **Meshtastic konektor** (`public/mesh/`): zaseban program pod licencom GPL-3.0-or-later, s kojim aplikacija razgovara samo JSON porukama (vidi `public/mesh/README.md`). Komponente trećih strana i njihove licence: `THIRD-PARTY-NOTICES.md`.
