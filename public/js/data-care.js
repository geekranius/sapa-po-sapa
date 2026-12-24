/* Higijena i njega psa (#higijena): 25 vodiča po dijelovima tijela. Koraci (a) su kao u vježbama: [poza, rekvizit, položaj ruke, riječ, opis];
   o = gesta i položaj ruke za 2D crtež, prostorne upute za 3D prizor su u stage-care.js, crteži presjeka (viz2) u care-art.js.
   Tekst je vlastiti opis prema navedenim izvorima (web). Samo njega bez sile; lijekove i zahvate određuje veterinar. */
D.careAreas = [{"id":"osnove","name":"Prvo ovo"},{"id":"glava","name":"Glava"},{"id":"tijelo","name":"Tijelo i dlaka"},{"id":"sape","name":"Šape i nokti"},{"id":"straga","name":"Stražnji dio"},{"id":"priroda","name":"Paraziti i priroda"},{"id":"oprema","name":"Oprema"},{"id":"posebni","name":"Štene i stariji pas"}];
D.care = [
{id:"hpregled",area:"osnove",name:"Pregled od njuške do repa",en:"dog health check at home nose to tail",pose:"stand",prop:"",days:7,min:5,viz2:"",
 why:"Pet minuta tjedno i znaš kako tvoj pas izgleda kad je zdrav. Tako promjenu primijetiš na vrijeme, dok je još mala.",
 gear:"Dobro svjetlo, neklizajuća podloga, poslastice",
 a:[["stand","","shoulder","","Kreni od ramena, mirnom rukom"],
    ["sit","","mouth","","Oči, nos, usne i zubi"],
    ["sit","","shoulder","","Podigni uho, pogledaj i pomiriši"],
    ["stand","","shoulder","","Dlanom niz leđa, bokove i trbuh"],
    ["paw","","paw","","Šapa, jastučići i prostor među prstima"],
    ["stand","","none","","Podigni rep i pogledaj ispod"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"mouth"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"paw"},{g:"touch",at:"shoulder"}],
 parts:[{t:"Glava",s:["Oči su bistre i jednako otvorene, bez gustog iscjetka.","Nos može biti i topao i suh. Važnije je da nije ispucan i da iz njega ne curi.","Podigni usnu: desni su ružičaste, a dah ne smije biti težak. Desni mogu biti i prirodno tamno obojene.","Uho je iznutra blijedo, čisto i bez jakog mirisa."]},
  {t:"Koža i dlaka",s:["Prstima prođi uz dlaku, do kože. Traži kraste, crvenilo, perut, kvržice i krpelje.","Kvržicu izmjeri i fotografiraj uz novčić, pa pokaži veterinaru.","Provjeri skrivena mjesta: iza ušiju, pazuhe, prepone i ispod ogrlice."]},
  {t:"Tijelo i noge",s:["Rebra se trebaju lako napipati, a struk se vidjeti odozgo.","Pogledaj jastučiće, nokte, zaperke i kožu među prstima.","Ispod repa treba biti čisto i suho, bez otekline."]}],
 ok:"Bistre oči, ružičaste desni, sjajna dlaka i pas koji mirno podnosi dodir.",
 no:["Ne stišći mjesto koje boli i ne drži psa na silu","Ne radi pregled dok pas jede ili spava"],
 vet:["Nova kvržica, rana koja ne zacjeljuje ili naglo mršavljenje","Blijede, plavičaste ili jako crvene desni: odmah veterinaru","Bol na dodir na mjestu koje prije nije smetalo"],
 tips:["Uvijek istim redom, tako ništa ne preskočiš","Fotografiju nalaza spremi u Dnevnik, pa možeš uspoređivati"],
 skills:["rukovanje","stoj"],
 tags:"pregled tijela kvržica rana check body lumps weekly tjedno zdravlje health exam palpacija",
 web:[["AKC: njega psa kod kuće","https://www.akc.org/expert-advice/health/how-to-groom-a-dog/"],["VCA: njega dlake i kupanje","https://vcahospitals.com/know-your-pet/grooming-and-coat-care"]]},

{id:"hprvi",area:"osnove",name:"Njega bez borbe: kako početi",en:"cooperative care dog grooming start",pose:"down",prop:"",days:0,min:3,viz2:"",
 why:"Pas koji može reći „ne” puno češće kaže „da”. Prije prvog češlja i škara nauči ga da njega donosi dobre stvari i da smije stati.",
 gear:"Prostirka, sitne mekane poslastice, podloga za lizanje",
 a:[["down","","none","","Isto mjesto, ista prostirka"],
    ["down","","low","","Pokaži pribor izdaleka, pa nagradi"],
    ["sit","","shoulder","Da!","Kratak dodir, riječ „Da!” i poslastica"],
    ["sit","","chest","","Brada na dlanu znači „spreman sam”"],
    ["stand","","none","","Pas se odmaknuo: stani i ti"]],
 o:[{g:"rest",at:"none"},{g:"touch",at:"low"},{g:"touch",at:"shoulder"},{g:"cup",at:"chin"},{g:"rest",at:"none"}],
 parts:[{t:"Prije njege",s:["Odaberi vrijeme kad je pas umoran i miran, npr. nakon šetnje.","Stavi neklizajuću podlogu. Klizanje plaši više od samog češlja.","Pripremi sve prije nego što pozoveš psa."]},
  {t:"Mali koraci",s:["Pokaži pribor, daj poslasticu. Dodirni njime rame, daj poslasticu.","Sljedeći korak radi tek kad je pas u ovom potpuno opušten.","Pet mirnih sekundi danas vrijedi više od pet minuta natezanja."]},
  {t:"Čitaj psa",s:["Oblizivanje, zijevanje, okretanje glave i ukočenost znače: previše je.","Tada stani, udalji pribor i završi nečim lakim.","Režanje je upozorenje, ne neposluh. Ne kažnjavaj ga."]}],
 ok:"Pas dođe sam kad izvadiš četku i ostaje bez držanja.",
 no:["Bez vikanja, natezanja i prevrtanja psa na leđa","Ne radi sve u jednom danu"],
 vet:["Pas koji je njegu volio, a sada je odbija: možda ga nešto boli","Pas koji grize pri njezi: veterinar ili trener koji radi bez sile"],
 tips:["Podloga za lizanje zalijepljena na zid daje ti dvije slobodne ruke","Neka jedna osoba hrani, a druga radi"],
 skills:["rukovanje","brada","mjesto","stoj"],
 tags:"strah boji se ne da se grize reži pristanak consent fear bites growls won't let me kooperativna njega",
 web:[["Purdue: rezanje noktiju (PDF)","https://caninewelfare.centers.purdue.edu/wp-content/uploads/2026/04/Nail-trimming-for-dogs.pdf"],["Purdue: četkanje psa (PDF)","https://caninewelfare.centers.purdue.edu/wp-content/uploads/2026/04/brushing-your-dog.pdf"]]},

{id:"hoci",area:"glava",name:"Oči i tragovi suza",en:"clean dog eyes tear stains",pose:"sit",prop:"",days:3,min:3,viz2:"oko",
 why:"Osušeni krmelji zadržavaju vlagu i nadražuju kožu oko oka. Brisanje traje minutu, a usput vidiš je li oko zdravo.",
 gear:"Jastučići od vate ili gaza, mlaka prokuhana voda ili sterilna fiziološka otopina, suhi ručnik",
 a:[["sit","","chest","","Brada na dlanu, svjetlo sa strane"],
    ["sit","","mouth","","Vlažan jastučić drži na krmeljima 10 sekundi"],
    ["sit","","mouth","","Obriši od oka prema van, bez trljanja"],
    ["sit","","mouth","","Osuši kožu ispod oka"],
    ["sit","","nose","Da!","Pohvali i nagradi"]],
 o:[{g:"cup",at:"chin"},{g:"touch",at:"mouth"},{g:"touch",at:"mouth"},{g:"touch",at:"mouth"},{g:"rest",at:"none"}],
 parts:[{t:"Brisanje",s:["Operi ruke. Navlaži jastučić, ne smije kapati.","Prisloni ga na krmelje da omekšaju, pa ih obriši od oka prema van.","Za svako oko uzmi novi jastučić, da ne preneseš upalu.","Ne diraj samu površinu oka."]},
  {t:"Tragovi suza",s:["Smeđi trag kod svijetlih pasa dolazi od tvari u suzama koje tamne na zraku.","Svaki dan obriši i dobro osuši to mjesto.","Izbjegavaj izbjeljivače i praške protiv mrlja, preblizu su oku."]},
  {t:"Dlaka oko očiju",s:["Duge dlake koje dodiruju oko svezi ili ih daj skratiti groomeru.","Kod kuće ne reži škarama uz oko. Jedan trzaj je dovoljan za ozljedu."]}],
 ok:"Oko bistro i širom otvoreno, bjeloočnica bijela, malo sasušenog krmelja ujutro.",
 no:["Bez kamilice, čaja, borne vodice i ljudskih kapi za oči","Bez parfemiranih maramica"],
 vet:["Pas žmiri, trlja oko ili je oko crveno ili mutno: isti dan","Žut ili zelen iscjedak","Tragovi suza koji su se pojavili naglo"],
 tips:["Kratkonosi psi (mops, buldog, shih tzu) trebaju pregled očiju svaki dan"],
 skills:["brada","usi"],
 tags:"oko oči suze krmelji crvene curi eye eyes discharge gunk tear stain brisanje",
 web:[["PDSA: tragovi suza","https://www.pdsa.org.uk/pet-help-and-advice/pet-health-hub/symptoms/tear-staining-in-dogs"],["AKC: njega psa kod kuće","https://www.akc.org/expert-advice/health/how-to-groom-a-dog/"]]},

{id:"husi",area:"glava",name:"Čišćenje ušiju",en:"clean dog ears cleaner massage",pose:"sit",prop:"",days:14,min:5,viz2:"uho",
 why:"Pseći slušni kanal ima oblik slova L, pa vlaga i vosak ostaju u dubini. Zdravo i čisto uho ostavi na miru, a prljavo očisti otopinom, ne štapićem.",
 gear:"Otopina za pseće uši, jastučići od vate ili gaza, ručnik",
 a:[["sit","","shoulder","","Podigni uho, pogledaj i pomiriši"],
    ["sit","","shoulder","","Ulij otopinu, vrh bočice ne ide u uho"],
    ["sit","","shoulder","","Masiraj korijen uha 20 do 30 sekundi"],
    ["stand","","none","","Pusti psa da otrese glavu"],
    ["sit","","shoulder","","Obriši samo dokle dopire prst"],
    ["sit","","nose","Da!","Nagrada nakon svakog uha"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"rest",at:"none"},{g:"touch",at:"shoulder"},{g:"rest",at:"none"}],
 parts:[{t:"Prvo provjeri",s:["Čisto, blijedo uho bez mirisa ne treba čistiti. Prečesto pranje ga nadraži.","Ako je crveno, bolno ili smrdi, ne čisti ga. Prvo veterinar."]},
  {t:"Čišćenje",s:["Ušnu školjku nježno povuci prema gore i ulij otopinu dok ne ispuni otvor.","Masiraj korijen uha dok ne čuješ žamor tekućine.","Odmakni se i pusti psa da otrese glavu.","Omotaj gazu oko prsta i pokupi vosak, najviše do prvog zgloba."]},
  {t:"Nakon plivanja i kupanja",s:["Osuši ušne školjke i ulaz u uho jastučićem.","Pse spuštenih ušiju provjeri svaki tjedan jer im se uho slabije zrači."]}],
 ok:"Blijedoružičasto, suho, bez mirisa, s tek malo svijetlosmeđeg voska.",
 no:["Štapići za uši guraju vosak dublje i mogu ozlijediti bubnjić","Bez hidrogena, alkohola, octa i ulja","Ne čupaj dlake iz uha bez savjeta veterinara"],
 vet:["Jak miris, crvenilo, bol, taman vosak nalik talogu kave","Nagnuta glava, gubitak ravnoteže ili povraćanje: isti dan","Pas stalno trese glavom ili češe uho"],
 tips:["Ugrij bočicu u rukama, hladna otopina je neugodna","Kapi s lijekom daj tek kad je uho čisto i kako je rekao veterinar"],
 skills:["usi","brada"],
 tags:"uho uši vosak smrdi svrbi trese glavom ear wax smell itchy head shaking otitis upala ear mites",
 web:[["Cornell: čišćenje ušiju psa","https://www.vet.cornell.edu/departments/riney-canine-health-center/canine-health-information/how-clean-your-dog-s-ears"],["PDSA: upale uha","https://www.pdsa.org.uk/pet-help-and-advice/pet-health-hub/conditions/ear-infections-in-dogs"]]},

{id:"hzubi",area:"glava",name:"Pranje zubi",en:"brush dog teeth 45 degrees",pose:"sit",prop:"",days:1,min:2,viz2:"zubi",
 why:"Naslage se za dan-dva stvrdnu u kamenac koji četkica više ne skida. Zato je najbolje četkati svaki dan, makar 30 sekundi.",
 gear:"Mekana četkica ili četkica za prst, pasta za pse",
 a:[["sit","","mouth","","Neka poliže malo paste za pse"],
    ["sit","","mouth","","Podigni usnu, usta ostaju zatvorena"],
    ["sit","","mouth","","Četkica pod kutom od 45 stupnjeva prema desnima"],
    ["sit","","mouth","","Očnjaci i veliki stražnji zubi, izvana"],
    ["sit","","nose","Da!","Igra ili nagrada odmah nakon toga"]],
 o:[{g:"touch",at:"mouth"},{g:"touch",at:"mouth"},{g:"touch",at:"mouth"},{g:"touch",at:"mouth"},{g:"rest",at:"none"}],
 parts:[{t:"Navikavanje, 1 do 2 tjedna",s:["1. do 3. dan: poliže pastu s prsta.","4. do 7. dan: prstom kroz usnu dodirneš zube.","Drugi tjedan: četkicom nekoliko zubi, svaki dan jedan više."]},
  {t:"Tehnika",s:["Podigni usnu i nasloni vlakna na rub desni pod kutom od 45 stupnjeva.","Kratki lagani potezi, tri po zubu. Vlakna se ne smiju spljoštiti.","Najvažnije su vanjske strane, osobito gornji stražnji zubi."]},
  {t:"Uz četkanje",s:["Žvakalice i dodaci s oznakom VOHC imaju dokazano djelovanje.","Kosti, rogovi i kamenje lome zube. Ako noktom ne možeš utisnuti trag, pretvrdo je.","Jednom godišnje veterinar neka pregleda zube."]}],
 ok:"Bijeli zubi, čvrste desni koje ne krvare, dah bez težeg mirisa.",
 no:["Ljudska pasta: ksilitol je za pse otrovan, a fluorid se ne smije gutati","Ne otvaraj čeljust silom","Ne struži kamenac noktom ni metalom kod kuće"],
 vet:["Smeđe naslage, crvene desni ili krvarenje","Pas žvače na jednu stranu, slini ili ispušta hranu","Slomljen, klimav ili siv zub"],
 tips:["Štenci mijenjaju zube otprilike od 4. do 6. mjeseca: tada samo nježno navikavaj","Radi uvijek u isto vrijeme, npr. nakon večere"],
 skills:["zubi","brada"],
 tags:"zub zubi zubni kamenac zadah dah desni četkica pasta teeth tooth tartar plaque breath gums dental",
 web:[["Colorado State: kako prati zube","https://csuveterinaryhealth.org/how-to-brush-your-dogs-teeth/"],["AAHA: smjernice za zube, preporučeni proizvodi","https://www.aaha.org/resources/2019-aaha-dental-care-guidelines-for-dogs-and-cats/recommending-products/"]]},

{id:"hnjuska",area:"glava",name:"Njuška, brada i usne",en:"clean dog beard muzzle lips dry nose",pose:"sit",prop:"",days:3,min:3,viz2:"",
 why:"Voda, hrana i slina ostaju u bradi i pregibu donje usne. Vlaga ondje brzo postane neugodan miris i upala.",
 gear:"Vlažna krpa, suhi ručnik, češalj",
 a:[["sit","","mouth","","Nakon jela vlažnom krpom oko usta"],
    ["sit","","chest","","Otvori pregib donje usne i obriši ga"],
    ["sit","","chest","","Češljem kroz bradu, od vrhova"],
    ["sit","","mouth","","Osuši do kraja"]],
 o:[{g:"touch",at:"mouth"},{g:"touch",at:"chin"},{g:"touch",at:"chin"},{g:"touch",at:"chin"}],
 parts:[{t:"Brada i usne",s:["Obriši bradu nakon jela i pića.","Prstom otvori pregib iza donjeg očnjaka, obriši ga i osuši.","Čvoriće u bradi rastavi prstima, pa češljem."]},
  {t:"Nos",s:["Zdrav nos ne treba kreme. Vlažan ili suh, oboje je normalno.","Na suh, hrapav nos stavi balzam za pse, tanko i prije spavanja ili jela da ga ne poliže odmah.","Svijetlom nosu ljeti treba sjena ili krema za sunčanje za pse, bez cinkova oksida."]}],
 ok:"Suhi pregibi, brada bez mirisa, nos bez ranica i krasta.",
 no:["Bez ljudskih krema, vazelina s mirisom i dezinficijensa"],
 vet:["Krvarenje iz nosa ili iscjedak samo iz jedne nosnice","Nos koji gubi boju, puca ili ima kraste","Crven, mokar i smrdljiv pregib usne","Otečena njuška ili brada"],
 tips:["Uža zdjela za vodu manje moči bradu","Zdjele od nehrđajućeg čelika lakše je održati čistima"],
 skills:["brada"],
 tags:"brada usne slina nos suh ispucan akne beard lips drool nose dry cracked chin smrdi",
 web:[["AKC: njega psa kod kuće","https://www.akc.org/expert-advice/health/how-to-groom-a-dog/"],["PDSA: upala kožnih nabora","https://pdsa.org.uk/pet-help-and-advice/pet-health-hub/conditions/skin-fold-dermatitis-in-dogs"]]},

{id:"hnabori",area:"glava",name:"Nabori kože",en:"clean dog wrinkles skin folds",pose:"sit",prop:"",days:1,min:3,viz2:"",
 why:"U naborima je toplo, mračno i vlažno, pravo mjesto za bakterije i gljivice. Pravilo je jednostavno: čisto i, još važnije, suho.",
 gear:"Jastučići od vate, fiziološka otopina ili maramice koje je preporučio veterinar, suha gaza",
 a:[["sit","","mouth","","Nježno raširi nabor prstima"],
    ["sit","","mouth","","Vlažnim jastučićem prijeđi cijelo dno"],
    ["sit","","mouth","","Suhom gazom upij svu vlagu"],
    ["stand","","none","","Isto napravi oko korijena repa"]],
 o:[{g:"touch",at:"mouth"},{g:"touch",at:"mouth"},{g:"touch",at:"mouth"},{g:"touch",at:"shoulder"}],
 parts:[{t:"Gdje su nabori",s:["Na licu iznad nosa: mops, francuski i engleski buldog, bokser.","Oko uvijenog repa, ispod usana, na vratu i oko stidnice."]},
  {t:"Čišćenje",s:["Jedan čist jastučić za svaki nabor.","Briši bez trljanja, do dna, pa osuši suhom gazom.","Dubokim naborima treba svaki dan, plitkima dva do tri puta tjedno."]}],
 ok:"Koža u naboru iste je boje kao okolna, suha i bez mirisa.",
 no:["Bez pudera i kukuruznog škroba: stvrdnu se i stružu","Bez dječjih maramica i alkohola"],
 vet:["Crvenilo, miris, žuti ili bijeli iscjedak","Pas trlja njušku ili boli kad raširiš nabor"],
 tips:["Prekomjerna težina produbljuje nabore, pa pripazi na kondiciju"],
 skills:["rukovanje"],
 tags:"nabor bore bora buldog mops shar pei wrinkle folds bulldog pug tail pocket rep upala kože",
 web:[["PDSA: upala kožnih nabora","https://pdsa.org.uk/pet-help-and-advice/pet-health-hub/conditions/skin-fold-dermatitis-in-dogs"]]},

{id:"hvrat",area:"tijelo",name:"Vrat, ogrlica i pazusi",en:"collar rub armpit matting dog",pose:"sit",prop:"",days:7,min:3,viz2:"",
 why:"Ispod ogrlice i hama dlaka se vlaži, trlja i filca, a mi to rijetko vidimo jer je pokriveno.",
 gear:"Češalj, blagi šampon za pse, četkica za opremu",
 a:[["sit","","shoulder","","Skini ogrlicu i ham kod kuće"],
    ["sit","","shoulder","","Razdvoji dlaku i pogledaj kožu"],
    ["sit","","shoulder","","Pročešljaj vrat po cijelom krugu"],
    ["stand","","shoulder","","Pazusi: ovdje se čvorovi najbrže stvaraju"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"}],
 parts:[{t:"Pregled",s:["Traži ćelava mjesta, crvenilo i zadebljanu kožu.","Između ogrlice i vrata moraju stati dva prsta. Štencu provjeravaj svaki tjedan jer raste."]},
  {t:"Čista oprema",s:["Ogrlicu i ham peri u mlakoj vodi s malo šampona za pse, dobro isperi i osuši.","Mokar ham skini odmah nakon šetnje po kiši."]},
  {t:"Antiparazitska ogrlica",s:["Provjeri kožu ispod nje svaki tjedan.","Prije kupanja pogledaj upute, neke gube učinak u vodi."]}],
 ok:"Dlaka jednake duljine, koža mirna, oprema bez mirisa.",
 no:["Ne ostavljaj mokru ogrlicu na psu","Čvor uz kožu ne reži škarama"],
 vet:["Rana, vlažno crveno mjesto ili jak svrbež ispod ogrlice"],
 tips:["Mekana podstava ne pomaže ako ham loše sjedi. Provjeri mjeru."],
 skills:["ham"],
 tags:"ogrlica ham žulj pazuh trljanje collar harness rub chafing armpit neck vrat",
 web:[["VCA: njega dlake i kupanje","https://vcahospitals.com/know-your-pet/grooming-and-coat-care"]]},

{id:"hcetka",area:"tijelo",name:"Četkanje po vrsti dlake",en:"line brushing dog coat type",pose:"stand",prop:"",days:7,min:10,viz2:"dlaka",
 why:"Četkanje skida mrtvu dlaku, raznosi prirodno ulje i sprječava čvorove. Najčešća greška: četka prijeđe samo površinu, a uz kožu ostane filc.",
 gear:"Četka za tvoju vrstu dlake (vidi dolje), metalni češalj, poslastice",
 a:[["stand","","shoulder","","Prvo dlanom provjeri ima li čvorova"],
    ["stand","","shoulder","","Četkaj u smjeru rasta dlake, lagano"],
    ["side","","shoulder","","Duga dlaka: podigni sloj i četkaj od kože"],
    ["stand","","shoulder","","Iza ušiju, pazusi i „gaće”"],
    ["stand","","shoulder","","Češalj prolazi do kože bez zapinjanja: gotovo"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"}],
 parts:[{t:"Koja četka i koliko često",s:["Kratka i glatka (bokser, bigl): gumena rukavica, jednom tjedno.","Gusta s poddlakom (ovčar, haski, labrador): grablje za poddlaku i četka, 1 do 2 puta tjedno, u linjanju češće.","Duga i svilenkasta (jorkšir, seter, maltezer): četka s iglicama i češalj, svaki dan.","Kovrčava ili valovita (pudl, bišon, doodle): „slicker” četka pa češalj, svaki dan ili svaki drugi dan.","Oštra (terijer, šnaucer): četka i češalj tjedno, a ručno čupanje mrtve dlake prepusti groomeru."]},
  {t:"Četkanje u slojevima",s:["Kreni od donjeg dijela noge ili trbuha.","Jednom rukom podigni dlaku tako da vidiš crtu kože.","Četkaj samo tanki sloj ispod ruke, od kože prema vrhu.","Spusti novi sloj i ponavljaj do leđa."]},
  {t:"Lagana ruka",s:["Probaj četku na svojoj podlaktici: ne smije grepsti.","Na istom mjestu najviše nekoliko poteza, da ne nadražiš kožu."]}],
 ok:"Metalni češalj prolazi od kože do vrha, a dlaka je sjajna.",
 no:["Ne četkaj suhu, zapetljanu dlaku na silu","Alatom s oštricom za poddlaku ne prelazi više puta isto mjesto"],
 vet:["Ćelava mjesta, jaka perut ili masna dlaka","Pas se naglo počne braniti od dodira na jednom mjestu"],
 tips:["Lagano poprskaj dlaku regeneratorom za pse, manje puca","Bolje pet minuta svaki dan nego sat vremena nedjeljom"],
 skills:["nokti","rukovanje"],
 tags:"češljanje češkanje četka dlaka duga kratka kovrčava oštra brush brushing comb coat long short curly wire slicker",
 web:[["Purdue: četkanje psa (PDF)","https://caninewelfare.centers.purdue.edu/wp-content/uploads/2026/04/brushing-your-dog.pdf"],["VCA: njega dlake i kupanje","https://vcahospitals.com/know-your-pet/grooming-and-coat-care"],["Preventive Vet: dlaka i čvorovi","https://www.preventivevet.com/dogs/how-to-care-for-your-dogs-coat"]]},

{id:"hcvor",area:"tijelo",name:"Čvorovi i filcana dlaka",en:"dematting dog mats groomer",pose:"sit",prop:"",days:0,min:10,viz2:"cvor",
 why:"Čvor povlači kožu pri svakom koraku, zadržava vlagu i skriva rane. Mali se može riješiti prstima, veliki mora skinuti mašinica.",
 gear:"Sprej za raščešljavanje, metalni češalj, „slicker” četka, puno poslastica",
 a:[["sit","","shoulder","","Nađi čvor: najčešće je iza uha"],
    ["sit","","shoulder","","Drži dlaku uz kožu da ne povlači"],
    ["sit","","shoulder","","Kreni od vrha čvora, malo po malo"],
    ["sit","","nose","Da!","Nagrada i pauza svakih pola minute"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"rest",at:"none"}],
 parts:[{t:"Može li se spasiti?",s:["Podvuci češalj između čvora i kože. Prolazi li, možeš pokušati.","Ako je čvor čvrsto uz kožu ili ih je mnogo, prepusti ih groomeru ili veterinaru."]},
  {t:"Raščešljavanje",s:["Poprskaj čvor sprejem i pričekaj minutu.","Prstima ga razdvoji na manje dijelove.","Jednom rukom čvrsto drži dlaku uz kožu, drugom češljaj samo vrh.","Tek kad je vrh slobodan, pomakni se bliže koži."]}],
 ok:"Češalj prolazi, koža ispod je blijeda i suha.",
 no:["Nikad ne reži čvor škarama: koža je uvučena u njega i lako je prerežeš","Ne kupaj psa sa čvorovima, voda ih stegne"],
 vet:["Koža ispod čvora je crvena, mokra ili smrdi","Dlaka je filcana po cijelom tijelu: potrebno je šišanje, katkad uz sedaciju"],
 tips:["Čvorovi vole trenje: iza ušiju, ispod ogrlice, u pazuhu, preponama i na „gaćama”"],
 skills:["rukovanje"],
 tags:"čvor čvorovi zamršena filc zapetljana mat mats matted tangle knot",
 web:[["Preventive Vet: dlaka i čvorovi","https://www.preventivevet.com/dogs/how-to-care-for-your-dogs-coat"],["Purdue: četkanje psa (PDF)","https://caninewelfare.centers.purdue.edu/wp-content/uploads/2026/04/brushing-your-dog.pdf"]]},

{id:"hlinja",area:"tijelo",name:"Linjanje i poddlaka",en:"deshedding undercoat rake double coat dog",pose:"stand",prop:"",days:3,min:15,viz2:"",
 why:"U proljeće i jesen psi s poddlakom mijenjaju dlaku. Izvučena poddlaka znači manje dlaka po kući i kožu koja diše.",
 gear:"Grablje za poddlaku, četka, usisavač u drugoj sobi",
 a:[["stand","","shoulder","","Grablje u smjeru rasta, kratki potezi"],
    ["stand","","shoulder","","Bok po bok, od ramena prema bedru"],
    ["stand","","shoulder","","Stražnjica i „gaće” drže najviše poddlake"],
    ["stand","","shoulder","","Završi četkom po cijelom tijelu"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"}],
 parts:[{t:"Kako",s:["Prvo četkom ukloni čvorove.","Grablje vuci bez pritiska. Prestani kad izlazi malo dlake.","U jakom linjanju radi dva do tri puta tjedno, po 15 minuta."]},
  {t:"Kupanje pomaže",s:["Mlako kupanje i sušenje fenom na hladno rastrese poddlaku, pa ide puno brže."]},
  {t:"Zašto ne brijati",s:["Pokrovna dlaka štiti od sunca i pomaže u regulaciji topline.","Obrijana može narasti neravnomjerno ili se dugo ne vratiti, osobito kod špiceva i haskija.","Ljeti pomažu sjena, voda i izvučena poddlaka."]}],
 ok:"Dlaka je lagana i rastresita, koža se vidi kad je razdvojiš.",
 no:["Ne brij psa s dvostrukom dlakom zbog vrućine","Bez pritiskanja grabalja uz kost i kožu"],
 vet:["Dlaka ispada u krpama ili jednako na obje strane tijela","Linjanje uz jak svrbež, umor ili debljanje"],
 tips:["Četkaj vani za suhog vremena, ptice rado uzmu dlaku samo ako pas nema sredstvo protiv buha"],
 skills:["stoj"],
 tags:"linjanje dlaka po kući pada poddlaka podlaka husky haski shedding undercoat rake moulting brijanje ljeto shave summer",
 web:[["AKC: psi s dvostrukom dlakom","https://www.akc.org/expert-advice/lifestyle/double-coated-dog-breeds/"],["VCA: njega dlake i kupanje","https://vcahospitals.com/know-your-pet/grooming-and-coat-care"]]},

{id:"hkupka",area:"tijelo",name:"Kupanje korak po korak",en:"how to bathe a dog properly",pose:"stand",prop:"",days:42,min:20,viz2:"",
 why:"Većina pasa treba kupanje tek kad je prljava ili ima miris. Dobro isprano važnije je od puno šampona: ostaci najčešće izazovu svrbež.",
 gear:"Šampon za pse, neklizajuća podloga, mlaka voda, dva ručnika, podloga za lizanje",
 a:[["stand","","shoulder","","Prije vode raščešljaj sve čvorove"],
    ["stand","","shoulder","","Mlaka voda, od vrata prema repu"],
    ["stand","","shoulder","","Šampon razrijedi i masiraj prstima"],
    ["stand","","mouth","","Glavu samo vlažnom krpom"],
    ["stand","","shoulder","","Ispiri dok voda ne poteče bistra"],
    ["stand","","shoulder","","Ručnikom upij vodu, bez trljanja"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"mouth"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"}],
 parts:[{t:"Koliko često",s:["Zdrav pas kratke dlake: po potrebi, nekoliko puta godišnje.","Pas koji se ne linja (pudl, bišon): otprilike svakih 6 do 8 tjedana.","Nakon mora, blata ili nečeg smrdljivog: isti dan. Slana voda suši kožu.","Kod bolesti kože raspored i šampon određuje veterinar."]},
  {t:"Kupanje",s:["Voda je ugodna na tvom zapešću, tek mlaka. Tuš drži uz tijelo da manje buči.","Namoči dlaku do kože, što kod guste dlake traje nekoliko minuta.","Šampon razrijedi u bočici s vodom i masiraj leđa, trbuh, noge i rep.","Ljekoviti šampon ostavi koliko piše, obično 5 do 10 minuta.","Ispiri dvostruko dulje nego što misliš, osobito pazuhe, prepone i trbuh."]},
  {t:"Glava",s:["Vlažna krpa bez šampona oko očiju i njuške.","Voda ne smije ući u uši. Nakon kupanja osuši ušne školjke."]}],
 ok:"Dlaka škripi pod prstima, voda je bistra, nema svrbeža sljedećih dana.",
 no:["Bez ljudskog šampona, dječjeg šampona i deterdženta za suđe","Bez hladnog vrtnog crijeva","Bez ulja čajevca: za pse je otrovno"],
 vet:["Svrbež, crvenilo ili perut nakon kupanja","Miris koji se vrati za dan-dva: provjeri kožu, uši i zube"],
 tips:["Nakon ampule protiv buha pričekaj koliko piše u uputi, obično najmanje 48 sati"],
 skills:["kupanje","podloge"],
 tags:"kupanje pranje šampon tuš kada prljav smrdi pjena bath wash shampoo shower tub dirty smelly",
 web:[["VCA: njega dlake i kupanje","https://vcahospitals.com/know-your-pet/grooming-and-coat-care"],["PetMD: kako okupati psa","https://www.petmd.com/dog/grooming/how-to-bathe-a-dog?lid=6htxdxp89s3z"]]},

{id:"hsuho",area:"tijelo",name:"Sušenje: ručnik i fen",en:"dry dog blow dryer desensitization",pose:"stand",prop:"",days:0,min:15,viz2:"",
 why:"Vlaga uz kožu, osobito u gustoj dlaci, zna završiti upalom kože. Ne mora biti savršeno, ali do kože treba biti suho.",
 gear:"Dva upijajuća ručnika, fen na hladno ili mlako, četka",
 a:[["stand","","shoulder","","Pritisni ručnik i pričekaj da upije"],
    ["stand","","none","","Upali fen dalje od psa i nagradi"],
    ["stand","","shoulder","","Hladno ili mlako, 30 cm od dlake"],
    ["stand","","shoulder","","Četkaj usput i provjeri kožu prstima"]],
 o:[{g:"touch",at:"shoulder"},{g:"rest",at:"none"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"}],
 parts:[{t:"Ručnik",s:["Tapkaj i pritišći. Trljanje radi čvorove u dugoj dlaci.","Ne zaboravi šape, pazuhe i ispod repa."]},
  {t:"Fen",s:["Najslabija brzina, hladan ili mlak zrak, stalno u pokretu.","Ruku drži uz dlaku: ako je vruće tebi, prevruće je i psu.","Ne puši u lice i uši."]},
  {t:"Navikavanje na buku",s:["Fen u drugoj sobi i poslastice, svaki dan malo bliže.","Pas koji odlazi dobiva ručnik i toplu sobu umjesto fena."]}],
 ok:"Kad razdvojiš dlaku, koža je suha i nije topla.",
 no:["Nikad ne ostavljaj psa samog u boksu s fenom","Bez vrućeg zraka"],
 vet:["Vlažno, crveno i bolno mjesto koje se brzo širi"],
 tips:["Kratkodlaki pas je suh nakon ručnika, fen mu ne treba","Po hladnoći mokar pas ne ide van"],
 skills:["tiho","klzvuk"],
 tags:"sušenje fen ručnik mokar kiša vlažan hot spot dry dryer towel wet rain blow",
 web:[["PetMD: kako okupati psa","https://www.petmd.com/dog/grooming/how-to-bathe-a-dog?lid=6htxdxp89s3z"]]},

{id:"hbrzo",area:"tijelo",name:"Brzo čišćenje bez kupanja",en:"clean dog after walk wipe down",pose:"stand",prop:"",days:0,min:4,viz2:"",
 why:"Nakon blatne šetnje obično je dovoljno pet minuta: osušeno blato se iščetka, a ostalo obriše krpa.",
 gear:"Dvije krpe, zdjela mlake vode, četka, ručnik na ulazu",
 a:[["stand","","shoulder","","Pusti da se blato osuši, pa ga iščetkaj"],
    ["stand","","shoulder","","Vlažnom krpom niz dlaku"],
    ["stand","","shoulder","","Trbuh i prsa, tu je najviše prljavštine"],
    ["paw","","paw","","Šape na kraju, pa ih osuši"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"paw"}],
 parts:[{t:"Redoslijed",s:["Od čistog prema prljavom: leđa, bokovi, trbuh, šape, pa stražnjica drugom krpom.","Mokro blato ne trljaj, samo ga utrljaš do kože."]},
  {t:"Suhi šampon i maramice",s:["Samo za pse i bez mirisa. Pas će polizati što ostane.","Suhi šampon ne koristi oko glave ni na ranicama."]}],
 ok:"Krpa ostaje čista, a dlaka je suha za pola sata.",
 no:["Bez dječjih i dezinfekcijskih maramica","Motorno ulje, boju ili kemikalije ne čisti sam: odmah nazovi veterinara"],
 vet:["Pas je polizao antifriz, gorivo ili nepoznatu kemikaliju"],
 tips:["Nauči ga da se na otiraču sam zaustavi, štedi puno brisanja"],
 skills:["klotirac"],
 tags:"blato kiša prljav šetnja maramice suho pranje suhi šampon mud rain dirty wipes dry shampoo",
 web:[["VCA: njega dlake i kupanje","https://vcahospitals.com/know-your-pet/grooming-and-coat-care"]]},

{id:"hsisanje",area:"tijelo",name:"Šišanje i higijensko podrezivanje",en:"dog sanitary trim clippers safely",pose:"stand",prop:"",days:42,min:20,viz2:"",
 why:"Dlaka pudla, bišona i sličnih pasa stalno raste, pa treba šišanje. Kod svih dugodlakih pasa korisno je kratko podrezati mjesta koja se prljaju.",
 gear:"Tiha mašinica s nastavkom, škare zaobljenog vrha, češalj",
 a:[["stand","","shoulder","","Ugašena mašinica na ramenu, poslastica"],
    ["stand","","shoulder","","Uključena: ravno uz kožu, u smjeru rasta"],
    ["paw","","paw","","Dlaka među jastučićima, samo u razini šape"],
    ["stand","","shoulder","","Ispod repa kratko, da ostane čisto"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"paw"},{g:"touch",at:"shoulder"}],
 parts:[{t:"Što možeš kod kuće",s:["Prvo operi, osuši i raščešljaj. Nož zapinje u prljavoj dlaci.","Kreni s dužim nastavkom. Kraće uvijek možeš poslije.","Svakih nekoliko minuta dodirni nož: ako je vruć, pauza.","Kožu u pazuhu i preponama lagano zategni, tamo se najlakše poreže."]},
  {t:"Što prepusti groomeru",s:["Lice, uši i dlaku oko očiju.","Filcanu dlaku i psa koji se jako boji.","Pitaj radi li bez sile, smiješ li ostati i što rade kad se pas uplaši."]}],
 ok:"Dlaka oko stražnjice i spolovila suha je i čista, a šape ne kližu.",
 no:["Ne kraći od otprilike 2,5 cm ljeti, zbog opeklina od sunca","Ne brij pse s dvostrukom dlakom"],
 vet:["Porezotina, opeklina od noža ili crvenilo koje ne prolazi za dan"],
 tips:["Prvi posjet groomeru neka bude kratak: upoznavanje i poslastice"],
 skills:["klzvuk","stoj"],
 tags:"šišanje friziranje mašinica škare groomer salon podrezati clip clipper trim haircut scissors sanitary",
 web:[["VCA: njega dlake i kupanje","https://vcahospitals.com/know-your-pet/grooming-and-coat-care"],["Preventive Vet: njega jastučića","https://www.preventivevet.com/dogs/how-to-properly-care-for-your-dogs-paw-pads"]]},

{id:"hsape",area:"sape",name:"Šape i jastučići",en:"dog paw care pads salt",pose:"paw",prop:"",days:2,min:4,viz2:"sapa",
 why:"Šape gaze sve: sol, vrući asfalt, staklo i travu. Pogled i suhi ručnik nakon šetnje spriječe većinu problema.",
 gear:"Zdjela mlake vode, ručnik, balzam za šape",
 a:[["paw","","paw","","Uzmi šapu odozdo, bez stiskanja"],
    ["paw","","paw","","Raširi prste i pogledaj između njih"],
    ["stand","","paw","","Zimi isperi sol mlakom vodom"],
    ["paw","","paw","","Osuši i među prstima"],
    ["paw","","paw","","Tanak sloj balzama na suhe jastučiće"]],
 o:[{g:"touch",at:"paw"},{g:"touch",at:"paw"},{g:"touch",at:"paw"},{g:"touch",at:"paw"},{g:"touch",at:"paw"}],
 parts:[{t:"Nakon šetnje",s:["Pogledaj jastučiće i prostor među prstima: sol, sjemenke, staklo, krpelji.","Isperi mlakom vodom ili obriši, pa osuši. Vlaga među prstima vodi upali."]},
  {t:"Zima i ljeto",s:["Sol za ceste isušuje i peče, a polizana smeta želucu.","Balzam prije izlaska stvara zaštitni sloj, a čizmice pomažu na oštrom ledu.","Nadlanicu drži na asfaltu 7 sekundi. Ako peče tebe, peče i psa."]},
  {t:"Dlaka među jastučićima",s:["Podreži je mašinicom u razini jastučića: manje klizanja, leda i čvorova.","Ne guraj oštricu između prstiju."]}],
 ok:"Jastučići su čvrsti i cijeli, malo hrapavi, a koža među prstima blijeda i suha.",
 no:["Bez ljudske kreme za ruke","Ne mekšaj previše: premekan jastučić lakše pukne"],
 vet:["Šepanje, otok, duboka porezotina ili krvarenje koje ne staje za 10 minuta","Pas uporno liže jednu šapu","Kvržica ili rupica među prstima"],
 tips:["Uz ulazna vrata drži ručnik i kutiju s poslasticama"],
 skills:["sapa","rukovanje"],
 tags:"šapa šape jastučić sol led asfalt ispucano liže prsti paw pads salt ice cracked licking toes balm",
 web:[["Preventive Vet: njega jastučića","https://www.preventivevet.com/dogs/how-to-properly-care-for-your-dogs-paw-pads"]]},

{id:"hnokti",area:"sape",name:"Rezanje i brušenje noktiju",en:"trim dog nails quick black nails grinder",pose:"paw",prop:"",days:28,min:10,viz2:"nokat",
 why:"Predugi nokti mijenjaju hod i opterećuju zglobove. U noktu je živo meso s krvnom žilom, zato reži malo i često, pa će se s vremenom povući.",
 gear:"Oštra grickalica za pse ili brusilica, prah za zaustavljanje krvi, dobro svjetlo, poslastice",
 a:[["paw","","paw","","Drži prst, ne cijelu nogu"],
    ["paw","","paw","","Samo vrh, pod kutom od 45 stupnjeva"],
    ["paw","","paw","","Ili brusilica: kratki dodiri po sekundu, dvije"],
    ["paw","","paw","","Ne zaboravi zaperak, on se ne troši"],
    ["sit","","nose","Da!","Jedan nokat, jedna nagrada"]],
 o:[{g:"touch",at:"paw"},{g:"touch",at:"paw"},{g:"touch",at:"paw"},{g:"touch",at:"paw"},{g:"rest",at:"none"}],
 parts:[{t:"Gdje rezati",s:["Svijetli nokti: ružičasti dio je živo meso. Stani barem 2 mm ispred.","Crni nokti: reži tanke kriške. Kad se u sredini presjeka pojavi sivi ili ružičasti krug, stani."]},
  {t:"Brusilica",s:["Navikavaj na zvuk nekoliko dana, uz poslastice.","Dugu dlaku oko prstiju skloni da se ne namota.","Često mijenjaj nokat jer se od trenja grije."]},
  {t:"Ako prokrvari",s:["Ostani miran. Utisni prah za zaustavljanje krvi ili kukuruzni škrob i drži pritisak minutu-dvije.","Bez trčanja sljedećih sat vremena. Ako krvari dulje od 10 minuta, nazovi veterinara."]},
  {t:"Koliko često",s:["Većini pasa jednom mjesečno. Ako nokti zvone po parketu, predugi su."]}],
 ok:"U stoju nokti tek dodiruju pod ili su malo iznad njega.",
 no:["Ne stišći šapu i ne drži psa na silu","Tupa grickalica gnječi nokat, zamijeni nož"],
 vet:["Nokat urastao u jastučić ili puknut do živog mesa","Nokti se lome ili ispadaju na više šapa"],
 tips:["Dva nokta dnevno i za tjedan i pol gotov si bez stresa","Brusna daska: pas sam strugne prednje nokte"],
 skills:["nokti","sapa","rukovanje"],
 tags:"nokat nokti kandže rezanje grickalica brusilica živac krvari zaperak nail nails claws clip trim grinder quick dewclaw black",
 web:[["Washington State: kako rezati nokte","https://hospital.vetmed.wsu.edu/2022/03/10/how-to-clip-a-dogs-nails"],["Purdue: rezanje noktiju (PDF)","https://caninewelfare.centers.purdue.edu/wp-content/uploads/2026/04/Nail-trimming-for-dogs.pdf"]]},

{id:"hstraga",area:"straga",name:"Stražnjica i analne žlijezde",en:"dog anal glands scooting clean",pose:"stand",prop:"",days:7,min:3,viz2:"zlijezde",
 why:"Analne vrećice zdravom se psu prazne same, pri obavljanju nužde. Tvoj je posao držati to mjesto čistim i prepoznati kad nešto nije u redu.",
 gear:"Vlažna krpa ili maramice za pse, jednokratne rukavice, suhi ručnik",
 a:[["stand","","shoulder","","Stani sa strane i nježno podigni rep"],
    ["stand","","shoulder","","Obriši odozgo prema dolje, od spolovila prema van"],
    ["stand","","shoulder","","Osuši i provjeri ima li otekline"],
    ["sit","","none","","Struže li po podu? Veterinar, ne stiskanje"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"rest",at:"none"}],
 parts:[{t:"Čišćenje",s:["Zalijepljeni izmet omekšaj vlažnom krpom, ne čupaj.","Duga dlaka: drži je kratko podrezanu ispod repa."]},
  {t:"Zašto ne prazniti kod kuće",s:["Zdrave vrećice ne treba prazniti, ni kod groomera.","Krivi pritisak može izazvati upalu ili puknuće vrećice.","Ako veterinar odredi redovito pražnjenje, neka ti on pokaže kako."]},
  {t:"Što pomaže",s:["Čvrsta stolica prazni vrećice sama. Pitaj veterinara za vlakna i hranu.","Zdrava težina i dovoljno kretanja."]}],
 ok:"Koža je čista i suha, bez jakog mirisa po ribi i bez otekline na 4 i 8 sati.",
 no:["Ne stišći analne vrećice sam","Bez parfemiranih maramica"],
 vet:["Struganje po podu, uporno lizanje ili bol pri nuždi","Oteklina, krv ili gnoj uz anus: isti dan","Bijela zrnca nalik riži oko anusa: trakavica"],
 tips:["Proljev kod dugodlakog psa: isperi mlakom vodom i osuši svaki put, koža se ondje brzo upali"],
 skills:["stoj","rukovanje"],
 tags:"guza stražnjica anus analne žlijezde struže po podu sanjka smrdi riba izmet scooting anal glands sacs bum bottom poop fishy smell",
 web:[["PDSA: začepljene analne žlijezde","https://pdsa.org.uk/pet-help-and-advice/pet-health-hub/conditions/blocked-anal-glands-in-dogs"]]},

{id:"hintimno",area:"straga",name:"Intimna higijena mužjaka i ženke",en:"dog sheath smegma vulva heat hygiene",pose:"side",prop:"",days:7,min:3,viz2:"",
 why:"Pas se najčešće sam održava čistim. Ti provjeravaš je li dlaka suha i je li iscjedak onakav kakav treba biti.",
 gear:"Meka krpa ili gaza, mlaka voda, za tjeranje perive gaćice",
 a:[["side","","shoulder","","Pas mirno leži na boku"],
    ["side","","shoulder","","Obriši samo vanjsku kožu i dlaku"],
    ["stand","","shoulder","","Ženka: uvijek od stidnice prema natrag"],
    ["stand","","shoulder","","Osuši, vlaga najviše smeta"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"}],
 parts:[{t:"Mužjak",s:["Malo žućkastog ili zelenkastog iscjetka na vrhu prepucija je normalno.","Obriši vrh i dlaku mlakom vodom, izvana. Ne ispiri iznutra.","Predugu dlaku na vrhu skrati, da ne ostaje mokra."]},
  {t:"Ženka",s:["Briši prema anusu, nikad obrnuto, da ne preneseš bakterije.","Ako je stidnica uvučena u nabor, taj nabor čisti i suši redovito."]},
  {t:"Tjeranje",s:["Otečena stidnica i krvav iscjedak su normalni, obično dva do tri tjedna.","Gaćice mijenjaj više puta dnevno i skini ih za nuždu i odmor.","Drži je na povodcu, podalje od mužjaka."]}],
 ok:"Dlaka suha, koža mirna, miris neprimjetan.",
 no:["Bez sapuna, dezinficijensa i ispiranja iznutra"],
 vet:["Ženka 1 do 2 mjeseca nakon tjeranja pije puno, povraća, troma je ili ima gnojan iscjedak: moguća gnojna upala maternice, odmah hitna","Penis se ne vraća u prepucij: hitno","Krv izvan tjeranja, puno iscjetka ili stalno lizanje","Pas se napinje, a ne može mokriti: odmah hitna"],
 tips:["Prvi dan tjeranja upiši u Dnevnik, sljedeće je obično za 6 do 8 mjeseci"],
 skills:["nabok","stoj"],
 tags:"penis prepucij smegma vulva stidnica tjeranje iscjedak gaćice sheath discharge heat season pants genitals pyometra",
 web:[["PetMD: zdravlje mužjaka","https://petmd.com/dog/general-health/dog-penis-heath-guide-everything-you-need-know"],["PetMD: zdravlje ženke","https://petmd.com/dog/general-health/dog-vaginal-health-guide-everything-you-need-know"]]},

{id:"hbuhe",area:"priroda",name:"Provjera na buhe i krpelje",en:"flea comb check dog ticks",pose:"sit",prop:"",days:1,min:5,viz2:"",
 why:"Krpelje traži nakon svake šetnje kroz travu ili šumu, a buhe čim se pas počne češće češati. Što ih prije nađeš, manja je šansa za bolest.",
 gear:"Gusti češljić za buhe, bijeli papir, zdjela s vodom i malo deterdženta",
 a:[["sit","","shoulder","","Prstima uz dlaku: glava, uši i vrat"],
    ["stand","","shoulder","","Pazusi, prepone i između prstiju"],
    ["stand","","shoulder","","Gusti češljić kod korijena repa"],
    ["stand","","none","","Crna zrnca na mokri papir: crvene li se, to su buhe"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"rest",at:"none"}],
 parts:[{t:"Gdje tražiti",s:["Krpelji: uši, vjeđe, usne, ispod ogrlice, pazusi, prepone, među prstima i ispod repa.","Buhe: korijen repa, trbuh i unutrašnja strana bedara."]},
  {t:"Buhe u kući",s:["Većina buha živi u okolini, kao jajašca i ličinke, a ne na psu.","Peri ležaj na najmanje 60 °C i usisavaj svaki dan nekoliko tjedana.","Tretiraj sve pse i mačke u kući, svakoga svojim sredstvom."]},
  {t:"Zaštita",s:["Ampulu, tabletu ili ogrlicu odaberi s veterinarom, prema kraju i godišnjem dobu.","U Hrvatskoj su krpelji aktivni i za toplijih zimskih dana.","Rok sljedeće zaštite upiši pod Zdravlje."]}],
 ok:"Na češljiću su samo dlake, a koža je bez ugriza i crnih zrnaca.",
 no:["Sredstvo za pse s permetrinom ubija mačke: drži ih odvojeno","Ne miješaj dva sredstva bez veterinara"],
 vet:["Krasta, ćelavo mjesto ili jak svrbež uz rep","Blijede desni kod šteneta s buhama: isti dan"],
 tips:["U sezoni pregledaj psa vani, prije ulaska u kuću"],
 skills:["rukovanje"],
 tags:"buha buhe krpelj krpelji svrbi češe paraziti flea fleas tick ticks itching parasites comb češljić",
 web:[["VCA: njega dlake i kupanje","https://vcahospitals.com/know-your-pet/grooming-and-coat-care"],["PDSA: kako izvaditi krpelja","https://www.pdsa.org.uk/pet-help-and-advice/pet-health-hub/conditions/how-to-remove-a-tick-from-a-dog-or-cat"]]},

{id:"hkrpelj",area:"priroda",name:"Vađenje krpelja",en:"remove tick dog tick hook tweezers",pose:"sit",prop:"",days:0,min:3,viz2:"krpelj",
 why:"Krpelja izvadi čim ga nađeš. Alat ide uz samu kožu, a tijelo krpelja ne smiješ stisnuti.",
 gear:"Kuka za krpelje ili pinceta tankog vrha, dezinficijens za kožu, posudica s poklopcem",
 a:[["sit","","shoulder","","Razdvoji dlaku da vidiš kožu"],
    ["sit","","shoulder","","Kuku podvuci tik uz kožu"],
    ["sit","","shoulder","","Okreći u jednu stranu dok ne popusti"],
    ["sit","","shoulder","","Očisti ubod i upiši datum"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"}],
 parts:[{t:"Kukom",s:["Uvuci krpelja u procjep, sa strane, tik uz kožu.","Okreći polako u jednom smjeru, bez povlačenja. Nakon nekoliko okreta sam popusti."]},
  {t:"Pincetom",s:["Uhvati krpelja što bliže koži, za glavu, a ne za tijelo.","Povuci ravno gore, polako i ravnomjerno. Pincetom ne okreći."]},
  {t:"Nakon toga",s:["Dezinficiraj ubod i operi ruke.","Krpelja zatvori u posudicu ili zalijepi ljepljivom trakom, ne gnječi ga prstima.","Ako je ostao komadić, ne kopaj. Koža ga obično sama izbaci.","Psa promatraj sljedeća dva do tri tjedna."]}],
 ok:"Mala crvena točka koja nestane za nekoliko dana.",
 no:["Bez ulja, laka za nokte, alkohola i plamena: krpelj tada ispusti više sline u ranu","Ne vadi ga prstima"],
 vet:["Tamna ili crvena mokraća, blijede desni, slabost ili visoka temperatura: odmah, moguća je babezioza","Šepanje, umor ili bez apetita u tjednima nakon uboda","Mjesto uboda otiče ili gnoji"],
 tips:["Kuku drži u torbici za šetnju"],
 skills:["rukovanje","brada"],
 tags:"krpelj krpelja izvaditi pinceta kuka ulje bolest babezioza piroplazmoza lyme tick remove tweezers hook babesia",
 web:[["PDSA: kako izvaditi krpelja","https://www.pdsa.org.uk/pet-help-and-advice/pet-health-hub/conditions/how-to-remove-a-tick-from-a-dog-or-cat"],["Merck Vet Manual: vađenje krpelja","https://www.merckvetmanual.com/integumentary-system/ticks/tick-removal"]]},

{id:"hklasje",area:"priroda",name:"Klasje i čičci nakon šetnje",en:"foxtail grass seeds dog check",pose:"paw",prop:"",days:1,min:4,viz2:"",
 why:"Osušeno klasje divljeg ječma ima kukice i kreće se samo prema naprijed. Uđe u šapu, uho ili nos i putuje sve dublje. Provjera traje dvije minute.",
 gear:"Češalj, pinceta, dobro svjetlo",
 a:[["paw","","paw","","Prvo šape, između svakog prsta"],
    ["sit","","shoulder","","Uši: podigni i pogledaj ulaz"],
    ["stand","","shoulder","","Čičke izvadi prstima, pa češljem"],
    ["stand","","shoulder","","Pazusi, trbuh i prepone"]],
 o:[{g:"touch",at:"paw"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"}],
 parts:[{t:"Provjera",s:["Od svibnja do rujna nakon svake šetnje kroz visoku suhu travu.","Šape, uši, oči, nos, pazusi, prepone i ispod repa."]},
  {t:"Vađenje",s:["Klas koji viri uhvati pincetom i izvuci cijeli, istim putem kojim je ušao.","Ako puca ili je pod kožom, ne kopaj. To je posao za veterinara."]},
  {t:"Kako spriječiti",s:["Dlaku među prstima i oko ušiju ljeti drži kratkom.","Drži se staze kad je trava suha."]}],
 ok:"Nema klasja u dlaci, pas ne liže šapu i ne trese glavom.",
 no:["Ne vadi ništa iz dubine uha, nosa ni oka"],
 vet:["Naglo i uporno kihanje, krv iz nosa","Pas odjednom trese glavom i drži je nakrivo","Zatvoreno, suzno oko: isti dan","Kvržica ili rupica među prstima"],
 tips:["Nakon šetnje pogledaj i svoje čarape: ako su pune klasja, pun je i pas"],
 skills:["rukovanje","sapa"],
 tags:"klas klasje osje vlasulja čičak trava ljeto sjemenka kihanje foxtail grass seed awn burr summer sneezing",
 web:[["UC Davis: klasje i psi","https://healthtopics.vetmed.ucdavis.edu/node/1646"]]},

{id:"hoprema",area:"oprema",name:"Zdjele, ležaj i igračke",en:"wash dog bowls bed toys",pose:"stand",prop:"",days:7,min:15,viz2:"",
 why:"Čist pas u prljavom ležaju brzo opet ima miris. Zdjela s ostacima hrane jedno je od mjesta s najviše bakterija u kući.",
 gear:"Vruća voda i deterdžent, perilica, blago sredstvo bez mirisa",
 a:[["stand","","none","","Zdjela za hranu: poslije svakog obroka"],
    ["stand","","none","","Zdjela za vodu: svaki dan, ne samo dolij"],
    ["down","","none","","Navlaku ležaja peri svaki tjedan"],
    ["down","","none","","Igračke jednom mjesečno, oštećene baci"]],
 o:[{g:"rest",at:"none"},{g:"rest",at:"none"},{g:"rest",at:"none"},{g:"rest",at:"none"}],
 parts:[{t:"Raspored",s:["Zdjela za mokru hranu: nakon svakog obroka. Za suhu hranu i vodu: svaki dan.","Ležaj i deke: jednom tjedno, a kod buha na 60 °C.","Igračke: jednom mjesečno ili čim su ljepljive.","Četke, ogrlica i ham: jednom mjesečno."]},
  {t:"Kako prati",s:["Zdjele spužvicom koju koristiš samo za psa, ili u perilici posuđa.","Tvrde igračke u vrućoj vodi s deterdžentom, dobro isperi.","Plišane u perilici, u vrećici, i potpuno osuši."]},
  {t:"Materijal",s:["Nehrđajući čelik i keramika bez pukotina lakše se peru od plastike."]}],
 ok:"Zdjela nije skliska pod prstima, a ležaj nema miris.",
 no:["Bez omekšivača i jakih mirisa na psećem ležaju","Bez eteričnih ulja i osvježivača uz psa"],
 vet:["Osip na bradi ili trbuhu koji se smiri kad promijeniš zdjelu ili ležaj"],
 tips:["Dvije navlake za ležaj: jedna u pranju, druga na ležaju"],
 skills:[],
 tags:"zdjela posuda ležaj krevet deka igračke pranje bakterije smrad bowl bed bedding blanket toys wash hygiene četka oprema",
 web:[["CDC: čišćenje opreme za ljubimce","https://www.cdc.gov/healthy-pets/about/cleaning-and-disinfecting-pet-supplies.html"]]},

{id:"hstene",area:"posebni",name:"Prva njega šteneta",en:"puppy first grooming bath handling",pose:"sit",prop:"",days:2,min:2,viz2:"",
 why:"Do otprilike 14. tjedna štene najlakše prihvaća nove stvari. Cilj sada nije čist pas, nego pas kojem je njega normalna i ugodna.",
 gear:"Mekana četka, sitne poslastice, podloga za lizanje",
 a:[["sit","","shoulder","Da!","Dodir od dvije sekunde i poslastica"],
    ["paw","","paw","","Svaki dan jedna šapa u ruku"],
    ["stand","","shoulder","","Tri poteza mekom četkom i kraj"],
    ["stand","","none","","Upoznaj suhu kadu prije vode"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"paw"},{g:"touch",at:"shoulder"},{g:"rest",at:"none"}],
 parts:[{t:"Raspored za prve tjedne",s:["Svaki dan jedan dio tijela: uši, usne, šape, rep. Dvije sekunde i poslastica.","Pokaži četku, češalj i ugašeni fen kao obične stvari u sobi."]},
  {t:"Prvo kupanje",s:["Tek kad je potrebno, u toploj sobi, mlakom vodom i kratko.","Šampon za štence, glavu samo vlažnom krpom, pa odmah osuši.","Većinom je dovoljno obrisati mrlju."]},
  {t:"Prvi put kod groomera",s:["Pitaj veterinara kad je cijepljenje dovoljno za salon.","Prvi put bez šišanja: upoznavanje, vaganje i poslastice."]}],
 ok:"Štene se opusti na dodir i samo nudi šapu ili bradu.",
 no:["Sredstvo protiv buha za odrasle pse ne stavljaj štenetu","Ne drži štene koje se otima: pusti ga i smanji zadatak"],
 vet:["Proljev, svrbež ili ćelave mrlje","Buhe na malom štenetu: brzo postane slabokrvno"],
 tips:["Radi nakon igre i nužde, kad je pospano"],
 skills:["rukovanje","podloge","dodir"],
 tags:"štene štenad prvo kupanje malo beba puppy first bath grooming handling socijalizacija",
 web:[["Purdue: četkanje psa (PDF)","https://caninewelfare.centers.purdue.edu/wp-content/uploads/2026/04/brushing-your-dog.pdf"],["VCA: njega dlake i kupanje","https://vcahospitals.com/know-your-pet/grooming-and-coat-care"]]},

{id:"hsenior",area:"posebni",name:"Njega starijeg i bolesnog psa",en:"senior dog grooming arthritis care",pose:"down",prop:"",days:3,min:5,viz2:"",
 why:"Stariji pas teže dohvaća zadnji dio tijela, nokti mu brže rastu od trošenja, a koža je tanja. Treba mu kraća i češća pomoć.",
 gear:"Debela neklizajuća prostirka, meka četka, maramice za pse, balzam za laktove",
 a:[["down","","shoulder","","Radi dok leži na mekom"],
    ["down","","paw","","Nokte češće, jer se manje troše"],
    ["side","","shoulder","","Laktovi i kukovi: traži žuljeve i ranice"],
    ["stand","","shoulder","","Drži ga čistim i suhim ispod repa"]],
 o:[{g:"touch",at:"shoulder"},{g:"touch",at:"paw"},{g:"touch",at:"shoulder"},{g:"touch",at:"shoulder"}],
 parts:[{t:"Bez boli",s:["Kratko, uz pauze. Nogu ne isteži više nego što pas sam može.","Ako dobiva lijek protiv bolova, njegu planiraj kad djeluje."]},
  {t:"Koža i pritisak",s:["Pas koji puno leži treba debeo ležaj i okretanje svakih nekoliko sati.","Laktove maži balzamom za pse, a svaku otvorenu ranicu pokaži veterinaru."]},
  {t:"Curenje mokraće",s:["Kožu odmah obriši i osuši, a pelenu mijenjaj čim je mokra.","Inkontinencija se često može liječiti, pa je spomeni veterinaru."]}],
 ok:"Koža cijela, bez crvenih mjesta na laktovima i kukovima, a pas rado ostaje ležati.",
 no:["Bez dugog stajanja na skliskom podu","Bez ljudskih lijekova protiv bolova: mnogi su za pse otrovni"],
 vet:["Nova kvržica, miris iz usta ili nagla promjena dlake","Otvorena rana na laktu ili kuku","Pas se prestao lizati i održavati"],
 tips:["Povišena podloga čuva i tvoja leđa, ali psa nikad ne ostavljaj samog na njoj"],
 skills:["mjesto","nabok"],
 tags:"stari pas senior artritis zglobovi nepokretan pelene žulj lakat inkontinencija senior old arthritis incontinence elbow callus sores",
 web:[["VCA: njega dlake i kupanje","https://vcahospitals.com/know-your-pet/grooming-and-coat-care"]]}
];
/* hrvatski naziv ostaje dostupan i na engleskom (naslov podsjetnika u kućanstvu je hrvatski ključ) */
D.care.forEach(g => Object.defineProperty(g, "hr", {value: g.name}));
Object.assign(D.vid, {
 "hpregled": [
  [
   "Pregled psa kod kuće",
   "Hhz_d0FAeio",
   ""
  ]
 ],
 "hoci": [
  [
   "Kako pravilno očistiti pseće oči",
   "uhiYm8L_TEQ",
   ""
  ]
 ],
 "hnjuska": [
  [
   "Čista i zdrava brada šnaucera",
   "o6YuPLDjJZs",
   ""
  ]
 ],
 "hnabori": [
  [
   "Brisanje kožnih nabora",
   "PYzgEJrqjwI",
   ""
  ]
 ],
 "hlinja": [
  [
   "Četkanje psa s dvostrukom dlakom (Laura Pietrzyk)",
   "5M8J8wQ5IHQ",
   ""
  ]
 ],
 "hkupka": [
  [
   "Kako okupati psa kod kuće",
   "mem_qwkgKSo",
   ""
  ],
  [
   "Kupanje velikog psa kod kuće",
   "d3FvmVjKzlw",
   ""
  ]
 ],
 "hintimno": [
  [
   "Savjeti za higijensko podrezivanje",
   "B0cdbUGhA6M",
   ""
  ]
 ],
 "hklasje": [
  [
   "Kako pregledati psa na klasje",
   "9u46VNKMLds",
   ""
  ],
  [
   "Zašto je klasje opasno i kako pregledati šape",
   "2sJZpYd53Dg",
   ""
  ]
 ],
 "hstene": [
  [
   "Dodir i njega za štence, korak po korak",
   "AoM9tis3t2c",
   "Kikopup"
  ]
 ],
 "hsenior": [
  [
   "Njega starijeg psa bez boli",
   "5-KqpqMqfzk",
   ""
  ]
 ],
 "husi": [
  [
   "Kako očistiti pseće uši (veterinarska tehničarka)",
   "nkh6yugdjnU",
   ""
  ],
  [
   "Čišćenje ušiju i sprječavanje upale (dr. Marc Smith)",
   "mmX0WUXP3IU",
   ""
  ]
 ],
 "hzubi": [
  [
   "Pranje zubi psa",
   "mr4XthkF4sE",
   "Cornell"
  ],
  [
   "Pranje zubi psa, savjeti veterinara",
   "F6S50BZU1D0",
   "AKC"
  ]
 ],
 "hcetka": [
  [
   "Četkanje u slojevima",
   "vY-Vzc-1nU0",
   ""
  ],
  [
   "Savjet: pas koji voli četkanje",
   "dyBHCIEeZyc",
   "Kikopup"
  ]
 ],
 "hcvor": [
  [
   "Četkanje u slojevima",
   "vY-Vzc-1nU0",
   ""
  ]
 ],
 "hnokti": [
  [
   "Reci „da” rezanju noktiju",
   "unjAZ6SSGBs",
   ""
  ],
  [
   "Brusna daska za nokte",
   "3VL3uti1WDE",
   ""
  ]
 ],
 "hsape": [
  [
   "Podrezivanje dlake na šapama",
   "hiH2uc3tSyM",
   ""
  ]
 ],
 "hsisanje": [
  [
   "Podrezivanje dlake na šapama",
   "hiH2uc3tSyM",
   ""
  ]
 ],
 "hstraga": [
  [
   "Začepljene analne žlijezde",
   "JzA8VzAET18",
   "PDSA"
  ]
 ],
 "hkrpelj": [
  [
   "Kako izvaditi krpelja",
   "sGDN5IAyngA",
   "PDSA"
  ]
 ],
 "hbuhe": [
  [
   "Kako izvaditi krpelja",
   "sGDN5IAyngA",
   "PDSA"
  ]
 ],
 "hprvi": [
  [
   "Tri savjeta za kooperativnu njegu",
   "TEwjcIeNCUU",
   ""
  ]
 ],
 "hsuho": [
  [
   "Tehnika sušenja dlake",
   "nd-ecACtG8g",
   ""
  ]
 ]
});
