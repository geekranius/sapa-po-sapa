/* Upute za 3D pozornicu (stage3d.js), po vježbi i koraku: okoliš, kretanje, rekviziti, kamera, „ovako / ovako ne”.
   Osnova koraka (gesta, loptica, povodac…) dolazi iz scene.js → plan; ovdje je samo ono što traži prostor.
   Prostor: pas je u ishodištu i gleda prema +z, kamera je na strani −x. Osoba: stand = front | side | far | over | gone | [x, z, okret].
   move: {pts: [[x, z, y?]…] ili spin, dur, wait, loop, pose, start, yaw}, props: [{n, x, y, z, r, s, k (natpis; 0 = bez)}] */
import { L } from "./i18n.js";
import { plan } from "./scene.js";
import { careStage } from "./stage-care.js";
import { fearStage } from "./stage-fear.js";

const NAMES = {
  treat: ["Poslastica", "Treat"], palm: ["Otvoren dlan", "Open palm"], fist: ["Zatvorena šaka", "Closed fist"], cup: ["Dlan ispod brade", "Palm under the chin"], loose: ["Labav povodac", "Loose lead"], taut: ["Zategnut povodac", "Tight lead"], long: ["Dugi povodac", "Long line"],
  Ball: ["Loptica", "Ball"], RopeToy: ["Igračka za natezanje", "Tug toy"], pouch: ["Torbica", "Treat pouch"], Frisbee: ["Frizbi", "Frisbee"], Mat: ["Prostirka", "Mat"], Bowl: ["Zdjela", "Bowl"], Crate: ["Box", "Crate"], Box: ["Kutija", "Box"], Cone: ["Čunj", "Cone"], Hoop: ["Obruč", "Hoop"], Platform: ["Platforma", "Platform"], Door: ["Vrata", "Door"], Bell: ["Zvonce", "Bell"], Table: ["Tvoj stol", "Your table"], Tub: ["Kada", "Tub"], Basket: ["Košara", "Basket"], Planks: ["Daske", "Planks"], Bubblewrap: ["Folija", "Bubble wrap"], Car: ["Auto", "Car"],
  Clipper: ["Škarice za nokte", "Nail clipper"], Brush: ["Četka", "Brush"], Toothbrush: ["Četkica", "Toothbrush"], Bottle: ["Bočica", "Bottle"], Whistle: ["Zviždaljka", "Whistle"], Muzzle: ["Brnjica", "Muzzle"], Clicker: ["Kliker", "Clicker"],
  Stick: ["Štap za metu", "Target stick"], Disc: ["Meta na podu", "Floor target"], Note: ["Papirić", "Sticky note"], Bed: ["Ležaj", "Dog bed"], Step: ["Niska stepenica", "Low step"], Radio: ["Zvučnik", "Speaker"], Pigeon: ["Golub", "Pigeon"], Scale: ["Vaga", "Scale"], Stetho: ["Stetoskop", "Stethoscope"], Thumb: ["Palac gore", "Thumbs up"], ToyBear: ["Medo", "Teddy"], doormat: ["Otirač", "Doormat"],
  Pad: ["Tupfer ili gaza", "Cotton pad or gauze"], Cloth: ["Vlažna krpa", "Damp cloth"], Towel: ["Ručnik", "Towel"], Comb: ["Metalni češalj", "Metal comb"], FleaComb: ["Češalj za buhe", "Flea comb"], Rake: ["Grablje za poddlaku", "Undercoat rake"], Grinder: ["Brusilica za nokte", "Nail grinder"], Trimmer: ["Aparat za šišanje", "Clippers"], Shower: ["Mlaka voda", "Lukewarm water"], Dryer: ["Sušilo, hladno", "Dryer, cool"], EarBottle: ["Čistač ušiju", "Ear cleaner"], Balm: ["Balzam za šape", "Paw balm"], TickHook: ["Kuka za krpelje", "Tick hook"], Basin: ["Posuda s vodom", "Basin of water"], waterbowl: ["Svježa voda", "Fresh water"], FleaPaper: ["Vlažan bijeli papir", "Damp white paper"],
  "@eye": ["Oko", "Eye"], "@cheek": ["Obraz", "Cheek"], "@ear": ["Ušna školjka", "Ear flap"], "@earbase": ["Korijen uha", "Base of the ear"], "@teeth": ["Zubi i desni", "Teeth and gums"], "@backteeth": ["Stražnji zubi", "Back teeth"], "@fold": ["Kožni nabor", "Skin fold"], "@collar": ["Ispod ogrlice", "Under the collar"], "@neckside": ["Vrat", "Neck"], "@backhigh": ["Leđa", "Back"], "@shoulder": ["Rame", "Shoulder"], "@armpit": ["Pazuh", "Armpit"], "@back": ["Leđa", "Back"], "@flank": ["Bok i trbuh", "Side and belly"], "@belly": ["Trbuh", "Belly"], "@tail": ["Rep", "Tail"], "@rump": ["Stražnjica", "Rear"], "@thigh": ["Bedro", "Thigh"], "@paw": ["Šapa", "Paw"], "@pawunder": ["Jastučići", "Paw pads"],
  dog2: ["Drugi pas", "The other dog"], space: ["Razmak", "Space"], heel: ["Mjesto uz nogu", "Heel spot"], full: ["Ovdje je hrana", "Food is here"], harness: ["Kopča na hamu", "Clip on the harness"], trigger: ["Okidač u daljini", "Trigger in the distance"], safe: ["Sigurno mjesto", "Safe spot"], door: ["Vrata", "Door"], toy: ["Igračka", "Toy"],
  Vacuum: ["Usisavač", "Vacuum cleaner"], NightWin: ["Pogled kroz prozor", "Out of the window"], Curtains: ["Zavjese", "Curtains"], Den: ["Skrovište", "Den"], LickMat: ["Podloga za lizanje", "Lick mat"], Kong: ["Punjena igračka", "Stuffed toy"], Stairs: ["Stepenice", "Stairs"], Bike: ["Bicikl", "Bike"], Scooter: ["Romobil", "Scooter"], TrashBag: ["Vreća", "Bag"], Umbrella: ["Kišobran", "Umbrella"], LiftOpen: ["Dizalo", "Lift"], LiftShut: ["Dizalo", "Lift"], LiftCab: ["Dizalo", "Lift"], Gate: ["Ogradica", "Gate"], Cam: ["Kamera", "Camera"], NightLight: ["Noćno svjetlo", "Night light"], Slick: ["Sklizak pod", "Slippery floor"], Rug: ["Tepih", "Rug"], Harness: ["Oprsnica", "Harness"], Raincoat: ["Kabanica", "Raincoat"], Keys: ["Ključevi", "Keys"], Spaghetti: ["Suhi špageti", "Dry spaghetti"], Phone: ["Mobitel", "Phone"], Truck: ["Kamion", "Lorry"], Bench: ["Klupa", "Bench"],
  calm: ["Miran", "Calm"], tense: ["Napet", "Tense"], scared: ["Strah", "Scared"], quiet: ["Vrlo tiho", "Very quiet"], loud: ["Glasno", "Loud"], waitroom: ["Čekaonica", "Waiting room"], shore: ["Rub vode", "Water’s edge"], way: ["Izlaz ostaje slobodan", "The way out stays free"], child: ["Dijete", "Child"], guest: ["Gost", "Guest"], stranger: ["Nepoznata osoba", "Stranger"], helper: ["Pomagač", "Helper"], vest: ["Prsluk za plivanje", "Life jacket"], led: ["Svjetleća ogrlica", "Light-up collar"], playground: ["Igralište", "Playground"],
  bad: ["Ovako ne", "Not like this"], good: ["Ovako", "Like this"]
};
export const LABEL = k => { const n = NAMES[k]; return n ? L(n[0], n[1]) : k; };

const PI = Math.PI, MAT = [{n: "Mat", z: .15, s: 1.02}], CRATE = [{n: "Crate", z: .1, s: 1.12, r: 0, kp: [0, 2, 1.4]}], BEHIND = [1.12, -.55, 0];
const DOOR = z => ({n: "Door", x: .1, z, r: 0, s: 1.12, kp: [-.5, 3.2, 0]});
const HOME = [{n: "Bowl", x: 1.9, z: -1.6, s: 1, k: 0}];
const BOXES = [-1.6, 0, 1.6].map((x, i) => ({n: "Box", x: x * .95, z: 1.75 - Math.abs(x) * .28, s: .72, r: i * .3, k: i === 1 ? "full" : 0}));
const CONE = {n: "Cone", x: 0, z: 2.7, s: 1.15}, D2 = (x, z, yaw, pose) => [x, z, yaw, pose];
const recall = {env: "park"};
const ST = {
  marker: {all: {env: "room"}, s: [{stand: "front"}, {}, {}, {}]},
  ime: {all: {env: "park"}, s: [{stand: "far", look: "none"}, {stand: "far", g: "rest"}, {stand: "far"}, {}]},
  kontakt: {all: {stand: "front"}, s: [{g: "rest"}, {g: "rest", arrow: null}, {g: "rest"}, {}]},
  dodir: {s: [{}, {}, {stand: "front", g: "rest"}, {stand: "front", g: "palm", at: [-.1, 1.95, 1.9], move: {pts: [[0, -2.6], [0, 0]], dur: 2.1, pose: "walk"}}]},
  sapa: {s: [{}, {pose: "paw", at: "paw"}, {pose: "paw", at: "paw"}, {}]},
  sjedi: {s: [{}, {}, {}, {}]},
  mjesto: {all: {props: MAT}, s: [{move: {pts: [[0, -2.8], [0, -1.2], [0, 0]], dur: 2}, dog: [0, 0]}, {}, {}, {}]},
  impuls: {s: [{}, {}, {}, {props: [{n: "Bowl", z: 2.1}], stand: "side", say: null}]},
  ostani: {s: [{stand: "front", at: "none", g: "palm"}, {stand: "far", g: "palm"}, {}, {move: {pts: [[0, 0], [.1, 1], [-.3, 1.9]], dur: 1.6}, stand: [.9, 3.1, PI]}]},
  cekaj: {all: {stand: "side"}, s: [{props: [DOOR(2.5)]}, {props: [DOOR(2.5)], bad: true, move: {pts: [[0, 0], [0, .75]], dur: .9}}, {props: [DOOR(2.5)]}, {props: [Object.assign(DOOR(2.5), {n: "DoorOpen", k: "door"})], move: {pts: [[0, -1.2], [0, .9]], dur: 2.2}}]},
  ostavi: {s: [{}, {g: "cover"}, {}, {env: "park", stand: "side", floor: false, props: [{n: "Treat", x: -.75, y: .08, z: 3.2, s: 1.6, scroll: 1, k: "treat"}]}]},
  dolazak: {all: recall, s: [{stand: "far", leash: "long"}, {stand: "far", g: "open", move: {pts: [[0, -3], [0, 0]], dur: 2, pose: "run", start: "sniff"}, fit: [[0, 0, -2.2]]}, {move: {pts: [[0, -2.2], [0, 0]], dur: 1.5, pose: "run", wait: 0}, pose: "stand"}, {}]},
  povodac: {all: {env: "park", stand: "side"}, s: [{good: true}, {}, {bad: true, dog: [0, 1.25], stand: [1.05, -.9, 0], look: "none"}, {good: true}]},
  okret: {all: {env: "street", stand: "side"}, s: [{}, {}, {move: {pts: [[0, 0], [0, 1.2], [.5, 1.9], [1.1, 1.3], [1.15, -.4]], dur: 2.4}, stand: [2.3, -.4, PI], pose: "stand", leash: null, g: "rest"}, {}]},
  popusti: {all: {env: "park", stand: "side"}, s: [{}, {arrow: null}, {}]},
  pogledaj: {all: {env: "street", stand: "side"}, s: [{dog2: D2(-.4, 7.2, PI, "stand"), at: "none", g: "rest", look: [0, 1.6, 7], leash: "loose", fit: [[0, 1, 6.6]], mk: [["trigger", [-.4, 1.4, 7]]]}, {dog2: D2(-.4, 7.2, PI, "stand"), look: [0, 1.6, 7], leash: "loose", fit: [[0, 1, 6.6]]}, {dog2: D2(-.4, 7.2, PI, "stand"), look: [0, 1.6, 7], leash: "loose", fit: [[0, 1, 6.6]]}, {leash: "loose", at: "nose"}]},
  pozdrav: {s: [{stand: "far"}, {pose: "jump", bad: true, stand: "front", look: "none"}, {}, {}]},
  gosti: {all: {props: MAT}, s: [{props: [{n: "Mat", z: -1.9, x: .1}, DOOR(3.3)], stand: [1.2, .2, 0], look: [0, 2, 3.4], sayAt: [0, 3, 3.3]}, {props: [{n: "Mat", z: .6}, DOOR(4.6)], move: {pts: [[0, 3], [.1, 2], [0, .3]], dur: 2.2, yaw: 0}, pose: "down", stand: [1.6, .6, 0], g: "point", point: [0, .2, .6]}, {}, {other: [.2, 3.7, PI], stand: [1.35, -.3, 0], fit: [[0, 4.4, 3.8]]}]},
  rukovanje: {all: {env: "vet"}, s: [{stand: "front"}, {crouch: .5}, {}, {stand: "front", g: "rest", at: "none"}]},
  nokti: {all: {env: "room"}, s: [{tool: "Clipper"}, {tool: "Clipper"}, {}, {tool: "Clipper", good: true}]},
  brnjica: {s: [{tool: "Muzzle"}, {}, {}, {env: "park", stand: "side", leash: "loose"}]},
  sam: {all: {props: [{n: "Mat", z: .1}, DOOR(3.6)]}, s: [{stand: [.9, 2.1, 0], person: "owner"}, {stand: "gone", props: [{n: "Mat", z: .1}, DOOR(3.6)]}, {stand: "gone"}, {stand: [.8, 2.4, PI], person: "owner"}]},
  auto: {all: {env: "street", props: [{n: "Car", x: 1.75, z: 0, s: 1.15, r: 0, kp: [-1.2, 1.5, -.9]}]}, s: [{stand: "front"}, {dog: [1.7, -.5], dy: .75, stand: [-.1, 1.5, 1.9], at: [1.15, 2.75, 1.05], crouch: 0, look: [.6, 2.8, 1.6]}, {dog: [1.7, -.5], dy: .75, stand: [-.2, 2.2, 2.2], look: [0, 3, 2], sayAt: [.4, 1.2, -2.3]}, {env: "park", dog: [1.7, -.5], dy: .75, stand: "gone", look: [1, 2.6, 6]}]},
  nadi: {s: [{g: "toss", at: "none", treat: null}, {env: "park"}, {env: "park"}, {props: [{n: "Box", x: -.2, z: 1.9, s: .7}, {n: "Basket", x: 1.6, z: 1.2, s: .9, k: 0}], floor: false}]},
  donesi: {all: {env: "park"}, s: [{stand: "side", ball: "hand", g: "ball", at: "none"}, {stand: "side", move: {pts: [[0, 0], [-.2, 3.6]], dur: 1.6, pose: "run"}, fit: [[0, 1, 4]]}, {move: {pts: [[0, -2.8], [0, 0]], dur: 1.6, pose: "run", wait: .1}, stand: "front", pose: "stand"}, {}]},
  natezanje: {all: {env: "park"}, s: [{}, {}, {}, {}]},
  wc: {all: {env: "park"}, s: [{leash: "loose", stand: "side", g: "grip"}, {leash: "loose", stand: "side", g: "grip"}, {leash: "loose", stand: "side", g: "grip"}, {}]},
  kavez: {all: {props: CRATE}, s: [{dog: [-.2, 1.3, PI], fit: [[0, 2.2, -4.1]], props: [{n: "Crate", z: -2.9, s: 1.12, r: 0, kp: [0, 2, 1.4]}], stand: [1.5, 1.5, PI], look: "none"}, {at: "floor", stand: "front"}, {stand: "front"}, {stand: "gone", props: CRATE}]},
  igracka: {all: {env: "park"}, s: [{}, {pose: "run", move: {pts: [[0, -1.6], [0, .1]], dur: 1.6, pose: "run", loop: false}, rope: "drag"}, {}, {}]},
  oblikovanje: {all: {props: [{n: "Box", z: 2.05, s: .8}]}, s: [{stand: [1.9, 2.4, -2.3]}, {stand: [1.9, 2.4, -2.3], dog: [0, .1]}, {stand: [1.9, 2.4, -2.3], at: "none", g: "toss"}, {stand: [1.9, 2.4, -2.3], pose: "paw"}]},
  usmjereno: {all: {env: "park"}, s: [{stand: "side", props: [{n: "Ball", x: -1.5, y: .15, z: 3.8, s: 1.2, k: "toy", kp: [0, .1, 0]}, {n: "Ball", x: 1.5, y: .15, z: 3.8, s: 1.2, k: 0}], fit: [[0, .5, 4.2]]}, {stand: "side", g: "point", point: [-1.5, .2, 3.8], props: [{n: "Ball", x: -1.5, y: .15, z: 3.8, s: 1.2, k: "toy", kp: [0, .1, 0]}, {n: "Ball", x: 1.5, y: .15, z: 3.8, s: 1.2, k: 0}], fit: [[0, .5, 4.2]], arrow: [[-.2, .07, 1.5], [-.7, .07, 2.5], [-1.35, .07, 3.4]]}, {stand: "side", props: [{n: "Ball", x: 1.5, y: .15, z: 3.8, s: 1.2, k: 0}], ball: [-1.5, .15, 3.8], move: {pts: [[0, 0], [-.4, 1.2], [-1.2, 2.4]], dur: 1.6, pose: "run"}, fit: [[0, .5, 4.2]]}, {}]},
  donesiformalno: {s: [{stand: "side", at: "none", ball: [0, .15, 2.6], g: "point", point: [0, .2, 2.6]}, {stand: "side", ball: [0, .15, 3], move: {pts: [[0, -.6], [0, 1.4]], dur: 1.4, pose: "run"}, pose: "sniff"}, {move: {pts: [[0, -2.6], [0, 0]], dur: 2.2}, stand: "front", pose: "stand"}, {}]},
  tragdonesi: {s: [{stand: "far", g: "point", point: [1.2, .3, 1.6], props: [{n: "Basket", x: 1.7, z: 1.6, s: .9, k: 0}]}, {env: "park"}, {env: "park"}, {}]},
  frizbi: {all: {env: "park", obj: "Frisbee"}, s: [{props: [{n: "Frisbee", x: 0, y: .08, z: 2, s: 1.1}], stand: [1.5, 2.4, -2.4]}, {stand: "side", ball: [0, .15, 3.2], move: {pts: [[0, -.8], [0, 1.6]], dur: 1.4, pose: "run"}}, {stand: "side", move: {pts: [[0, 0], [-.2, 3.4]], dur: 1.6, pose: "run"}, fit: [[0, 1, 4]]}, {}]},
  prekidac: {s: [{}, {}, {props: MAT, stand: "front"}, {}]}, nosi: {s: [{}, {move: {pts: [[0, -2.4], [0, 0]], dur: 2.4}, stand: "far", g: "open"}, {env: "park", stand: "side"}, {}]},
  podigni: {s: [{ball: "ground", g: "cover"}, {ball: "ground", at: "none", stand: "front", g: "point", point: [0, .2, 1.8]}, {}, {}]}, drzi: {s: [{at: "none", g: "rest", stand: "front"}, {}, {}, {}]}, daj: {s: [{}, {}, {ball: "cup"}, {}]}, hvataj: {s: [{at: "none", stand: "front", g: "toss", treat: "toss"}, {at: "none", ball: "mouth"}, {}, {}]},
  /* nove vježbe */
  slobodno: {s: [{stand: "front"}, {}, {stand: "far", g: "open", move: {pts: [[0, 0], [0, .9]], dur: 1.2}}, {env: "room", move: {pts: [[0, -.6], [-.7, .6], [0, 1.5]], dur: 1.8}, stand: "far"}]},
  stoj: {s: [{}, {arrow: null}, {}, {}]},
  uznogu: {all: {env: "street", stand: "side", leash: "loose"}, s: [{mk: [["heel", [.45, .05, .4]]], at: "none", g: "rest"}, {at: "none", g: "rest"}, {}, {env: "park", at: "none", dog: [-.5, .8, -.5]}]},
  dugipovodac: {all: {env: "park"}, s: [{stand: "side"}, {stand: "far", leash: "long", dog: [0, -.4]}, {stand: "far", leash: "long", dog: [0, 0, PI], stand2: 1, look: "none", at: "none", g: "grip"}, {leash: "loose", stand: "front"}]},
  zvizdaljka: {all: {env: "park"}, s: [{stand: [0, 3.6, PI], look: "none", tool: "Whistle", g: "rest"}, {stand: [0, 3.6, PI], tool: "Whistle", g: "tool", at: [-.08, 3.62, 3.2], look: [0, 3, 3.6], pose: "stand"}, {stand: [0, 3.2, PI], move: {pts: [[0, -3], [0, .2]], dur: 1.8, pose: "run"}, pose: "stand", g: "open", fit: [[0, 0, -2]]}, {}]},
  mimoilazak: {all: {env: "street"}, s: [{stand: "side", dog2: D2(-.3, 7.4, PI, "stand"), look: [0, 1.6, 7], fit: [[0, 1, 6.8]], mk: [["space", [0, .1, 4.2]]]}, {stand: "side", leash: "loose", dog2: D2(-.3, 7.4, PI, "stand"), fit: [[0, 1, 6.8]]}, {stand: "side", dog2: D2(3.9, 1.3, 0, "walk"), camYaw: -38, camPitch: 20, fit: [[3.9, 1.6, 1.4]], mk: [["space", [2.4, .1, 1]]]}, {stand: "side", at: "nose", g: "feed", leash: "loose", dog2: D2(3.7, .4, PI, "walk"), camYaw: -38, camPitch: 20, fit: [[3.9, 1.6, .4]]}]},
  podloge: {all: {props: [{n: "Planks", z: 2.05, s: 1.15}, {n: "Bubblewrap", x: .1, z: 4, s: 1.05}]}, s: [{stand: [1.7, 1.6, -PI / 2]}, {stand: [1.7, 1.6, -PI / 2], dog: [0, .75], dy: .03}, {props: [{n: "Planks", z: .1, s: 1.7}], dy: .13}, {props: [{n: "Planks", z: .1, s: 1.5}, {n: "Bubblewrap", x: 0, z: 2.6, s: 1.1}], stand: [1.6, .8, 0], walkPerson: true, dy: .1, move: {pts: [[0, -1.4], [0, .8]], dur: 2.6}, at: "none", g: "rest"}]},
  kafic: {all: {env: "street", props: [{n: "Mat", z: .1}, {n: "Table", x: 1.75, z: .9, s: .92, kp: [0, 2.1, 0]}, {n: "Chair", x: 1.75, z: -1.05, r: PI, k: 0}]}, s: [{stand: [.9, 2.7, PI]}, {stand: [.9, 2.9, PI]}, {}, {stand: [.6, 2.8, PI]}]},
  tiho: {s: [{sayAt: "dog", look: [0, 2, 5], props: [DOOR(3.4)], stand: [1.4, .4, .2], g: "rest"}, {stand: "front", g: "palm"}, {}, {}]},
  zvono: {all: {bell: [0, 1.62, 1.72]}, s: [{stand: [1.5, 1.6, -PI / 2], props: [DOOR(2.5)]}, {stand: [1.5, 1.7, -PI / 2], props: [DOOR(2.5)], dog: [0, .16], look: [0, 1.5, 3], g: "point", point: [0, 1.7, 1.7]}, {stand: "side", bell: [.1, 1.75, 2.15], props: [DOOR(2.75)]}, {stand: "side", props: [Object.assign(DOOR(2.75), {n: "DoorOpen", k: "door"})], bell: null}]},
  sredina: {all: {stand: "over", at: "none", g: "rest", camYaw: -34, camPitch: 9}, s: [{dog: [0, -3], mk: [["safe", [0, .05, .4]]]}, {g: "lure", at: [-.25, 1.35, 1.7], move: {pts: [[0, -3], [0, -.15]], dur: 1.9}}, {g: "feed", at: "mouth"}, {env: "street"}]},
  brada: {all: {env: "vet"}, s: [{}, {}, {}, {good: true, off: "Brush"}]},
  zubi: {all: {env: "bath"}, s: [{}, {tool: "Toothbrush", g: "tool"}, {tool: "Toothbrush", g: "tool", at: "teeth", treat: null, rub: .06, crouch: .35}, {}]},
  usi: {all: {env: "vet"}, s: [{at: "ear", g: "touch", crouch: .1}, {}, {tool: "Bottle", g: "tool"}, {tool: "Bottle", g: "tool", at: "ear", crouch: .1}]},
  kupanje: {all: {env: "bath", props: [{n: "Tub", z: .1, s: 1.05, kp: [-.9, .7, .8]}], dy: .5}, s: [{stand: [1.75, .6, -PI / 2], g: "rest"}, {stand: [1.9, 1.3, -2.2]}, {stand: [1.75, .3, -PI / 2], at: "back", g: "touch", crouch: 0, rub: .3}, {props: [{n: "Tub", x: 1.9, z: -1.4, k: 0}], dy: 0}]},
  natrag: {s: [{}, {stand: "front", g: "palm", at: "none", pose: "stand", move: {pts: [[0, 1.1], [0, -.6]], dur: 2.2, back: true}, arrow: [[-.9, .07, .9], [-.9, .07, -.2], [-.9, .07, -1.2]]}, {}, {}]},
  vrti: {s: [{}, {g: "lure", stand: [0, 3, PI], move: {spin: 1, dur: 2.2}, look: "none", at: [-.2, 2, 1.85], arrow: [[-1.35, .1, .7], [-1.5, .1, -.6], [0, .1, -1.6], [1.35, .1, -.5], [1.1, .1, 1], [0, .1, 1.5]]}, {}, {}]},
  naklon: {s: [{}, {crouch: .8}, {stand: "front"}, {}]},
  nabok: {all: {props: MAT}, s: [{}, {at: [-.55, .75, 1.1], crouch: .85}, {stand: "front", crouch: .5}, {at: [.1, .25, 1.75], crouch: 1}]},
  platforma: {all: {props: [{n: "Platform", z: 2.0, s: .95}]}, s: [{stand: [1.7, 2.6, -2.4]}, {stand: [.1, 3.5, PI], at: [0, 2.35, 2.05], crouch: 0}, {props: [{n: "Platform", z: 1.28, s: .95}], stand: [.1, 3.2, PI]}, {props: [{n: "Platform", z: 1.28, s: .95}]}]},
  cunj: {all: {env: "park", props: [CONE]}, s: [{stand: [1.12, .1, 0]}, {stand: [1.12, .1, 0], g: "point", point: [0, .6, 2.7], arrow: [[-.35, .07, 1.5], [-1, .07, 2.7], [0, .07, 3.7], [1, .07, 2.7], [.5, .07, 1.6]], fit: [[0, 0, 3.8]]}, {stand: [1.5, -.6, 0], move: {pts: [[0, 0], [-1, 1.4], [-1.15, 2.9], [0, 3.9], [1.15, 2.9], [.6, 1.3], [0, .2]], dur: 3, pose: "run", wait: .1}, fit: [[0, 0, 3.9]], pose: "stand"}, {props: [Object.assign({}, CONE, {z: 3.6, x: 1.3, k: 0})]}]},
  slalom: {all: {env: "park", strideP: 1, look: "none"}, s: [{stand: [0, 1.75, -PI / 2], dog: [0, -.7], look: [0, 2, 3]}, {stand: [0, .9, -PI / 2], at: [-.35, 1.2, 1.9], crouch: .12, move: {pts: [[0, -2.2], [0, .1]], dur: 2}}, {stand: [0, .1, -PI / 2], dog: [0, .5], at: "none"}, {strideP: 0, look: null}]},
  obruc: {all: {env: "park", camYaw: -46, props: [{n: "Hoop", z: 1.9, s: 1.2, kp: [0, 1.75, 0]}]}, s: [{stand: [1.7, 1.9, -PI / 2]}, {stand: [1.75, 2.1, -PI / 2], g: "point", point: [0, 1, 3.4], arrow: [[0, .07, 1.1], [0, .07, 2.4], [0, .07, 3.7]], fit: [[0, 0, 3.8]]}, {stand: [1.8, 2.4, -PI / 2], move: {pts: [[0, -.4], [0, 2.2]], dur: 2.2}, props: [{n: "Hoop", z: 1.9, s: 1.2, k: 0}], fit: [[0, 0, 3.4]]}, {props: [{n: "Hoop", z: -.9, x: .9, s: 1.2, k: 0}]}]},
  kutije: {all: {props: BOXES}, s: [{stand: [1.7, 2.7, -2.5], camPitch: 20}, {stand: [2.2, 3, -2.5], move: {pts: [[-1.5, -.6], [-.9, -.3], [0, -.2]], dur: 2, yaw: 0}, camPitch: 20}, {stand: [2.2, 3, -2.5], camPitch: 20}, {props: [{n: "Box", z: 2.3, s: .72, k: "full"}], at: "none", g: "toss", stand: [1.6, 2.8, -2.5], camPitch: 18}]},
  pospremi: {all: {obj: "ToyBear", objS: .8, props: [{n: "Basket", z: 2.1, s: 1, x: .1}]}, s: [{stand: [1.7, 2.4, -2.4], ball: [0, 0, 1.55], props: [{n: "Basket", x: .9, z: 2.9, s: 1}]}, {stand: [1.7, 2.4, -2.4], move: {pts: [[-.2, -2], [0, 0]], dur: 1.8}, ball: "mouth"}, {ball: [.1, .55, 2.1], at: "none", stand: [1.7, 2.4, -2.4], g: "rest"}, {props: [{n: "Basket", x: 1.6, z: .4, s: 1}], stand: "front"}]},
  /* vježbe s klikerom (data-click.js): kliker je u slobodnoj ruci (off), osim gdje piše off: null */
  klupoznaj: {s:[{},{},{},{env:"room"}]},
  kltajming: {all:{fit:[[-1.1,-.1,1.9]],dog:[-.2,-2.6,0],stand:[.3,1.6,-1.57],look:"none",at:"none"},s:[{g:"ball",ball:"hand"},{g:"ball",ball:[-.75,.95,1.6]},{g:"rest",ball:[-.75,.16,1.6]},{g:"rest",ball:[-.75,.16,1.6]}]},
  kluhvati: {s:[{stand:"far"},{stand:"far"},{stand:"far"},{}]},
  klmir: {all:{stand:[1.6,2.9,-2.5],fit:[[-1,-.1,.8]]},s:[{},{},{stand:"front"},{}]},
  klmeta: {all:{fit:[[-.8,-.1,1.4]],props:[{n:"Disc",x:.1,z:1.55,s:1}],stand:[1.7,2.6,-2.4]},s:[{props:[{n:"Disc",x:.1,z:2.3,s:1}]},{},{props:[{n:"Disc",x:.1,z:1.2,s:1}]},{stand:"front",props:[{n:"Disc",x:-.9,z:1.2,s:1}]}]},
  klstap: {s:[{tool:"Stick",g:"tool",treat:null,at:"stick",stand:"front",crouch:0},{tool:"Stick",g:"tool",treat:null,at:"stick",stand:"front",crouch:0},{},{tool:"Stick",g:"tool",at:"stickhigh",stand:[1.15,.95,0],walkPerson:true,env:"park",treat:null}]},
  klvrata: {s:[{g:"palm",at:"touch",treat:null},{g:"palm",at:"touch",treat:null},{stand:[1.75,1.3,-2],dog:[0,.1],props:[{n:"Door",x:.1,z:2.05,r:0,s:1.12,kp:[-.5,3.2,0]},{n:"Note",x:0,y:2,z:1.93,s:1}],look:[0,2,3],camYaw:-128},{props:[{n:"Door",x:.1,z:-2.4,r:0,s:1.12,k:0}]}]},
  klkosara: {all:{fit:[[-1.2,-.1,1.6]],stand:[1.9,2.4,-2.3]},s:[{props:[{n:"Bed",z:2.6,s:1}],dog:[0,-.6]},{props:[{n:"Bed",z:2.2,s:1}],move:{pts:[[0,-1],[0,.2]],dur:1.6}},{props:[{n:"Bed",z:.1,s:1.12}],dy:.1},{props:[{n:"Bed",z:.1,s:1.12}],dy:.1,stand:"front"}]},
  klotirac: {all:{fit:[[-.8,-.1,1.4]],props:[{n:"Mat",z:1,s:.75,tint:"#b98a5a",k:"doormat"}],stand:[1.7,2.5,-2.4]},s:[{},{},{stand:"front"},{props:[{n:"Mat",z:.9,s:.75,tint:"#b98a5a",k:"doormat"},{n:"Door",x:.1,z:-2.2,r:0,s:1.12,k:0}]}]},
  klglava: {all:{stand:"front",camYaw:-62},s:[{},{look:[-6,2,1.2]},{},{look:[-6,2,1.2]}]},
  klstraznje: {all:{fit:[[-.7,-.1,-1.6]]},s:[{props:[{n:"Step",z:2.3,s:1}],stand:[1.8,3,-2.4],fit:[[-.7,-.1,2.3]]},{props:[{n:"Step",z:.4,s:1}],stand:[1.5,.6,0],walkPerson:true,at:"none",g:"rest",move:{pts:[[0,-2],[0,.9]],dur:2.6}},{props:[{n:"Step",z:-1.02,s:1}],stand:"front",tilt:.13,dy:.09},{props:[{n:"Step",z:-1.02,s:1}],tilt:.13,dy:.09}]},
  kligracke: {all:{stand:[1.9,3,-2.4],fit:[[-1.3,-.1,2.7]]},s:[{props:[{n:"Ball",x:-1,y:.15,z:2.5,s:1.2,kp:[0,.1,0]},{n:"ToyBear",x:.7,z:2.5,s:.9}],g:"rest",at:"none"},{props:[{n:"Ball",x:-1,y:.15,z:2.5,s:1.2,kp:[0,.1,0]},{n:"ToyBear",x:.7,z:2.5,s:.9}],g:"rest",at:"none"},{props:[{n:"Ball",x:0,y:.15,z:1.75,s:1.2,kp:[0,.1,0]},{n:"ToyBear",x:1.5,z:1.6,s:.9}]},{stand:"front"}]},
  klzvuk: {all:{props:[{n:"Radio",x:.3,z:4.3,r:3.9,kp:[0,.45,.3],s:1.1}],stand:[1.55,1.7,-2.2]},s:[{look:[.3,.6,4.3],sayAt:[.3,1.1,4.3],fit:[[.3,1.4,4.9]]},{look:[.3,.6,4.3],fit:[[.3,1.4,4.9]]},{stand:"front",props:[{n:"Radio",x:2,z:3.6,s:1.1,k:0}]},{fit:[[.3,1.4,4.9]]}]},
  klkoraci: {all:{env:"park",stand:"side"},s:[{leash:"loose"},{},{},{leash:"loose"}]},
  klgolub: {all:{env:"park",stand:"side",leash:"loose"},s:[{props:[{n:"Pigeon",x:-.5,z:5.2,r:-1.9,s:1.5}],look:[-.5,.6,5.2],fit:[[-.5,1.2,5.8],[-1.1,-.1,5.3]]},{props:[{n:"Pigeon",x:-.5,z:5.2,r:-1.9,s:1.5}],look:[-.5,.6,5.2],fit:[[-.5,1.2,5.8],[-1.1,-.1,5.3]]},{props:[{n:"Pigeon",x:-.5,z:5.2,r:-1.9,s:1.5}],look:[1.1,3.6,.3],fit:[[-.5,1.2,5.8],[-1.1,-.1,5.3]]},{}]},
  klstetoskop: {all:{env:"vet"},s:[{tool:"Stetho",g:"tool",treat:null,at:[0,1.55,2.35],stand:[0,3.35,3.14],crouch:0},{tool:"Stetho",g:"tool",treat:null,at:"chestfront",stand:[.35,2.8,-3.02],crouch:0},{},{g:"touch",at:"back",stand:[1.25,.35,-1.57],crouch:0}]},
  kltableta: {s:[{},{},{},{g:"feed",at:"mouth",treat:"feed"}]},
  klvaga: {all:{stand:[1.8,3,-2.4],fit:[[-.9,-.1,1.4]]},s:[{props:[{n:"Scale",z:2.4,s:1}]},{props:[{n:"Scale",z:1.75,s:1}],move:{pts:[[0,-1.2],[0,.35]],dur:1.8}},{props:[{n:"Scale",z:.1,s:1}],dy:.16},{props:[{n:"Scale",z:.1,s:1}],dy:.16,stand:"front"}]},
  klgluh: {all:{off:null,stand:"front"},s:[{},{g:"tool",tool:"Thumb",at:"thumb",treat:null},{},{}]},
  kldva: {all:{stand:[.8,3.3,-2.9],dog2:[2,.3,.1,"sit"],camYaw:-52,camPitch:17,fit:[[2.4,1.8,.3]],props:[{n:"Mat",z:.15,s:.8,k:0},{n:"Mat",x:2.05,z:.3,s:.8}]},s:[{},{},{},{stand:"front"}]},
  klne: {s:[{stand:"far"},{stand:"far",g:"rest"},{},{}]},
  klkraj: {all:{off:null},s:[{},{},{},{env:"park"}]}
};
const OUT = new Set(["Vani"]);
export function plan3(skill, frames) {
  const cr = ST[skill.id] ? null : careStage(skill.id) || fearStage(skill.id), S = ST[skill.id] || cr || {}, all = S.all || {};
  return plan(skill, frames).map((d, i) => {
    const st = d.person === "gone" ? "gone" : d.person === "far" || d.pos === "far" ? "far" : d.leash || (d.pos === "side" && d.pose === "walk") ? "side" : "front";
    const e = Object.assign({env: OUT.has(skill.cat) ? "park" : "room", props: [], stand: st}, d, {look: null, arrow: null});
    if (["none", "side", "far", "pointleft", "pointmat"].includes(e.at)) e.at = "none";
    if (d.back === "mat") e.props = MAT; else if (d.back === "crate") e.props = CRATE;
    Object.assign(e, all, (S.s || [])[i] || {}); e.stand = e.stand || st; if (!e.stand2 && e.person === "gone") e.stand = "gone";
    if (skill.cat === "Kliker" && e.off === undefined && e.stand !== "gone") e.off = "Clicker";
    if (e.at === "none" && (e.g === "feed" || e.g === "lure")) e.g = "rest"; if (e.bell === undefined) e.bell = null; if (cr) e.care = true; return e;
  });
}
