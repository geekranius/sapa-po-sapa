# Komponente trećih strana / Third-party components

Paw to Paw koristi sljedeće komponente; svaka zadržava svoju licencu.
Paw to Paw uses the following components; each keeps its own licence.

| Komponenta / Component | Mjesto / Location | Licenca / Licence |
|---|---|---|
| three.js | `public/vendor/three/` | MIT (`public/vendor/three/LICENSE`) |
| Leaflet 1.9.4 | `public/vendor/leaflet/` | BSD-2-Clause (`public/vendor/leaflet/LICENSE`) |
| OpenStreetMap (© OpenStreetMap contributors), popis mjesta za pse / list of dog places; Grad Zagreb, „Javne površine za pse” (Otvorena dozvola / Open Licence) | `public/data/places-hr.json` | ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/ |
| ZXing for JS (@zxing/library 0.23.0), skener barkoda gdje preglednik nema BarcodeDetector / barcode scanner where the browser has no BarcodeDetector | `public/vendor/zxing/` | Apache-2.0 (`public/vendor/zxing/LICENSE`) |
| Quaternius, Ultimate Animated Animal Pack (Shiba Inu, Husky) | `public/models/` | CC0 1.0 (`public/models/LICENSE.txt`) |
| Nunito (Nunito Project Authors, @fontsource-variable/nunito 5.3.1) | `public/fonts/` (licenca / licence: `public/fonts/OFL.txt`) | SIL Open Font License 1.1 |
| Upisnik veterinarskih praksi, stanica, klinika, bolnica i ambulanti / Croatian registers of veterinary practices and clinics (Ministarstvo poljoprivrede, šumarstva i ribarstva, [data.gov.hr](https://data.gov.hr/ckan/hr/dataset/upisnik-veterinarskih-sluzbi)) | `public/data/vets-hr.json` (skraćeno / abridged) | [Otvorena dozvola RH](https://data.gov.hr/id/licence/otvorena-dozvola-rh) / Croatian Open Licence |
| Karte / Map data © OpenStreetMap contributors | pločice s tile.openstreetmap.org / tiles from tile.openstreetmap.org | ODbL 1.0 (podaci / data) |

## Meshtastic konektor / Meshtastic connector

`public/mesh/` je zaseban program pod licencom **GNU GPL-3.0-or-later** (`public/mesh/LICENSE.txt`), s bibliotekama
@meshtastic/core i transportima (GPL-3.0-only). Aplikacija ga samo ugrađuje (iframe) i s njim razgovara JSON porukama;
izvorni kod i upute za izradu su u `public/mesh/README.md`.

## Android aplikacija (`android/`) / Android app

- **Android Browser Helper** (com.google.androidbrowserhelper), Apache License 2.0, https://github.com/GoogleChrome/android-browser-helper
- **Leaflet** 1.9.4 (`android/app/src/main/assets/leaflet/`), BSD 2-Clause, https://leafletjs.com; karte © OpenStreetMap suradnici (ODbL)
- **TensorFlow Lite** (org.tensorflow:tensorflow-lite), Apache License 2.0, https://www.tensorflow.org/lite
- **YAMNet** (Google, `android/app/src/main/assets/yamnet.tflite`, MediaPipe izdanje / MediaPipe release), Apache License 2.0, https://github.com/tensorflow/models/tree/master/research/audioset/yamnet
- **AndroidX Core, Browser i WebKit** (androidx.core, androidx.browser, androidx.webkit), Apache License 2.0, https://developer.android.com/jetpack/androidx

`public/mesh/` is a separate program licensed under the **GNU GPL-3.0-or-later**, using @meshtastic/core and its
transports (GPL-3.0-only). The app only embeds it (iframe) and exchanges JSON messages with it; source code and build
instructions are in `public/mesh/README.md`.

Meshtastic® je registrirani zaštitni znak tvrtke Meshtastic LLC. / Meshtastic® is a registered trademark of Meshtastic LLC.
