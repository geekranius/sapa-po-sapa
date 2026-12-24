/* Vježbe s klikerom: 22 vježbe, tri programa, cilj i članak. Kliker u aplikaciji: clicker.js i views/clicker.js.
   Koraci su vlastiti opis općepoznatih metoda (hvatanje, oblikovanje, meta), bez sile. Prostorne upute za 3D prizor: stage-plan.js. */
D.cats.push("Kliker");

D.skills.push(
{id:"klupoznaj",name:"Upoznaj kliker (i za plašljive pse)",en:"introduce clicker noise sensitive dog",cat:"Kliker",pose:"sit",prop:"",minW:8,diff:1,req:[],
 why:"Klik je kratak i uvijek isti, pa ga pas lako prepozna usred buke i riječi. Prvo provjerimo da mu je zvuk ugodan, a tek onda s njim učimo.",
 gear:"Kliker (u aplikaciji ili pravi), 20 sitnih mekanih poslastica",
 levels:[
  {t:"Odaberi zvuk koji pas voli",s:["U aplikaciji odaberi „Tihi kliker” i stišaj glasnoću na pola.","Klikni jednom, dva metra od psa, i odmah mu baci poslasticu.","Uši gore i pogled prema tebi: super. Trzaj, odmicanje ili spušten rep: uzmi drugi, tiši zvuk."],c:"Pas se nakon klika veselo okrene prema tebi",h:"Stavi mobitel u džep ili pod jastuk da priguši zvuk. Ako se pas i dalje boji, koristi riječ „Da!”."},
  {t:"Klik znači nagrada",s:["Klikni, izbroji „jedan”, pa daj poslasticu.","Ponovi 10 puta, svaki put s drugog mjesta u sobi.","Pas za to ne mora ništa raditi."],c:"Na klik odmah potraži nagradu, 9 od 10 puta",h:"Ukusnija poslastica i mirnija soba. Pet ponavljanja je dovoljno."},
  {t:"Provjera: prekida li klik ono što radi?",s:["Pričekaj da pas mirno njuška po sobi.","Klikni jednom, bez riječi i bez pokreta.","Okrene li se prema tebi, kliker je spreman za prave vježbe."],c:"Okrene se 8 od 10 puta",h:"Vrati se na 10 brzih parova klik i poslastica."}],
 mistakes:["Klik tik uz uho psa","Ruka krene po poslasticu prije klika"],
 tips:["Jedan klik, jedna nagrada: i kad klikneš zabunom","Kliker nije daljinski upravljač: njime ne zovemo psa"],
 a:[["stand","","far","","Prvi klik neka bude tih i s razmaka"],["sit","","none","Klik!","Klikni jednom"],["sit","","nose","","Odmah nagrada"],["sniff","","far","Klik!","Provjera: klik dok njuška"]]},

{id:"kltajming",name:"Vježba za tebe: klik u pravom trenutku",en:"clicker timing game for people",cat:"Kliker",pose:"down",prop:"",minW:8,diff:1,req:[],
 why:"Pas uči ono što je radio u trenutku klika. Pola sekunde kasnije klikneš nešto sasvim drugo. Ovo vježbaš ti, bez psa, i odmah se vidi razlika.",
 gear:"Loptica i kliker. Pas neka bude u drugoj sobi ili neka spava",
 levels:[
  {t:"Klik kad loptica dotakne pod",s:["Ispusti lopticu iz visine struka.","Klikni točno kad dotakne pod, ne poslije.","Zamoli nekoga da sluša čuje li se jedan zvuk ili dva."],c:"8 od 10 puta čuje se samo jedan zvuk",h:"Ispusti lopticu s veće visine da imaš više vremena."},
  {t:"Klik na najvišoj točki",s:["Baci lopticu uvis.","Klikni kad na trenutak stane u zraku.","Tako učiš predvidjeti, a ne kasniti."],c:"8 od 10 točnih",h:"Bacaj sporije i više."},
  {t:"Ruke rade odvojeno",s:["Klikni jednom rukom, pa tek onda drugom uzmi poslasticu i spusti je u šalicu.","Ponovi 10 puta u pola minute.","Ruka s poslasticom miruje sve do klika."],c:"10 poslastica u šalici za 30 sekundi",h:"Uspori i naglas govori: klik, ruka, nagrada."}],
 mistakes:["Vježbaš uz budnog psa: on čuje klik, a nagrade nema"],
 tips:["Dvije minute prije treninga dovoljne su za zagrijavanje","Možeš vježbati i uz film: klik svaki put kad netko trepne"],
 a:[["down","","none","","Pas se odmara, vježbaš ti"],["down","","far","","Ispusti lopticu"],["down","","far","Klik!","Klik točno kad dotakne pod"],["down","","none","","Pa tek onda ruka po nagradu"]]},

{id:"kluhvati",name:"Uhvati dobro ponašanje: 10 klikova na dan",en:"capturing good behavior clicker SMART x 50",cat:"Kliker",pose:"sit",prop:"",minW:8,diff:1,req:["klupoznaj"],
 why:"Pas cijeli dan radi i dobre stvari, samo ih ne primjećujemo jer su tihe. Kad ih klikneš, bit će ih svaki dan sve više.",
 gear:"10 poslastica u zdjelici, izvan dohvata psa",
 levels:[
  {t:"Čekaj i ulovi",s:["Ujutro odbroji 10 poslastica. Ne daješ nikakav znak.","Sjedne, pogleda te ili mirno prođe pokraj cipela: klik i nagrada.","Do večeri zdjelica treba biti prazna."],c:"Svih 10 potrošeno za 10 različitih trenutaka",h:"Kreni s najlakšim: sve četiri šape na podu."},
  {t:"Jedna stvar po izboru",s:["Odaberi ponašanje koje želiš češće, npr. sam sjedne kad staneš.","Tri dana klikni samo to."],c:"Radi to bez znaka barem 5 puta na dan",h:"Odaberi nešto što pas već radi barem dvaput na dan."},
  {t:"Daj mu ime",s:["Kad vidiš da će pas to napraviti, reci riječ trenutak prije.","Napravi: klik i nagrada.","Nakon 20 ponavljanja probaj samo riječ."],c:"Na riječ to napravi 7 od 10 puta",h:"Još nekoliko dana govori riječ točno prije radnje."}],
 mistakes:["Čekaš savršeno ponašanje i na kraju ne klikneš ništa"],
 tips:["Odlično za djecu: svatko od ukućana dobije 5 poslastica na dan","Poslastice oduzmi od dnevnog obroka"],
 a:[["stand","","none","","Radiš svoje i promatraš psa"],["sit","","none","","Pas sam sjedne"],["sit","","none","Klik!","Uhvati taj trenutak"],["sit","","nose","","Priđi i nagradi"]]},

{id:"klmir",name:"Klik za mir: nagradi opuštanje",en:"capturing calmness clicker",cat:"Kliker",pose:"down",prop:"",minW:8,diff:2,req:["klupoznaj"],
 why:"Uzbuđen pas ne može po naredbi biti miran, ali može otkriti da se mir isplati. Tih klik i spora nagrada uče ga da se smiri sam.",
 gear:"Prostirka, tihi zvuk klikera, obične suhe poslastice",
 levels:[
  {t:"Prvi znak opuštanja",s:["Sjedni s knjigom i ne gledaj psa ravno u oči.","Legne li: tihi klik i polako spusti poslasticu među šape.","Ustane li, ništa. Čekaj sljedeću priliku."],c:"Sam legne unutar 3 minute",h:"Vježbaj nakon šetnje i njuškanja, u najdosadnijoj sobi."},
  {t:"Meki znakovi",s:["Sad čekaj više: kuk na stranu, glava na podu, uzdah ili sporo treptanje.","Klikni svaki od tih znakova i mirno nagradi."],c:"Glava na podu 30 sekundi",h:"Zvuk ga razbuđuje? Umjesto klika tiho reci „Lijepo”."},
  {t:"Mir kad se nešto događa",s:["Netko hoda po sobi ili kuha.","Klikni samo kad pas pogleda i opet spusti glavu.","Razmak između nagrada neka polako raste."],c:"5 minuta opušteno uz kretanje u sobi",h:"Manje kretanja i kraće vrijeme."}],
 mistakes:["Bacaš poslasticu daleko, pa pas skoči za njom","Uzbuđena pohvala nakon klika"],
 tips:["Ovo je jedina vježba u kojoj sporije znači bolje"],
 a:[["stand","mat","none","","Sjedni mirno, pas bira što će"],["down","mat","none","Klik!","Legne sam: tihi klik"],["down","mat","floor","","Polako spusti nagradu među šape"],["side","mat","none","","Sve dublje opuštanje"]]},

{id:"klmeta",name:"Šapa na metu",en:"paw target clicker disc",cat:"Kliker",pose:"stand",prop:"",minW:10,diff:1,req:["klupoznaj"],
 why:"Meta je mali okrugli podmetač na podu. Pas uči da tijelom pogađa točno mjesto. Poslije njome pokažeš gdje da stane: na vagu, u auto ili dalje od vrata.",
 gear:"Podmetač ili poklopac koji ne klizi, 10 do 15 cm",
 levels:[
  {t:"Svako zanimanje se računa",s:["Spusti metu na pod i odmakni ruku.","Pogled, njuškanje ili korak prema njoj: klik.","Poslasticu baci korak dalje, da se pas mora vratiti."],c:"Vraća se k meti 8 od 10 puta",h:"Stavi metu ondje kuda pas ionako prolazi."},
  {t:"Samo šapa",s:["Sad čekaj da je dotakne šapom. Njuškanje više ne klikaš.","Kad stane na nju, klikni dok je šapa još dolje."],c:"Šapa na meti 8 od 10 puta",h:"Uzmi veću metu, veličine tanjura."},
  {t:"Pošalji ga na metu",s:["Reci „Meta” i pričekaj. Kreni s pola metra.","Povećavaj za jedan korak kad ide lako.","Premjesti metu u drugu sobu, pa u dvorište."],c:"Ide na metu s 3 metra",h:"Prepolovi udaljenost."}],
 mistakes:["Spuštaš šapu psa rukom na metu"],
 tips:["Na kraju vježbe spremi metu, da ostane posebna"],
 a:[["stand","","none","","Meta je na podu, ti samo gledaš"],["sniff","","none","Klik!","Pokaže zanimanje: klik"],["paw","","none","Klik!","Šapa na meti: klik"],["stand","","nose","","Nagrada, pa ispočetka"]]},

{id:"klstap",name:"Prati štap s metom",en:"target stick training clicker",cat:"Kliker",pose:"walk",prop:"",minW:10,diff:2,req:["klupoznaj"],
 why:"Vrh štapa vodi psa bez povodca i bez poslastice u ruci. Posebno je dobar za male pse (ne moraš se saginjati) i za pse kojima je ruka nad glavom neugodna.",
 gear:"Lagan štap ili kuhača s lopticom na vrhu",
 levels:[
  {t:"Nos na vrh",s:["Pokaži vrh štapa 10 cm od nosa, malo sa strane.","Dodirne ga nosom: klik, nagrada iz druge ruke.","Prije novog pokušaja skloni štap iza leđa."],c:"Dodirne vrh 8 od 10 puta",h:"Boji li se štapa, spusti ga na pod i klikni pogled. Koristi kraći."},
  {t:"Dva koraka za vrhom",s:["Polako pomakni vrh pola metra naprijed.","Klikni dok pas hoda za njim, ne kad stane."],c:"Prati vrh 5 koraka",h:"Pomiči vrh sporije, u visini nosa."},
  {t:"Vodi ga kamo treba",s:["Oko stolca, na prostirku ili na kauč i s njega.","Kad pas zna put, umjesto štapa pokaži rukom."],c:"Prati ga oko dva predmeta",h:"Samo jedan predmet i češći klik."}],
 mistakes:["Guraš vrh prema njušci","Mašeš štapom"],
 tips:["Štap nikad ne služi za prijetnju ni guranje"],
 a:[["stand","","nose","","Pokaži vrh štapa"],["stand","","nose","Klik!","Nos ga dotakne: klik"],["stand","","nose","","Nagrada iz ruke"],["walk","","far","","Pas prati vrh, ti hodaš"]]},

{id:"klvrata",name:"Zatvori vrata nosom",en:"teach dog to close door nose target",cat:"Kliker",pose:"stand",prop:"",minW:16,diff:3,req:["klupoznaj","dodir"],
 why:"Koristan trik koji lijepo pokazuje kako klikerom gradiš cijelu radnju: prvo papirić, pa papirić na vratima, pa pravi pritisak.",
 gear:"Samoljepljivi papirić, lagana vrata ili ormarić",
 levels:[
  {t:"Nos na papirić",s:["Zalijepi papirić na dlan. Dodirne ga nosom: klik.","Zatim ga zalijepi na zid u visini nosa."],c:"Dodirne papirić na zidu 8 od 10 puta",h:"Drži dlan tik uz papirić na zidu."},
  {t:"Papirić na vratima",s:["Zalijepi ga na ormarić otvoren samo 5 cm.","Prvo klikni svaki dodir, a poslije samo one od kojih se vrata pomaknu."],c:"Zatvori ormarić otvoren 5 cm",h:"Podloži krpu da vrata ne lupnu: zvuk zna uplašiti."},
  {t:"Bez papirića, na riječ",s:["Svaki dan otrgni komadić papirića dok ne nestane.","Reci „Zatvori” prije nego što krene.","Otvaraj vrata sve šire."],c:"Zatvori vrata na riječ 7 od 10 puta",h:"Vrati papirić i manji otvor."}],
 mistakes:["Teška vrata ili vrata s oprugom: mogu prikliještiti šapu ili rep"],
 tips:["Ne vježbaj na hladnjaku ni pećnici"],
 a:[["stand","","nose","","Papirić na dlanu"],["stand","","nose","Klik!","Dodirne ga nosom: klik"],["stand","","none","Klik!","Papirić je sada na vratima"],["stand","","nose","","Vrata se zatvore: velika nagrada"]]},

{id:"klkosara",name:"Sam u krevetić (oblikovanje)",en:"free shaping dog bed clicker",cat:"Kliker",pose:"down",prop:"",minW:12,diff:2,req:["klupoznaj"],
 why:"Oblikovanje znači da pas sam smišlja, a ti klikom govoriš „toplo, toplije”. Tako nauči razmišljati i puno bolje pamti.",
 gear:"Krevetić ili deka, 20 sitnih poslastica",
 levels:[
  {t:"Toplo, hladno",s:["Stavi krevetić na novo mjesto i šuti.","Klikni redom: pogled, korak prema njemu, jedna šapa unutra.","Poslasticu baci izvan krevetića, da pas krene ispočetka."],c:"Stavi barem jednu šapu unutra 5 puta",h:"Zastaje li, vrati se na lakši korak, npr. samo pogled."},
  {t:"Sve četiri i lezi",s:["Traži dvije, pa četiri šape.","Kad stoji unutra, pričekaj nekoliko sekundi: mnogi psi sami legnu. Klik!","Sad nagradu daj unutar krevetića."],c:"Sam legne u krevetić 5 puta",h:"Daj 3 nagrade zaredom dok stoji unutra, pa opet čekaj."},
  {t:"Ime i udaljenost",s:["Reci „Krevetić” kad već ide prema njemu.","Šalji ga s 1, 2, pa 4 metra."],c:"S 4 metra ode i legne",h:"Stani bliže i nagradi samo dolazak."}],
 mistakes:["Mamiš, pokazuješ ili zoveš: tada ne razmišlja pas, nego ti","Prelaziš na teži korak nakon samo jednog uspjeha"],
 tips:["Klikneš li 3 puta isti korak, sljedeći put traži malo više","Dvije minute su dosta: razmišljanje umara"],
 a:[["stand","","none","","Krevetić je tu, ti šutiš"],["stand","","none","Klik!","Korak prema njemu: klik"],["stand","","none","Klik!","Sve šape unutra: klik"],["down","","floor","","Legne sam: nagrada unutra"]]},

{id:"klotirac",name:"Obriši šape o otirač",en:"teach dog to wipe paws on mat",cat:"Kliker",pose:"paw",prop:"",minW:14,diff:2,req:["klmeta"],
 why:"Kišni dan, blatne šape i trik koji stvarno pomaže. Klikerom ćeš uhvatiti pokret grebanja, koji je prekratak za riječi.",
 gear:"Hrapav otirač, ručnik, poslastice",
 levels:[
  {t:"Kopaj po ručniku",s:["Stavi poslasticu ispod ruba ručnika na otiraču.","Povuče li šapom, klikni pokret i nagradi."],c:"Zagrebe šapom 8 od 10 puta",h:"Neka poslastica malo viri, da pas vidi što traži."},
  {t:"Bez poslastice ispod",s:["Ručnik je prazan. Čekaj i klikni prvi pokret šape.","Zatim traži dva, pa tri poteza."],c:"Tri poteza zaredom",h:"Jednom opet sakrij poslasticu, pa nastavi bez nje."},
  {t:"Na otiraču, na riječ",s:["Presavij ručnik da bude sve manji, pa ga makni.","Reci „Obriši” i klikni nekoliko poteza.","Vježbaj svaki put kad ulazite u kuću."],c:"Obriše šape na riječ 7 od 10 puta",h:"Vrati ručnik na nekoliko dana."}],
 mistakes:["Predugo grebanje po tvrdom otiraču: jastučići se troše"],
 tips:["Samo na otiraču! Nemoj klikati grebanje po tepihu ili vratima"],
 a:[["sniff","","none","","Poslastica je ispod ručnika"],["paw","","none","Klik!","Šapa zagrebe: klik"],["stand","","nose","","Nagradi"],["paw","","none","Obriši","Na otiraču, na riječ"]]},

{id:"klglava",name:"Reci „ne” (okreni glavu)",en:"teach dog to shake head no clicker",cat:"Kliker",pose:"sit",prop:"",minW:12,diff:2,req:["klupoznaj"],
 why:"Smiješan trik iz jednog malog pokreta. Bez klikera bi ga bilo teško označiti, jer traje kraće od riječi „bravo”.",
 gear:"Poslastice, papirnata maramica",
 levels:[
  {t:"Pogled u stranu",s:["Pas sjedi ispred tebe. Drži šake mirno na prsima.","Okrene li glavu, i samo malo, klik.","Nagradu daj ravno ispred njega."],c:"Okrene glavu 8 od 10 puta",h:"Tiho šušni maramicom sa strane i klikni pogled."},
  {t:"Druga strana",s:["Klikni samo okret na drugu stranu.","Zatim čekaj lijevo pa desno, i tek onda klik."],c:"Lijevo i desno zaredom 5 puta",h:"Klikaj jednu pa drugu stranu zasebno."},
  {t:"Pitanje za publiku",s:["Prije pokreta postavi pitanje: „Jesi li ti pojeo kolač?”","Isto pitanje, isti ton, pa klik za oba okreta."],c:"Odgovara na pitanje 7 od 10 puta",h:"Vježbaj bez publike i kraće pitanje."}],
 mistakes:["Puhanje u uho ili njušku da se pas okrene: to mu je neugodno"],
 tips:["Trese li pas glavom sam od sebe i često, provjerite uši kod veterinara"],
 a:[["sit","","none","","Sjedi ispred tebe, ti miruješ"],["sit","","none","Klik!","Okrene glavu: klik"],["sit","","nose","","Nagrada ravno ispred"],["sit","","none","Jesi li to ti?","Pitanje postaje znak"]]},

{id:"klstraznje",name:"Stražnje šape na stepenicu",en:"rear end awareness clicker hind paws platform",cat:"Kliker",pose:"stand",prop:"",minW:20,diff:3,req:["platforma"],
 why:"Većina pasa ne zna gdje su im stražnje noge. Ova vježba gradi ravnotežu i mišiće koji čuvaju kukove i koljena.",
 gear:"Čvrsta niska platforma, 5 do 10 cm, protuklizna",
 levels:[
  {t:"Prijeđi preko",s:["Pusti psa da polako prijeđe preko platforme.","Klikni točno kad stražnja šapa stane na nju.","Nagradi ga dok stoji."],c:"Klikneš stražnju šapu 8 od 10 prelazaka",h:"Širi i niži predmet, npr. debela knjiga u ručniku."},
  {t:"Stani na njoj",s:["Uspori ga poslasticom dok prednje šape silaze.","Obje stražnje gore, prednje na podu: klik i 3 male nagrade."],c:"Ostane 5 sekundi",h:"Klikni i jednu stražnju šapu."},
  {t:"Unatrag na platformu",s:["Pas stoji ispred platforme, leđima prema njoj.","Zatraži jedan korak unatrag. Šapa dotakne rub: klik."],c:"Popne obje stražnje šape unatrag 5 puta",h:"Kreni s tanke prostirke umjesto platforme."}],
 mistakes:["Podizanje nogu psa rukama","Visok ili klimav predmet"],
 tips:["Kod bolnih zglobova, šepanja ili oporavka prvo pitaj veterinara"],
 a:[["stand","","none","","Niska, čvrsta platforma"],["walk","","side","","Polako prijeđite preko nje"],["stand","","none","Klik!","Stražnje šape gore: klik"],["stand","","nose","","Nagradi dok stoji"]]},

{id:"kligracke",name:"Imena igračaka",en:"teach dog names of toys discrimination clicker",cat:"Kliker",pose:"sniff",prop:"",minW:20,diff:3,req:["klupoznaj","dodir"],
 why:"Pas može naučiti da svaka igračka ima ime. To je izvrsna zabava za kišu, starijeg psa ili oporavak, kad ne smije trčati.",
 gear:"Dvije sasvim različite igračke, npr. loptica i medo",
 levels:[
  {t:"Prva igračka",s:["Na podu je samo loptica. Dodirne je nosom: klik.","Kad ide sigurno, reci „Loptica” trenutak prije dodira."],c:"Na riječ dodirne lopticu 9 od 10 puta",h:"Drži lopticu u ruci, pa je polako spuštaj."},
  {t:"Loptica i nešto dosadno",s:["Dodaj predmet bez imena, npr. kutijicu.","Klikaj samo točan izbor. Pogriješi li, ne govori ništa i probaj ponovno.","Mijenjaj im mjesta."],c:"Točno 8 od 10 puta",h:"Dosadni predmet odmakni metar dalje."},
  {t:"Dvije igračke, dva imena",s:["Medu nauči zasebno, isto kao lopticu.","Zatim su na podu obje: „Loptica!”, pa „Medo!”"],c:"Točno 8 od 10 bez pomoći",h:"Dvaput zaredom pitaj isto, pa tek onda promijeni."}],
 mistakes:["Gledaš u pravu igračku: pas čita tvoje oči"],
 tips:["Koristi kratka imena koja ne zvuče slično","Pet minuta ovoga umara kao dobra šetnja"],
 a:[["sit","","far","","Dvije različite igračke"],["sit","","far","Loptica!","Reci ime i miruj"],["sniff","","none","Klik!","Točan izbor: klik"],["stand","","nose","","Nagrada kod tebe"]]},

{id:"klzvuk",name:"Čudan zvuk? Klik!",en:"counterconditioning noises vacuum blender clicker dog",cat:"Kliker",pose:"stand",prop:"",minW:8,diff:2,req:["klupoznaj"],
 why:"Usisavač, mikser, grmljavina s mobitela: kad svaki tihi čudan zvuk najavi nešto fino, pas ga prestaje shvaćati ozbiljno.",
 gear:"Snimka zvuka na drugom uređaju, jako dobre poslastice",
 levels:[
  {t:"Jedva čujno",s:["Pusti snimku toliko tiho da pas samo mrdne uhom.","Čim čuje zvuk: klik, pa poslastica. Ne čekaj nikakvo ponašanje.","Ugasi zvuk i poslastica prestaje."],c:"Na zvuk veselo pogleda prema tebi",h:"Ne jede li poslasticu, zvuk je preglasan. Stišaj ga ili idi u drugu sobu."},
  {t:"Malo glasnije",s:["Pojačaj za jedan stupanj, ne više.","Mijenjaj mjesto uređaja i duljinu zvuka."],c:"Opušteno tijelo na 3 jačine",h:"Vrati se na zadnju jačinu na kojoj je jeo i mahao repom."},
  {t:"Pravi uređaj",s:["Usisavač stoji ugašen: klik za pogled.","Netko ga nakratko upali u drugoj sobi: klik i nagrada.","Tek na kraju neka radi bliže."],c:"Jede i miran je dok usisavač radi u susjednoj sobi",h:"Vrata zatvori, a uređaj neka radi samo sekundu."}],
 mistakes:["„Mora se naviknuti”: glasan zvuk odjednom samo pojača strah","Poslastica stigne prije zvuka"],
 tips:["Boji li se pas samog klika, koristi riječ umjesto njega","Panika, drhtanje ili bijeg: potraži veterinara za ponašanje"],
 a:[["stand","","none","Bzzz","Jako tih, čudan zvuk"],["stand","","none","Klik!","Pas ga čuje: klik"],["stand","","nose","","Odmah nešto fino"],["sit","","none","","Zvuk postaje dosadan"]]},

{id:"klkoraci",name:"Jedan, dva, tri, klik (labav povodac)",en:"300 peck loose leash walking clicker",cat:"Kliker",pose:"walk",prop:"",minW:14,diff:2,req:["klupoznaj"],
 why:"Umjesto borbe na kraju povodca brojite korake. Pas zna da se pokraj tebe uvijek nešto događa, a ti točno znaš kad nagraditi.",
 gear:"Ham, povodac od 2 metra, 30 sitnih poslastica",
 levels:[
  {t:"Jedan korak",s:["Stani na mirno mjesto. Korak s labavim povodcem: klik.","Nagradu daj uz svoju nogu.","Zatim dva koraka, pa tri."],c:"10 koraka s labavim povodcem",h:"Vježbaj u hodniku ili dvorištu."},
  {t:"Brojalica",s:["Broji korake naglas. Klik na 5, 10, 15 i tako dalje.","Zategne li se povodac, stani, pričekaj i kreni opet od 1."],c:"Dođete do 30 bez zatezanja",h:"Klikni na svaki treći korak."},
  {t:"Život umjesto poslastice",s:["Nakon 20 dobrih koraka: klik, pa „Idi njuškaj!”","Izmjenjuj hranu i njuškanje."],c:"5 minuta šetnje s većinom labavim povodcem",h:"Prvo 10 minuta slobodnog njuškanja, pa tek onda brojanje."}],
 mistakes:["Klikneš dok pas već vuče","Trzaš povodac da ga vratiš"],
 tips:["Kliker okidaj tipkom ili slušalicama, a mobitel ostaje u džepu"],
 a:[["stand","leash","side","","Krećemo: povodac je labav"],["walk","leash","side","1, 2, 3","Broji korake"],["walk","leash","side","Klik!","Povodac je labav: klik"],["stand","leash","nose","","Nagrada uz tvoju nogu"]]},

{id:"klgolub",name:"Golub, mačka, vjeverica: pogledaj pa se odvrati",en:"engage disengage game clicker prey",cat:"Kliker",pose:"stand",prop:"",minW:16,diff:3,req:["klupoznaj","ime"],
 why:"Pas ne mora prestati voljeti golubove. Dovoljno je da zna: vidim ga, okrenem se tebi i to se isplati.",
 gear:"Ham, povodac, najbolje poslastice koje imaš",
 levels:[
  {t:"Klik za pogled",s:["Stani tako daleko da pas može gledati, a da ne vuče.","Pogleda goluba: klik. Čuje klik i okrene se po nagradu.","Ponovi 5 puta, pa se odmaknite."],c:"Na klik se odmah okrene 8 od 10 puta",h:"Ako ne čuje klik, preblizu ste. Udvostruči razmak."},
  {t:"Klik za odvraćanje",s:["Sad šuti i čekaj do 5 sekundi.","Kad se sam okrene od goluba prema tebi: klik i 3 nagrade zaredom."],c:"Sam se okrene 8 od 10 puta",h:"Ne okrene li se u 5 sekundi, klikni pogled kao prije i odmaknite se."},
  {t:"Bliže i u hodu",s:["Približite se za nekoliko koraka, ne ravno prema životinji.","Vježbaj i u prolazu. Kao nagradu koristi i trčanje s tobom u suprotnom smjeru."],c:"Prođete na 10 metara s labavim povodcem",h:"Vrati se na veći razmak."}],
 mistakes:["Skraćuješ povodac čim ugledaš mačku","Puštaš psa da juri „samo jednom”"],
 tips:["Lovački nagon je jak: uz cestu uvijek povodac"],
 a:[["stand","leash","side","","Golub je daleko, pas ga gleda"],["stand","leash","side","Klik!","Prvo klikni sam pogled"],["sit","leash","side","Klik!","Poslije: klik kad se okrene tebi"],["sit","leash","nose","","Nagrada kod tebe"]]},

{id:"klstetoskop",name:"Igra veterinara: stetoskop i šprica",en:"cooperative care vet injection stethoscope clicker",cat:"Kliker",pose:"stand",prop:"",minW:10,diff:2,req:["klupoznaj","rukovanje"],
 why:"Kod veterinara je sve novo odjednom. Kad pas kod kuće nauči da hladan dodir na prsima znači klik i nagradu, pravi pregled je već poznata igra.",
 gear:"Žlica ili poklopac, šprica bez igle, vata, prostirka",
 levels:[
  {t:"Vidi pa nagrada",s:["Pas stoji na prostirci. Pokaži žlicu s razmaka: klik i nagrada.","Približuj je korak po korak, uvijek uz klik.","Odmakne li se, i ti se odmakni."],c:"Mirno stoji dok je žlica 5 cm od prsa",h:"Vrati se na razmak na kojem je opušten."},
  {t:"Hladan dodir",s:["Prisloni žlicu na prsa jednu sekundu: klik i nagrada.","Zatim 3, pa 5 sekundi. Klik je uvijek na kraju dodira."],c:"5 sekundi mirnog dodira",h:"Prvo ugrij žlicu u ruci."},
  {t:"Šprica bez igle",s:["Lagano primi nabor kože na vratu, kao kod cijepljenja: klik.","Dotakni nabor vatom, pa vrhom šprice bez igle: klik i velika nagrada."],c:"Mirno prihvati cijeli niz 5 puta",h:"Radi samo jedan korak po danu."}],
 mistakes:["Držiš psa da se ne makne","Vježbaš prvi put dan prije pregleda"],
 tips:["Pitaj ambulantu smijete li svratiti samo po poslasticu, bez pregleda","Ne koristi pravu iglu"],
 a:[["stand","","low","","Pokaži „stetoskop” izdaleka"],["stand","","chest","Klik!","Kratak dodir na prsima: klik"],["stand","","nose","","Nagrada"],["stand","","chest","","Dodir na vratu, kao kod cijepljenja"]]},

{id:"kltableta",name:"Tableta bez borbe: tri zalogaja",en:"give dog a pill trick clicker",cat:"Kliker",pose:"sit",prop:"",minW:10,diff:1,req:["klupoznaj"],
 why:"Kad pas uvježba igru „tri zalogaja zaredom”, tableta u drugom zalogaju prođe nezapaženo, jer već čeka treći.",
 gear:"Mekana hrana koja se da oblikovati (npr. pašteta za pse ili komadić kuhane piletine)",
 levels:[
  {t:"Tri prazne kuglice",s:["Napravi tri male jednake kuglice od mekane hrane.","Klik, prva. Klik, druga. Klik, treća. Brzo jedna za drugom."],c:"Proguta sve tri bez žvakanja i pregledavanja",h:"Manje kuglice i ukusnija hrana."},
  {t:"Pokaži sljedeću",s:["Dok uzima drugu, treća je već pred nosom.","Igraj to jednom na dan, i kad pas nije bolestan."],c:"Pogledom već traži treću",h:"Smanji razmak između zalogaja na jednu sekundu."},
  {t:"Prava tableta",s:["Prva je prazna, u drugoj je tableta, treća je prazna.","Provjeri je li tableta progutana.","Sljedećih dana opet igraj samo s praznima."],c:"Proguta tabletu u nizu",h:"Pitaj veterinara postoji li ukusna tableta ili tekući oblik."}],
 mistakes:["Lomiš ili drobiš tabletu bez pitanja: neke se ne smiju","Skrivaš lijek u punu zdjelu, pa ne znaš je li pojeden"],
 tips:["Lijek samo po uputi veterinara. Pitaj i smije li se dati s hranom"],
 a:[["sit","","nose","","Prvi zalogaj, bez tablete"],["sit","","none","Klik!","Klik najavi sljedeći"],["sit","","nose","","U drugom je tableta"],["sit","","nose","","Treći stiže odmah"]]},

{id:"klvaga",name:"Stani na vagu",en:"teach dog to stand on scale clicker",cat:"Kliker",pose:"stand",prop:"",minW:10,diff:2,req:["klupoznaj"],
 why:"Vaga se malo miče i čudno zvuči, pa psi skaču s nje. Ako je uvježbate, vaganje traje pet sekundi, i kod kuće i u ambulanti.",
 gear:"Kućna ili pseća vaga, protuklizna podloga",
 levels:[
  {t:"Vaga je samo podloga",s:["Stavi ugašenu vagu na tepih i na nju protukliznu podlogu.","Klikni: pogled, jedna šapa, dvije šape."],c:"Sam stavi dvije šape",h:"Vježbaj prvo na dasci ili debeloj knjizi."},
  {t:"Sve četiri",s:["Vodi ga ravno preko vage i klikni kad su sve četiri gore.","Daj 3 nagrade zaredom dok stoji."],c:"Stoji 3 sekunde",h:"Stavi vagu uza zid da ima manje izbora za silazak."},
  {t:"Mir za broj",s:["Upali vagu. Čekaj da se broj umiri, pa klik.","Upiši težinu u aplikaciju: Hrana i težina."],c:"Mirno stoji 5 sekundi",h:"Klikni ranije, pa polako produžuj."}],
 mistakes:["Podižeš i spuštaš psa na vagu"],
 tips:["Mali pas: izvaži sebe s njim, pa sebe bez njega","U ambulanti traži vagu i kad niste na pregledu"],
 a:[["stand","","none","","Ugašena vaga na podu"],["stand","","none","","Prednje šape gore"],["stand","","none","Klik!","Sve četiri gore: klik"],["stand","","nose","","Nagradi dok stoji"]]},

{id:"klgluh",name:"Gluh ili nagluh pas: palac umjesto klika",en:"deaf dog visual marker thumbs up",cat:"Kliker",pose:"sit",prop:"",minW:8,diff:2,req:[],
 why:"Marker ne mora biti zvuk. Vidljiv znak rukom radi potpuno isto, a dobar je i za starijeg psa koji slabije čuje.",
 gear:"Poslastice, dobro osvijetljena soba",
 levels:[
  {t:"Palac znači nagrada",s:["Pas te gleda. Podigni palac jasno ispred prsa.","Odmah poslastica. Ponovi 10 puta."],c:"Na palac se razveseli i gleda prema nagradi",h:"Veći, sporiji pokret i svjetla pozadina iza tebe."},
  {t:"Javi mi se pogledom",s:["Pas sam pogleda prema tebi: palac i nagrada.","Ovo je najvažnija navika, jer ga ne možeš dozvati glasom."],c:"Pogleda te sam 10 puta u 5 minuta",h:"Lagano mahni rukom na rubu njegova vidnog polja, pa nagradi pogled."},
  {t:"Prvi znak rukom",s:["Pokaži znak za sjedi. Sjedne: palac i nagrada.","Svi ukućani koriste iste znakove."],c:"Sjedne na znak 8 od 10 puta",h:"Prvih nekoliko puta pomozi poslasticom iznad nosa."}],
 mistakes:["Budiš psa dodirom iznenada: prvo neka osjeti tvoj miris ili lagan korak po podu"],
 tips:["Vani uvijek na povodcu ili u ograđenom prostoru","Pas odjednom slabije čuje? Prvo veterinar"],
 a:[["sit","","none","","Pas te gleda"],["sit","","none","👍","Palac gore umjesto klika"],["sit","","nose","","Odmah nagrada"],["sit","","up","","Zatim nauči znakove rukom"]]},

{id:"kldva",name:"Dva psa, jedan kliker",en:"clicker training two dogs multi dog household",cat:"Kliker",pose:"sit",prop:"",minW:14,diff:3,req:["klupoznaj","mjesto"],
 why:"Klik čuju oba psa, pa se drugi pita: jesam li to bio ja? Ovako svaki zna kad je na redu, a čekanje postaje isplativo.",
 gear:"Dvije prostirke, dvije zdjelice poslastica, ogradica ili pomagač",
 levels:[
  {t:"Svaki zasebno",s:["Jedan pas uči, drugi je iza ogradice sa žvakalicom.","Nakon dvije minute zamijeni ih."],c:"Obojica mirno čekaju 2 minute",h:"Drugi pas u drugoj sobi."},
  {t:"Ime prije vježbe",s:["Obojica su na prostirkama. Reci ime psa koji radi.","Klikni njega. Zatim nagradi OBOJICU: jednog za rad, drugog za čekanje."],c:"Drugi pas ostaje na prostirci 5 klikova",h:"Prvo nagradi onoga koji čeka."},
  {t:"Brza izmjena",s:["Tri klika za prvog, pa tri za drugog.","Drugom psu daj svoj zvuk, npr. riječ „Da!”."],c:"5 izmjena bez guranja",h:"Razmakni prostirke na dva metra."}],
 mistakes:["Bacaš poslastice između pasa"],
 tips:["Ukoči li se neki pas ili zareži oko hrane, vježbajte odvojeno i potraži trenera koji radi bez sile"],
 a:[["sit","","none","","Svaki pas ima svoju prostirku"],["sit","","none","Rex!","Reci ime psa koji je na redu"],["paw","","none","Klik!","Klik za psa koji radi"],["sit","","nose","","Nagrada za obojicu"]]},

{id:"klne",name:"DA i NE: probaj ponovno, bez kazne",en:"no reward marker gentle try again",cat:"Kliker",pose:"stand",prop:"",minW:16,diff:3,req:["klupoznaj","kluhvati"],
 why:"DA kaže: to je to, nagrada stiže. NE mirno kaže: ovaj put bez nagrade, probaj ponovno. Radi samo kod vježbi koje pas već zna.",
 gear:"Kliker s uključenim NE, poslastice, vježba koju pas već zna",
 levels:[
  {t:"Što znači NE",s:["Drži poslasticu u zatvorenoj šaci. Pas je gura njuškom: jedan tihi NE i mirno čekaj.","Čim odmakne njušku: DA i nagrada iz druge ruke."],c:"Na NE se sam odmakne 8 od 10 puta",h:"Budi tiši i čekaj dulje. Čim se pas na trenutak smiri: DA."},
  {t:"Odmah nova prilika",s:["Zatraži poznatu vježbu, npr. sjedi. Pogriješi li pas, jedan NE i dvije sekunde tišine.","Zatraži opet, malo lakše. Uspije: DA i nagrada."],c:"Nakon NE idući pokušaj uspije 8 od 10 puta",h:"Dva NE zaredom znače da je preteško. Olakšaj i završi s DA."},
  {t:"U svakodnevici",s:["Pas krene prema tvom tanjuru na stolu: jedan NE.","Zastane ili te pogleda: DA i nagrada daleko od stola."],c:"Zastane na prvi NE 8 od 10 puta",h:"Makni ono što ga mami dalje i vježbaj s manje zanimljivim stvarima."}],
 mistakes:["NE dok pas uči nešto novo: tada greške samo prešuti","Više NE zaredom ili ljutit glas"],
 tips:["Na svaki NE neka dođe barem pet DA","Spusti li pas uši, liže njušku ili odlazi, isključi NE i radi samo s DA","Opasnost na cesti nije trenutak za NE: tada zovi psa i drži povodac"],
 a:[["stand","","far","Sjedi","Zatraži vježbu koju pas već zna"],["stand","","far","NE","Pogriješi? Jedan miran NE"],["sit","","none","DA!","Novi pokušaj uspije: DA"],["sit","","nose","","Nakon DA uvijek nagrada"]]},

{id:"klkraj",name:"Od klika do riječi: kako ugasiti kliker",en:"fade the clicker variable reinforcement",cat:"Kliker",pose:"sit",prop:"",minW:12,diff:2,req:["kluhvati"],
 why:"Kliker je alat za učenje, a ne za cijeli život. Kad pas nešto zna, klik više ne treba, ali nagrade i dalje povremeno stižu.",
 gear:"Vježba koju pas već zna, poslastice, igračka",
 levels:[
  {t:"Znak je spreman?",s:["Odaberi jednu poznatu vježbu, npr. sjedi.","Zatraži je 10 puta na tri različita mjesta i klikni svaku točnu."],c:"Točno 9 od 10 na svakom mjestu",h:"Još je rano. Nastavi s klikom na mjestu gdje ide slabije."},
  {t:"Pohvala umjesto klika",s:["Umjesto klika reci „Bravo” i daj nagradu.","Kliker ostavi za nove i teže stvari."],c:"Radi jednako dobro bez klika",h:"Izmjenjuj: jednom klik, jednom „Bravo”."},
  {t:"Iznenađenja",s:["Nagradi svaki drugi, pa svaki treći put, bez pravilnog reda.","Najbolje izvedbe nagradi najviše: igrom, trčanjem ili s 3 poslastice."],c:"10 ponavljanja uz 4 nagrade, jednako rado",h:"Nagrađuj češće. Prebrzo si smanjio broj nagrada."}],
 mistakes:["Klikneš, a nagradu preskočiš: klik uvijek znači nagradu","Potpuno prestaneš nagrađivati"],
 tips:["Naučeno ponašanje je kao račun: povremeno uplati nagradu"],
 a:[["stand","","far","Sjedi","Pas zna što riječ znači"],["sit","","far","Bravo","Pohvala umjesto klika"],["sit","","nose","","Ponekad poslastica"],["stand","rope","none","","Ponekad igra"]]}
);

D.goals.push({id:"kliker",name:"Učenje klikerom",skills:["klupoznaj","kluhvati","klmeta","klkosara","klstap","klmir"]});

D.programs.unshift(
 {id:"kliker",name:"Kliker od nule",sub:"Prvi klik, dobar tajming i učenje kroz razmišljanje",weeks:"3–5 tjedana",intro:"Dvije do tri minute, dvaput na dan. Prvo pas upozna zvuk, zatim ti uvježbaš tajming, a onda klikom gradite nova ponašanja bez guranja i mamljenja.",steps:["klupoznaj","kltajming","kluhvati","klmeta","klstap","klmir","klkosara","klne","klkraj"]},
 {id:"klikzivot",name:"Kliker u stvarnom životu",sub:"Zvukovi, šetnja, golubovi, veterinar i tablete",weeks:"4–8 tjedana",intro:"Odaberi situaciju koja vas muči i kreni od nje, redoslijed nije važan. Uvijek radite na razmaku i jačini na kojima pas još mirno jede.",steps:["klupoznaj","klzvuk","klkoraci","klgolub","klvaga","klstetoskop","kltableta","kldva"]},
 {id:"kliktrik",name:"Kliker trikovi",sub:"Pet trikova za kišne dane",weeks:"3–6 tjedana",intro:"Trikovi od sitnih pokreta koje je bez klikera teško uhvatiti. Radi samo jedan trik u isto vrijeme i završi dok je pas još željan igre.",steps:["klmeta","klglava","klotirac","kligracke","klvrata","klstraznje"]}
);

D.articles.push({id:"kliker", cat:"Temelji", title:"Kliker: kako radi i kako ga koristiti", tags:"kliker klikner clicker marker klik click zvuk sound tajming timing pravila rules zaključan mobitel locked phone",
 body:[
  "Kliker je mali predmet koji uvijek proizvodi isti kratak zvuk. Psu taj zvuk kaže: baš to je bilo dobro, nagrada stiže. Kao da fotografiraš trenutak.",
  "## Pravila",
  "- Jedan klik, jedna nagrada. I kad klikneš zabunom.",
  "- Klikni dok pas to radi, a ne kad završi.",
  "- Prvo klik, pa tek onda ruka po poslasticu.",
  "- Klikni samo jednom. Posebno dobar pokušaj nagradi s više poslastica, a ne s više klikova.",
  "- Klikom ne zoveš psa i ne privlačiš pažnju.",
  "- Smije li pas nakon klika prestati s vježbom? Da. Klik je kraj tog pokušaja.",
  "- Radi kratko, 2 do 3 minute, i završi dok ide dobro.",
  "## Tri načina rada",
  "- Hvatanje: klikneš nešto što pas sam napravi, npr. legne.",
  "- Oblikovanje: klikaš sve bolje pokušaje, korak po korak, do cilja.",
  "- Meta: pas nosom ili šapom dotakne predmet koji ga vodi kamo treba.",
  "## DA i NE",
  "Uz glavni kliker možeš uključiti i drugi, za NE. DA uvijek znači nagradu. NE znači samo „ovaj put bez nagrade, probaj ponovno”.",
  "U jednom manjem istraživanju s 27 pasa novu su vježbu bolje naučili psi kojima su greške prešućene nego oni koji su čuli i zvuk za pogrešku. Zato NE čuvaj za ono što pas već zna.",
  "Psi kratke i visoke zvukove lakše shvaćaju kao poticaj, a duge i duboke kao „ne”. Zato je za DA dobar viši, a za NE dublji i tiši zvuk.",
  "## Koji zvuk odabrati",
  "Visoki i prodorni zvukovi jače bude pažnju i dobri su vani ili uz buku. Isprobaj ih prvo tiho. Uzbudi li se pas previše, uzmi mekši zvuk.",
  "Kreni od klasičnog klika na pola glasnoće. Trgne li se pas, odaberi „Tihi kliker” ili „Coktanje”. Kad odabereš zvuk, drži se njega: pas uči baš taj zvuk.",
  "Neki psi ne vole nijedan klik. Tada je riječ „Da!” jednako dobar izbor, a za gluhe pse palac gore.",
  "## Kliker u aplikaciji",
  "Otvori Trening → Kliker. Uključi kliker iznad aplikacije pa ga povuci kamo ti paše. Ondje je i način rada za zaključan mobitel.",
  "Izvori: Karen Pryor Clicker Training, VCA Animal Hospitals i PDSA; o znaku NE i visini zvuka: S. Coren, Psychology Today."]});

/* riječi za pretragu (hrvatski i engleski; ne prikazuju se) i mjesto: k = kod kuće, v = vani */
Object.assign(D.skillTags, {
 klupoznaj:"klikner clicker početak punjenje charge start boji se klika scared of click tihi zvuk quiet",
 kltajming:"klikner clicker vlasnik timing trenutak loptica owner practice ball",
 kluhvati:"klikner clicker hvatanje capturing dnevno svaki dan daily djeca kids",
 klmir:"klikner clicker miran hiperaktivan opusti smiri calm settle relax hyper",
 klmeta:"klikner clicker meta target podmetač coaster disk disc",
 klstap:"klikner clicker štap meta target stick mali pas small dog",
 klvrata:"klikner clicker ormar ladica door cupboard drawer pomoć u kući assistance",
 klkosara:"klikner clicker oblikovanje shaping krevet košara bed basket spavanje sleep",
 klotirac:"klikner clicker blato kiša mud rain prljave šape dirty otirač doormat",
 klglava:"klikner clicker trik ne shake head smiješno funny",
 klstraznje:"klikner clicker ravnoteža kukovi koordinacija balance hips rear hind stražnje noge fitness",
 kligracke:"klikner clicker loptica medo ime riječi kiša starost rain senior words names",
 klzvuk:"klikner clicker usisavač mikser grmljavina petarde strah buka vacuum blender thunder noise fear",
 klkoraci:"klikner clicker vuče povodac hodanje šetnja pulls lead leash walk steps",
 klgolub:"klikner clicker mačka ptica vjeverica lov nagon juri cat bird squirrel prey chase",
 klstetoskop:"klikner clicker veterinar cijepljenje igla injekcija vet vaccine needle injection exam",
 kltableta:"klikner clicker lijek lijekovi pilula tablete medicine pill tablet",
 klvaga:"klikner clicker vaganje težina kilaža weight weigh scale",
 klgluh:"klikner clicker gluh nagluh sluh senior deaf hearing thumb sign",
 kldva:"klikner clicker dva psa drugi pas čopor two dogs second dog multi",
 klne:"klikner clicker da ne krivo greška pogreška ispravi yes no wrong mistake try again marker stop",
 klkraj:"klikner clicker prestati bez poslastica fade treats stop kraj"});
D.skillPlace.k += " klupoznaj kltajming kluhvati klmir klmeta klstap klvrata klkosara klotirac klglava klstraznje kligracke klzvuk klstetoskop kltableta klvaga klgluh kldva klne klkraj";
D.skillPlace.v += " kluhvati kltajming klmeta klstap klkoraci klgolub klkraj klgluh";
D.webSkill.klupoznaj = D.webSkill.kluhvati = [2, 3];

/* postojeći planovi za probleme */
Object.entries({strah: ["klzvuk"], povlaci: ["klkoraci"], bijeg: ["klgolub"]}).forEach(([id, add]) => { const p = D.problems.find(x => x.id === id); if (p) add.forEach(s => { if (!p.plan.includes(s)) p.plan.push(s); }); });
