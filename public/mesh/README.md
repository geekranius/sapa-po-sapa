# Paw to Paw · Meshtastic konektor (Meshtastic connector)

**Licenca / License: GNU GPL-3.0-or-later** (cijeli tekst: [`LICENSE.txt`](LICENSE.txt)).
Copyright © 2026 Vedran Papeš.

Ovo je zaseban program koji se spaja s Meshtastic uređajima preko Bluetootha ili USB-a (Web Bluetooth, Web Serial),
postavlja vlasnikov uređaj i ogrlicu (privatni kanal, uloga tragača, profil baterije, daljinsko upravljanje) i prima lokacije ogrlice.
S aplikacijom Paw to Paw razgovara samo JSON porukama (`window.postMessage`); poruke su opisane na vrhu `connector.js`.
Aplikacija Paw to Paw nije dio ovog programa i ima vlastitu licencu.

This is a separate program that connects to Meshtastic devices over Bluetooth or USB, sets up the owner's device and the collar
and receives the collar's positions. It talks to the Paw to Paw app only through JSON messages (`window.postMessage`), documented at
the top of `connector.js`. The Paw to Paw app is not part of this program and has its own licence.

## Izvorni kod / Source code

Sve datoteke u ovoj mapi poslužuju se nesažete i jesu izvorni kod:
`index.html`, `connector.js`, `mesh.js`, `mesh-config.js`, `l10n.js`.

`vendor/meshtastic.js` je skup (bundle) ovih paketa, nepromijenjenih:

| Paket | Verzija | Licenca | Izvor |
|---|---|---|---|
| @meshtastic/core | 2.6.7 | GPL-3.0-only | https://github.com/meshtastic/web (packages/core) |
| @meshtastic/transport-web-bluetooth | 0.1.5 | GPL-3.0-only | https://github.com/meshtastic/web (packages/transport-web-bluetooth) |
| @meshtastic/transport-web-serial | 0.2.5 | GPL-3.0-only | https://github.com/meshtastic/web (packages/transport-web-serial) |
| @meshtastic/protobufs | (ovisnost paketa core) | GPL-3.0-only | https://github.com/meshtastic/protobufs |
| @bufbuild/protobuf | (ovisnost) | Apache-2.0 | https://github.com/bufbuild/protobuf-es |
| ste-simple-events | (ovisnost) | MIT | https://github.com/KeesCBakker/Strongly-Typed-Events-for-TypeScript |

`mesh.js` prije učitavanja paketa postavi male zamjene za `process` i `Buffer` (tslog u paketu očekuje Node).
`mesh.js` defines tiny `process` and `Buffer` stand-ins before loading the bundle (its tslog build expects Node).

Izrada / Build:

```sh
npm install @meshtastic/core@2.6.7 @meshtastic/transport-web-bluetooth@0.1.5 @meshtastic/transport-web-serial@0.2.5 @bufbuild/protobuf esbuild
npx esbuild public/mesh/source/entry.js --bundle --format=esm --minify --outfile=public/mesh/vendor/meshtastic.js
```

Meshtastic® je registrirani zaštitni znak tvrtke Meshtastic LLC. Ovaj program nije povezan s Meshtastic LLC.
Meshtastic® is a registered trademark of Meshtastic LLC. This program is not affiliated with Meshtastic LLC.
