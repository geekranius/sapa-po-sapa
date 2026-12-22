/* Donošenje, traženje i igra kao alat za trening.
   Koraci su vlastiti opis općepoznatih metoda nagrađivanja (oblikovanje, lanac uzmi–drži–daj–podigni–nosi,
   igra kao nagrada, prekidač uzbuđenja). Knjige iz D.books su preporučeno dodatno štivo, ne izvor prepisanog teksta. */
D.cats.push("Donošenje i igra");

/* stara vještina „Donesi” postaje igra donošenja u novoj kategoriji */
(() => { const s = D.skills.find(x => x.id === "donesi"); if (s) { s.cat = "Donošenje i igra"; s.name = "Donesi kroz igru (dvije igračke)"; } })();
(() => { const s = D.skills.find(x => x.id === "natezanje"); if (s) s.cat = "Donošenje i igra"; })();

D.skills.push(
{id:"igracka",name:"Igra s igračkom (motivacija)",en:"teach dog to play with toys toy motivation",cat:"Donošenje i igra",pose:"stand",prop:"rope",minW:8,diff:1,req:[],
 why:"Za donošenje pas mora voljeti igračku. Neki psi to vole sami, a neke treba naučiti da je igra s tobom najbolja zabava. Igra je tada i nagrada, i umjesto poslastice.",
 gear:"Mekana igračka na užetu ili „flirt pole” (štap s užetom), krzneni ili kožnati dodaci za pse koji vole teksturu",
 levels:[
  {t:"Igračka koja bježi",s:["Vuci igračku po podu dalje od psa, cik-cak, kao plijen koji bježi.","Pusti ga da je uhvati nakon 2–3 sekunde.","Igraj se 10–20 sekundi, pa igračku skloni dok je pas još želi."],c:"Pas sam juri igračku čim je pokreneš",h:"Probaj drugu teksturu, sakrij u nju poslasticu ili igraj kad je pas odmoran i znatiželjan."},
  {t:"Kratke igre, puno puta",s:["Tri do pet kratkih igara dnevno, svaka do pola minute.","Igračka nakon igre nestaje (ladica, torba). Rijetka igračka je vrjednija."],c:"Pas te prati kad uzmeš igračku",h:"Igre su predugo trajale. Prekidaj dok je zabava na vrhuncu."},
  {t:"Igra kao nagrada",s:["Traži poznatu vještinu (sjedi, dodir).","Umjesto poslastice: „Igra!” i 5 sekundi igre."],c:"Pas radi za igru jednako rado kao za hranu",h:"Uz igru još neko vrijeme daj i poslasticu."}],
 mistakes:["Igračka uvijek na podu: postaje dosadna","Guranje igračke u lice psa: plašljivi psi tada odustaju"],
 tips:["Igračka se kreće dalje od psa, ne prema njemu","Kod pasa koji ne vole igru, kreni od hrane u igrački (torbica s poslasticama)"],
 a:[["stand","rope","none","","Igračka bježi po podu"],["run","rope","none","","Pas juri"],["stand","rope","none","Igra!","Kratka igra"],["sit","","none","","Igračka nestaje dok je pas još želi"]]},

{id:"oblikovanje",name:"Igra oblikovanja (kutija)",en:"101 things to do with a box shaping game",cat:"Donošenje i igra",pose:"stand",prop:"crate",minW:12,diff:2,req:["marker"],
 why:"Oblikovanje (shaping) znači nagrađivati male korake prema cilju dok pas sam smišlja što da radi. Uči psa razmišljati i nuditi ponašanja, a to je temelj za donošenje i trikove. Poznata vježba Karen Pryor.",
 gear:"Kartonska kutija, marker, puno sitnih poslastica",
 levels:[
  {t:"Svaka interakcija s kutijom",s:["Stavi kutiju na pod i šuti.","Označi markerom svaki pogled, korak ili dodir kutije.","Poslasticu baci malo dalje od kutije, da se pas vrati i pokuša ponovo."],c:"Pas sam prilazi kutiji",h:"Nagrađuj i sam pogled prema kutiji. Ne pokazuj rukom i ne mami."},
  {t:"Biraj jedno ponašanje",s:["Sada nagrađuj samo jednu vrstu poteza, npr. šapa u kutiju.","Kad to radi često, traži malo više: dvije šape."],c:"Pas ponavlja odabrano ponašanje",h:"Korak je prevelik. Vrati se na prethodni kriterij."},
  {t:"Novi zadatak",s:["Nova sesija: nagrađuj nešto drugo (nos u kutiju, gurni kutiju)."],c:"Pas brzo nudi nova ponašanja",h:"Kratke sesije od 2 minute, pa pauza."}],
 mistakes:["Predugo čekanje bez markera: pas odustane","Govorenje i pokazivanje: pas čeka upute umjesto da razmišlja"],
 tips:["Visoka stopa nagrade: barem 10 markera u minuti","Kraj sesije prije nego pas izgubi volju"],
 a:[["stand","crate","none","","Kutija na podu, ti šutiš"],["sniff","crate","none","Da!","Pas pogleda ili dodirne kutiju"],["stand","crate","floor","","Poslastica malo dalje"],["stand","crate","none","Da!","Postupno samo jedno ponašanje"]]},

{id:"uzmi",name:"Uzmi (predmet u usta)",en:"shaping take it retrieve",cat:"Donošenje i igra",pose:"stand",prop:"ball",minW:12,diff:2,req:["marker"],
 why:"Prvi dio lanca formalnog donošenja. Pas uči sam uzeti predmet iz tvoje ruke. Bez sile i bez otvaranja usta rukom.",
 gear:"Predmet ugodan za usta (mekana igračka, plišani „dummy”, smotana čarapa), marker, poslastice",
 levels:[
  {t:"Interes za predmet",s:["Drži predmet nisko ispred psa.","Označi pogled, pa njuškanje, pa dodir nosom.","Svaki put nagrada, predmet skloni iza leđa."],c:"Pas dodiruje predmet nosom 8 od 10 puta",h:"Natrljaj predmet poslasticom ili sirom."},
  {t:"Otvorena usta",s:["Čekaj dodir zubima ili otvaranje usta oko predmeta.","Samo to označi. Dodir nosom više ne nagrađuješ."],c:"Pas otvara usta oko predmeta",h:"Vrati se na nos 3 ponavljanja, pa opet čekaj."},
  {t:"Uhvati",s:["Nagrađuj kad pas zubima zagrize predmet.","Odmah markiraj i uzmi predmet natrag dok daješ poslasticu.","Dodaj riječ „Uzmi” tik prije nego pruži predmet."],c:"Pas uzme predmet na „Uzmi”",h:"Mekši predmet ili kraći kriterij."}],
 mistakes:["Guranje predmeta u usta","Traženje držanja odmah: to je sljedeća vještina"],
 tips:["Ne nagrađuj žvakanje predmeta, samo uzimanje","Psima koji vole sve u ustima ovo ide brzo, a ostalima treba strpljenje"],
 a:[["stand","ball","low","","Predmet nisko ispred psa"],["stand","ball","low","Da!","Nos na predmetu"],["stand","ball","nose","Da!","Usta oko predmeta"],["stand","","nose","","Uzmi predmet, daj poslasticu"]]},

{id:"drzi",name:"Drži (mirno u ustima)",en:"teach dog to hold object",cat:"Donošenje i igra",pose:"sit",prop:"ball",minW:12,diff:2,req:["uzmi"],
 why:"Pas drži predmet mirno, bez žvakanja i ispuštanja, dok ne kaže „Daj”. Bez ovoga donošenje završava ispuštanjem predmeta pred tvojim nogama ili žvakanjem.",
 gear:"Isti predmet kao za Uzmi",
 levels:[
  {t:"Pola sekunde",s:["Pas uzme predmet, a ti nježno podložiš dlan ispod brade.","Označi dok predmet još drži, makar pola sekunde.","Uzmi predmet, daj nagradu."],c:"Drži pola sekunde, 8 od 10 puta",h:"Označi ranije, čim zubi zatvore predmet."},
  {t:"Trajanje do 5 sekundi",s:["1, 2, 3, pa 5 sekundi. Prije nego ispusti, označi.","Ruka ispod brade postupno nestaje."],c:"Drži 5 sekundi bez žvakanja",h:"Žvakanje znači da je predugo. Skrati."},
  {t:"Drži dok ti se krećeš",s:["Odmakni se korak, čučni, okreni se.","Riječ „Drži” na početku, „Daj” na kraju."],c:"Drži 5 sekundi uz tvoj pokret",h:"Jedno ometanje po jedno."}],
 mistakes:["Ispuštanje se nagrađuje (označiš prekasno)","Predug zahtjev prerano"],
 tips:["Mnogi treneri uče držanje i prije samog uzimanja s poda: držanje je srce donošenja"],
 a:[["sit","ball","nose","Drži","Pas drži predmet"],["sit","ball","chest","","Dlan ispod brade"],["sit","ball","none","Da!","Označi dok još drži"],["sit","","nose","","Uzmi predmet, nagrada"]]},

{id:"daj",name:"Daj u ruku",en:"dog give to hand release retrieve",cat:"Donošenje i igra",pose:"sit",prop:"hand",minW:12,diff:1,req:["drzi"],
 why:"Pas predmet pušta u tvoj dlan, ne na pod. Važno za lomljive stvari (mobitel, ključevi) i za igru bez jurenja za loptom pod kauč.",
 gear:"Predmet, poslastice",
 levels:[
  {t:"Dlan ispod, pa „Daj”",s:["Pas drži predmet, tvoj dlan je ispod.","Reci „Daj” i pokaži poslasticu.","Predmet pada u dlan: marker i nagrada."],c:"Ispušta u dlan 8 od 10 puta",h:"Ispušta prerano? Vrati se na Drži."},
  {t:"Bez pokazivanja poslastice",s:["„Daj”, pa nagrada tek nakon što predmet padne u ruku."],c:"Daje na riječ",h:"Kraće držanje prije „Daj”."},
  {t:"Dovedi se do ruke",s:["Drži dlan 30 cm dalje, pas mora prići s predmetom i dati."],c:"Prilazi i daje u ruku",h:"Bliže."}],
 mistakes:["Otimanje predmeta: pas uči čvršće stezati","Hvatanje za predmet dok pas još povlači (to postaje natezanje)"],
 tips:["Dlan ispod brade, ne ispred nosa"],
 a:[["sit","ball","chest","","Pas drži, dlan je ispod"],["sit","ball","chest","Daj","Reci „Daj”"],["sit","","chest","Da!","Predmet pada u dlan"],["sit","","nose","","Nagrada"]]},

{id:"podigni",name:"Podigni s poda",en:"teach dog pick up object from floor",cat:"Donošenje i igra",pose:"sniff",prop:"ball",minW:12,diff:2,req:["uzmi"],
 why:"Prijenos uzimanja iz ruke na pod. Za psa je to nova vježba, iako tebi izgleda isto.",
 gear:"Predmet",
 levels:[
  {t:"Ruka na podu",s:["Drži predmet u ruci, ali ruku spusti na pod.","„Uzmi”: označi kad uzme."],c:"Uzima iz ruke na podu",h:"Ruku spuštaj postupno, centimetar po centimetar."},
  {t:"Prst na predmetu",s:["Predmet leži na podu, ti ga držiš jednim prstom.","Pa ga samo dotakneš, pa ruka iznad."],c:"Uzima kad samo pokažeš",h:"Vrati ruku na predmet."},
  {t:"Predmet sam na podu",s:["Predmet na podu, ti stojiš uspravno.","„Uzmi”, označi podizanje bilo koje visine."],c:"Podiže s poda na riječ",h:"Čučni bliže predmetu."}],
 mistakes:["Prebrzo uklanjanje ruke"],tips:["Predmet s ručkom ili užetom lakše se podiže"],
 a:[["sniff","ball","floor","","Ruka s predmetom na podu"],["sniff","ball","floor","Uzmi","„Uzmi”"],["stand","ball","none","Da!","Predmet podignut"],["sit","","nose","","Nagrada"]]},

{id:"nosi",name:"Nosi",en:"teach dog to carry object walking",cat:"Donošenje i igra",pose:"walk",prop:"ball",minW:14,diff:2,req:["drzi"],
 why:"Pas drži predmet dok hoda. Most između držanja na mjestu i pravog donošenja.",
 gear:"Predmet, povodac po želji",
 levels:[
  {t:"Jedan korak",s:["Pas drži predmet. Ti napraviš korak unatrag i pozoveš ga.","Ako dođe s predmetom: Daj, pa nagrada."],c:"Napravi korak bez ispuštanja",h:"Vrati se na Drži uz tvoj pokret."},
  {t:"Nekoliko koraka",s:["3, 5, pa 10 koraka hodanja unatrag dok pas nosi."],c:"10 koraka nošenja",h:"Kraća udaljenost i veselija nagrada."},
  {t:"Nosi uz tebe",s:["Hodajte zajedno po sobi ili dvorištu."],c:"Nosi 30 sekundi uz tebe",h:"Lakši predmet."}],
 mistakes:["Predaleko prerano"],tips:["Mekana torbica ili rukavica: korisna kućna zadaća poslije"],
 a:[["sit","ball","none","Drži","Pas drži"],["walk","ball","far","","Korak unatrag, pozovi"],["walk","ball","none","","Pas nosi"],["sit","","chest","Daj","Daj u ruku"]]},

{id:"donesiformalno",name:"Formalno donošenje (lanac)",en:"formal retrieve backchaining",cat:"Donošenje i igra",pose:"run",prop:"ball",minW:16,diff:3,req:["podigni","nosi","daj"],
 why:"Spajanje svih dijelova: idi, podigni, nosi, daj u ruku. Dobro je za lomljive stvari i pomoć u kući (papuče, ključevi, mobitel).",
 gear:"Predmet za vježbu, zatim kućni predmeti",
 levels:[
  {t:"Na metar",s:["Predmet na metar ispred psa.","„Donesi”: podigne, nosi, da u ruku. Nagrada na kraju."],c:"Cijeli lanac na metar, 8 od 10 puta",h:"Ponovi dio koji puca (podizanje, nošenje ili davanje) kao zasebnu vježbu."},
  {t:"Dalje i bačeno",s:["2, 3, pa 5 metara. Zatim baci predmet."],c:"Donosi s 5 metara",h:"Bliže."},
  {t:"Novi predmeti",s:["Rukavica, papuča, ključevi na privjesku (pazi na zube i metal)."],c:"Donosi 3 različita predmeta",h:"Mekši predmet."},
  {t:"Kućne zadaće",s:["Donesi povodac, papuče, ili baci smeće u koš (Uzmi + Daj iznad koša)."],c:"Pomaže u jednoj kućnoj zadaći",h:"Razbij zadaću na korake."}],
 mistakes:["Kažnjavanje ispuštanja: pas izgubi volju","Prečesto ponavljanje u jednoj sesiji"],
 tips:["Gradi lanac unatrag: zadnji korak (Daj) uvijek je najbolje uvježban","Metalni predmeti su neugodni za zube, počni s mekanim"],
 a:[["sit","ball","none","Donesi","Predmet ispred psa"],["run","ball","none","","Pas ide i podigne"],["walk","ball","none","","Nosi natrag"],["sit","","chest","Daj","Daj u ruku"]]},

{id:"usmjereno",name:"Usmjereno donošenje (lijevo ili desno)",en:"directed retrieve go out left right",cat:"Donošenje i igra",pose:"run",prop:"ball",minW:20,diff:3,req:["donesiformalno"],
 why:"Pas ide po predmet koji mu pokažeš rukom, između dva ili više. Odličan mentalni posao za radne i ovčarske pse.",
 gear:"Dva ista predmeta",
 levels:[
  {t:"Jedan predmet, pokaži rukom",s:["Pas sjedi uz tebe. Pokaži rukom prema predmetu i reci „Donesi”."],c:"Ide u smjeru ruke",h:"Bliže predmet."},
  {t:"Dva predmeta, jasno razmaknuta",s:["Predmeti lijevo i desno, 3 metra razmaka.","Pokaži jedan; nagrada samo za pokazani."],c:"Bira pokazani 8 od 10 puta",h:"Veći razmak."},
  {t:"Bliže i više predmeta",s:["Manji razmak, tri predmeta."],c:"Bira pokazani od tri",h:"Vrati se na dva."}],
 mistakes:["Pas pogodi pa ti nagradiš krivi predmet"],tips:["Gesta neka bude velika i mirna"],
 a:[["sit","","side","","Dva predmeta, pas uz tebe"],["sit","","far","Donesi","Pokaži rukom"],["run","ball","none","","Pas ide po pokazani"],["sit","","chest","Daj","Daj u ruku"]]},

{id:"tragdonesi",name:"Traži i donesi (miris)",en:"scent retrieve find it bring it",cat:"Donošenje i igra",pose:"sniff",prop:"ball",minW:16,diff:3,req:["nadi","donesiformalno"],
 why:"Spoj njuškanja i donošenja: pas po mirisu pronađe tvoj predmet i donese ga. Vrhunski mentalni posao i korisno kad nešto izgubiš na šetnji.",
 gear:"Tvoja rukavica ili predmet koji miriše na tebe, dva čista predmeta",
 levels:[
  {t:"Sakriveno na vidiku",s:["Predmet koji miriše na tebe stavi blizu, djelomično vidljiv.","„Traži, donesi!”"],c:"Pronađe i donese 5 od 5",h:"Vidljivije mjesto."},
  {t:"Pravo skrivanje",s:["Pas ne gleda dok skrivaš u sobi, pa u dvorištu."],c:"Pronađe skriveno",h:"Manji prostor."},
  {t:"Moj među tuđima",s:["Tvoj predmet i dva čista ista predmeta.","Nagrada samo za tvoj."],c:"Bira tvoj po mirisu",h:"Čisti predmeti neka budu dalje."}],
 mistakes:["Pomaganje pogledom ili rukom: pas čita tebe, a ne miris"],tips:["Prije traženja daj psu da onjuši tvoj dlan"],
 a:[["sit","","none","","Pas čeka, ti skrivaš"],["sniff","grass","none","Traži!","Pas njuška"],["sniff","ball","none","","Pronašao"],["sit","","chest","Daj","Donosi u ruku"]]},

{id:"hvataj",name:"Hvatanje u zraku",en:"teach dog to catch treat toy",cat:"Donošenje i igra",pose:"sit",prop:"ball",minW:16,diff:1,req:[],
 why:"Zabavno, gradi koordinaciju i pažnju na tebe. Uvod je u sigurnu igru frizbijem.",
 gear:"Veće mekane poslastice, zatim mekana loptica",
 levels:[
  {t:"Poslastica u luk",s:["Pas sjedi. Baci poslasticu nježno u luk prema njegovim ustima, s pola metra.","Ako ne uhvati, ti brzo pokupiš poslasticu s poda."],c:"Hvata 5 od 10",h:"Bliže i veća poslastica."},
  {t:"Loptica",s:["Mekana loptica, isti luk.","Uhvati: marker, Daj, nagrada."],c:"Hvata lopticu",h:"Vrati se na poslastice."}],
 mistakes:["Tvrde i male loptice (opasnost od gušenja)"],tips:["Loptica uvijek veća od grla psa"],
 a:[["sit","","up","","Poslastica u luk"],["sit","ball","none","","Pas hvata"],["sit","ball","none","Da!","Uhvatio!"],["sit","","chest","Daj","Daj, nagrada"]]},

{id:"frizbi",name:"Frizbi (sigurno)",en:"frisbee for dogs beginner rollers safe",cat:"Donošenje i igra",pose:"run",prop:"ball",minW:52,diff:2,req:["donesi","hvataj"],
 why:"Frizbi je odličan za energične pse, ali skokovi i nagla okretanja opterećuju zglobove. Zato: odrasli pas, mekani frizbi za pse, niska bacanja.",
 gear:"Mekani frizbi za pse (ne tvrdi plastični), meka podloga (trava)",
 levels:[
  {t:"Frizbi kao zdjela i igračka",s:["Poslužuj poslastice na okrenutom frizbiju.","Nateži se frizbijem kratko."],c:"Pas voli frizbi",h:"Mekši frizbi."},
  {t:"Kotrljanje",s:["Kotrljaj frizbi po rubu po travi.","Pas juri, donosi, daje."],c:"Donosi kotrljani frizbi",h:"Kraće kotrljanje."},
  {t:"Niska bacanja",s:["Bacanja nisko i ravno, pas hvata bez skakanja.","Najviše 5–10 bacanja, pa odmor."],c:"Hvata nisko bačeni frizbi",h:"Vrati se na kotrljanje."}],
 mistakes:["Visoka bacanja zbog kojih pas skače i doskače na stražnje noge","Frizbi kod šteneta i mladog psa u rastu"],
 tips:["Kod velikih pasmina pričekaj kraj rasta; pitaj veterinara","Zagrij psa šetnjom prije igre"],
 a:[["stand","","none","","Frizbi kao zdjela"],["run","ball","none","","Kotrljanje po travi"],["run","ball","far","","Nisko bacanje"],["sit","","chest","Daj","Donosi i daje"]]},

{id:"prekidac",name:"Prekidač uzbuđenja (igra pa mir)",en:"on off switch dog arousal control play then settle",cat:"Donošenje i igra",pose:"down",prop:"rope",minW:12,diff:2,req:["natezanje"],
 why:"Pas uči iz igre prijeći u mir i natrag. Ključno za energične pse koji se „navrnu” na igru i loptu. Isti duh kao u knjizi Control Unleashed (Leslie McDevitt).",
 gear:"Igračka za natezanje, prostirka",
 levels:[
  {t:"Igra, pa mirovanje",s:["5 sekundi igre natezanja.","Umiri igračku uz tijelo i čekaj da pas pusti i smiri se (sjedi ili legne).","Mir: „Igra!” i nastavak."],c:"Smiri se unutar 5 sekundi",h:"Kraća i mirnija igra."},
  {t:"Dulje mirovanje",s:["Mir 5, 10, pa 30 sekundi prije nastavka igre.","Nagrađuj disanje, spuštena ramena, pogled prema tebi."],c:"30 sekundi mira između igara",h:"Kraće."},
  {t:"Mir na prostirci",s:["Nakon igre: „Mjesto!” i opuštanje.","Igra opet tek kad je pas opušten."],c:"Iz igre ide na prostirku i opušta se",h:"Vrati se na vježbu Mjesto."}],
 mistakes:["Igra do potpune iscrpljenosti (pas ne nauči gasiti, nego samo ostane bez snage)"],tips:["Završi sesiju u mirnoj fazi"],
 a:[["stand","rope","none","Uzmi!","Kratka igra"],["stand","rope","none","","Umiri igračku"],["down","","none","","Pas se smiri"],["stand","rope","none","Igra!","Mir pokreće novu igru"]]}
);

D.goals.push({id:"donosenje", name:"Donošenje i traženje", skills:["igracka","uzmi","drzi","daj","donesi","donesiformalno","tragdonesi"]});
D.goals.push({id:"igra", name:"Igra kao nagrada i mir", skills:["igracka","natezanje","pusti","prekidac","oblikovanje"]});
(() => { const g = D.groups.retriveri; if (g) g.focus = ["pozdrav","pusti","donesi","drzi","povodac","mjesto"]; })();

/* Programi: uređeni nizovi vještina, korak po korak */
D.programs = [
 {id:"donosenje", name:"Donošenje korak po korak", sub:"Od igre do formalnog donošenja i traženja", weeks:"6–10 tjedana",
  intro:"Dva puta do donošenja. Igra donošenja (dvije igračke) brzo je zabavna i za većinu pasa dovoljna. Formalno donošenje gradi se kao lanac: uzmi, drži, daj, podigni, nosi, i to zasebno, pa se spaja. Lanac je dobar za lomljive predmete, pomoć u kući i traženje.",
  steps:["igracka","pusti","donesi","marker","uzmi","drzi","daj","podigni","nosi","donesiformalno","usmjereno","nadi","tragdonesi"]},
 {id:"igra", name:"Igra kao alat za trening", sub:"Za psa koji ignorira igračke i za psa opsjednutog loptom", weeks:"3–5 tjedana",
  intro:"Igra je nagrada, ali i vježba samokontrole. Psu koji ne mari za igračke prvo gradimo motivaciju. Psu koji je pretjerano „navrnut” na loptu gradimo prekidač: igra počinje i završava tvojim signalom, a mir je ulaznica za novu igru.",
  steps:["igracka","natezanje","pusti","impuls","prekidac","mjesto","hvataj","frizbi"]},
 {id:"oblikovanje", name:"Pas koji misli (oblikovanje)", sub:"Temelji učenja korak po korak", weeks:"2–4 tjedna",
  intro:"Oblikovanje znači pas sam nudi ponašanja, a ti markerom hvataš male korake prema cilju. Kad pas to nauči, svaku novu vještinu uči brže, a donošenje se gradi upravo tako.",
  steps:["marker","kontakt","oblikovanje","dodir","sapa","okret"]}
];

/* Knjige: preporučeno štivo (opis je naš, ne citat) */
D.books = [
 {t:"Fetch It!", a:"Beverley Courtney", why:"Praktična i korak po korak, za obične kućne pse: hvatanje, donošenje kroz igru i formalno, traženje, nagrade, izbor igračaka.", url:"https://beverley-courtney.squarespace.com/fetch-it", for:["donosenje"]},
 {t:"The Clicked Retriever", a:"Lana Mitchell", why:"Sustavno donošenje klikerom bez sile, kroz lanac koraka; podloga za traženje i usmjereno donošenje.", url:"https://www.everand.com/book/388878944/THE-CLICKED-RETRIEVER", for:["donosenje"]},
 {t:"Training the Retrieve (Dogwise)", a:"", why:"Donošenje razbijeno na dijelove (uzmi, drži, daj, podigni, idi, nosi), pozitivnim potkrepljenjem.", url:"https://www.google.com/search?q=Dogwise+%22Training+the+Retrieve%22", for:["donosenje"]},
 {t:"Play Together, Stay Together", a:"Patricia McConnell i Karen London", why:"Kratko o igri kao alatu za trening, i za psa opsjednutog donošenjem i za onoga koji ignorira igračke.", url:"https://www.google.com/search?q=%22Play+Together%2C+Stay+Together%22+McConnell+London", for:["igra"]},
 {t:"Control Unleashed", a:"Leslie McDevitt", why:"Fokus i samokontrola uz uzbuđenje, za energične pse; izvor igre „Pogledaj to” (LAT).", url:"https://www.google.com/search?q=%22Control+Unleashed%22+Leslie+McDevitt", for:["igra","oblikovanje"]},
 {t:"Don't Shoot the Dog", a:"Karen Pryor", why:"Temelji oblikovanja ponašanja: kako se do cilja dolazi malim koracima i kako postaviti razine.", url:"https://www.google.com/search?q=%22Don%27t+Shoot+the+Dog%22+Karen+Pryor", for:["oblikovanje"]}
];

D.articles.push(
 {id:"donosenje", cat:"Donošenje i igra", title:"Donošenje: kroz igru ili formalno", tags:"donošenje donesi fetch retrieve igra lopta formalno lanac",
  body:["Postoje dvije vrste donošenja, i obje su korisne.","## Donošenje kroz igru","Lopta ili igračka leti, pas juri i vraća je jer zna da slijedi novo bacanje. Uči se igrom s dvije iste igračke: kad pas donese prvu, druga postaje zanimljivija. Brzo je i zabavno, ali predmet često završi ispušten pred nogama.","## Formalno donošenje","Lanac malih vještina: uzmi, drži, daj u ruku, podigni s poda, nosi. Svaka se uči zasebno, nagrađivanjem, a zatim se spajaju. Tako pas donosi i stvari koje ga ne zanimaju (ključeve, papuče, mobitel) i daje ih u ruku.","## Pravila za oba načina","- Bez sile: nikad otvaranje usta, štipanje uha ili guranje predmeta","- Kratke sesije, 5–10 ponavljanja","- Završi dok pas još želi","- Ponavljanje bacanja loptice bez kraja može stvoriti opsesiju; ubaci njuškanje i mir","U aplikaciji: Trening → Programi → Donošenje korak po korak."]},
 {id:"igracke", cat:"Donošenje i igra", title:"Izbor igračaka i sigurnost", tags:"igračke lopta štap frizbi sigurnost gušenje",
  body:["- Loptica mora biti veća od grla psa; male loptice mogu zapeti","- Teniske loptice troše zube kod pasa koji ih dugo žvaču; koristi ih za bacanje, ne za žvakanje","- Štapovi se mogu zabiti u usta i grlo: nemoj ih bacati","- Mekani frizbi za pse, ne tvrda plastika","- Igračka za natezanje neka bude dugačka, da zubi budu daleko od ruke","- Rotiraj igračke: ono što je stalno na podu, postaje dosadno","Za pse koji ne vole igru: igračke s poslasticom unutra i igra „plijena” koji bježi po podu."]},
 {id:"igranagrada", cat:"Donošenje i igra", title:"Igra kao nagrada i alat", tags:"igra nagrada natezanje uzbuđenje mir prekidač",
  body:["Igra je jedna od najjačih nagrada, a usput gradi vezu sa psom.","## Kad pas ignorira igračke","- Igračka se kreće dalje od psa, nikad prema njemu","- Kratko i rijetko: igračka nestaje dok je pas još želi","- Kreni od hrane u igrački","## Kad je pas „navrnut” na loptu","- Igra počinje i završava tvojim signalom","- Između igara mir: miran pas pokreće novu igru","- Dodaj njuškanje i mentalni rad, ne samo više bacanja","U aplikaciji: Trening → Programi → Igra kao alat za trening."]},
 {id:"oblikovanje", cat:"Temelji", title:"Oblikovanje: do cilja malim koracima", tags:"oblikovanje shaping razine kriterij marker",
  body:["Oblikovanje znači nagrađivati korake koji vode prema konačnom ponašanju, a ne čekati savršeno ponašanje.","- Podijeli cilj na male korake (razine)","- Mijenjaj samo jedan kriterij odjednom","- Kad pas uspijeva 8 od 10 puta, traži malo više","- Kad ne uspijeva, vrati se korak unatrag bez ljutnje","- Visoka stopa nagrade drži psa u igri","Tako su složene sve razine vještina u ovoj aplikaciji."]},
 {id:"knjige", cat:"Donošenje i igra", title:"Preporučene knjige", tags:"knjige literatura donošenje igra oblikovanje",
  body:["Knjige za dublje učenje, sve s metodama bez sile. Opisi su naši; za cijeli postupak pročitaj knjigu.","## Donošenje","- Fetch It! (Beverley Courtney): praktično za kućne pse, igra i formalno donošenje, hvatanje, traženje","- The Clicked Retriever (Lana Mitchell): sustavno, klikerom, lanac koraka","- Training the Retrieve (Dogwise): uzmi, drži, daj, podigni, idi, nosi","## Igra","- Play Together, Stay Together (Patricia McConnell i Karen London)","- Control Unleashed (Leslie McDevitt): fokus i samokontrola uz uzbuđenje","## Temelji","- Don't Shoot the Dog (Karen Pryor): oblikovanje ponašanja"]}
);

/* poveznice uputa za nove vještine */
(() => { const add = (row) => D.web.push(row) - 1;
  const bat = add(["Battersea: nauči psa držati predmet","https://www.battersea.org.uk/pet-advice/dog-advice/teach-your-dog-hold-item","Korak po korak: držanje i podizanje s poda"]);
  const kpa = add(["Karen Pryor Academy: nauči psa držati","https://karenpryoracademy.com/?p=16650","Držanje klikerom, kao temelj donošenja"]);
  Object.assign(D.webSkill, {uzmi:[bat,kpa], drzi:[bat,kpa], podigni:[bat], oblikovanje:[kpa]});
})();
