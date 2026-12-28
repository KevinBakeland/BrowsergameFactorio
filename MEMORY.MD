# Fabriek.io — werknotities

## Geïllustreerde documentatie (2026-12-28)
Plan op verzoek. Maak een spelersgids met echte screenshots en breid het technische overzicht uit. Link beide vanuit de README.
De singleplayer-tutorial is via Chrome op een lokale server doorlopen. De voorbeeldfabriek produceerde koperdraad in de uitvoerkist. In de gids staan zes beelden van de tutorial, crafting, oven, stroom, productielijn en onderzoek.
Alle zes screenshots zijn visueel gecontroleerd op 1440 × 900. De 52 interne documentverwijzingen, README-link en git diff --check slagen.


## Interactieve tutorial en pijpbochten (2026-12-16)
Publiceer de interactieve singleplayer-tutorial, voorbeeldfabriek, gecorrigeerde stroomwaarschuwingen en automatisch aansluitende pijpen op origin/master.
Via de gameserver getest: gescheiden werelden, alle vijf oefeningen, handmatige voortgang, inventarisregels, teleport naar de voorbeeldfabriek, productie van koperdraad en stroomstatus bij een afgeronde reserve van nul. De aansluitlogica voor pijpen en machinepoorten is afzonderlijk getest. De browserweergave van de pijpbochten en installatie op de VM zijn nog niet gecontroleerd.

## Publicatie van gameplayverbeteringen (2026-12-15)
Plan op verzoek. Publiceer de kistfix, waarschuwingen, startinserter, animaties, stapelbediening, zoomfix en mijnbereik samen op origin/master.
De multiplayer-, kist-, autocrafter-, pijp-, stroom- en spelhulptests slagen. De tickmeting op wereldzaad 1337 gaf 20 positie-updates per seconde. Syntaxis en controle op sleutels in publicatiebestanden slagen. De echte VIVES-dienst is bij deze publicatie niet gebruikt.


## Mijnbereik (2026-12-15)
Plan op verzoek. Vergroot het mijnbereik van 1,6 naar 2 tegels en controleer de afstand op een echte testserver.
De nieuwe afstand geldt voor erts, hout en rotsen. Oprapen behoudt de eerdere afstand via een eigen constante. Op wereldzaad 1337 lukte kolen mijnen vanaf 1,71 tegels en stopte het buiten twee tegels. De multiplayersmoketest, JavaScript-syntaxis en git diff --check slagen.


## FPS-dip tijdens zoomen (2026-12-15)
Plan op verzoek. Hergebruik vooraf getekende kaartdelen op alle zoomniveaus, met een scherpe, begrensde cache voor ingezoomd terrein. Vergelijk de frametijden in Chrome.
De client gebruikt kaartdelen van 32 pixels per tegel bij uitzoomen en 64 bij inzoomen. Bij bouwen of mijnen worden beide caches bijgewerkt. Het vullen blijft per frame begrensd.
Op wereldzaad 1337 in Chrome zes zoomniveaus gemeten bij de spawn en in dicht bos. Bij 1,47× daalde de mediane tijd tussen frames bij de spawn van 42,6 naar 6,9 ms en in het bos van 105,9 naar 6,9 ms. De laagste zoom bij een koude cache heeft nog een korte opbouwtijd. Beide caches verversen na bouwen en bomen kappen. Wateranimatie, multiplayersmoketest, JavaScript-syntaxis en git diff --check slagen.


## Klikacties voor stapels (2026-12-15)
Plan op verzoek. Voeg halveren en één item neerleggen toe aan inventaris en machines, en laat rechtsklik met items aan de cursor ook één item op de grond leggen. Behoud de bestaande snelkoppeling voor gebouwen en gebruik Shift+rechtsklik om gebouwstapels te splitsen.
De server voert de rechtsklik uit op basis van de actuele cursor. De linkermuisknop pakt hele stapels op, legt ze neer en ondersteunt slepen tussen slots. In de interface, README en spelhandleiding staat de bediening.
In Chrome op zaad 1337 getest met een oneven stapel, naar een inventarisvak, kist, oven en de grond, plus bouwen en slepen. Volle en onverenigbare slots apart gecontroleerd. De multiplayer-, kist-, autocrafter- en stroomtests, JavaScript-syntaxis en git diff --check slagen.


## Startinserter en machineanimaties (2026-12-15)
Plan op verzoek. Geef nieuwe spelers een Burner Inserter en maak werkende miners, ovens en assemblers zichtbaar met eenvoudige Canvas-animaties.
De README, spelhandleiding en AI gebruiken de nieuwe startinventaris. De server stuurt activiteitswijzigingen en de browser tekent boorstof, vonken en draaiende tandwielen.
Op wereldzaad 1337 zijn de startinventaris en het aan- en uitgaan van de miner en oven live in Chrome gecontroleerd. De assembleranimatie is in dezelfde browser met teststatus gecontroleerd en de servertick is afzonderlijk getest op productie, stroomuitval en doorwerken. De multiplayer-, kist-, autocrafter- en spelhulptests, syntaxis en git diff --check slagen.


## Waarschuwingen bij machines (2026-12-15)
Plan op verzoek. Plaats stroom- en brandstofsymbolen tegen de bovenrand van de machine en controleer de positie bij verschillende zoomniveaus.
De waarschuwing gebruikt de echte voetafdruk. In Chrome op een testserver met zaad 1337 zijn 15 posities gemeten bij drie zoomniveaus. Dat dekt vier machinetypes en een positie voorbij tegel 99 op beide assen. JavaScript-syntaxis en git diff --check slagen.


## Onzichtbare kistinhoud via inserter (2026-12-15)
Plan op verzoek. Reproduceer de overdracht van band naar kist, herstel het artikeltype en controleer of het artikel uit de kist terug te pakken is.
Op de echte gameserver met wereldzaad 1337 gereproduceerd. De oven stond met een numeriek banditem-ID in de kist.
Inserters gebruiken nu voor banditems het artikeltype uit res. De nieuwe WebSocket-test faalde voor de fix en slaagde daarna tweemaal. De oven verschijnt met de juiste soort in de kistupdate en kan worden teruggepakt. De multiplayersmoketest, JavaScript-syntaxis en git diff --check slagen. Geen browsertest uitgevoerd.


## Publicatie naar master (2026-12-15)
Plan op verzoek. Publiceer alle openstaande projectwijzigingen op origin/master na controle.
De vier gameplaytests en de tickmeting draaiden elk op een eigen server met zaad 1337. Alle slaagden, met 19,8 positie-updates per seconde. Ook de spelhulptest met modelmock, JavaScript-syntaxis en de controle op sleutels in publicatiebestanden slaagden. Bij deze publicatieronde zijn de browser en de VIVES-dienst niet opnieuw getest.


## Projectuitleg (2026-12-15)
Plan op verzoek. Maak een aparte uitleg van de belangrijkste bestanden en bibliotheken en link die vanuit de README.
De uitleg staat in PROJECTUITLEG.md. Alle 22 documentlinks, de README-link en de npm-afhankelijkheden zijn gecontroleerd. De witruimtecontrole en git diff --check slagen.


## Struiken en lang gras (2026-12-15)
Goedgekeurd plan. Voeg decoratieve struiken en lang gras toe op grasland. Houd deze begroeiing doorloopbaar en ruim haar definitief op onder een geplaatst gebouw. Spelers die later verbinden zien dezelfde kale plekken.

- De server genereert een afzonderlijke decoratielaag met grasplukken en struiken op grasland. Bouwen verwijdert begroeiing onder de volledige voetafdruk. De client ververst de kaartcache. Een nieuwe verbinding ontvangt de actuele decoratielaag.
- Op zeven wereldzaden gecontroleerd dat begroeiing op doorloopbare grond zonder mijnvoorraad staat. In Chrome vóór en na het bouwen en slopen van een 2×2-boiler bekeken. Ook herverbinden behoudt de kale plek. De WebSocket-tests en de spelhulptest slagen. De losse tickmeting gaf 19,8 positie-updates per seconde. Syntaxis en `git diff --check` slagen.

## Opdracht 10 en 11 · tools en spelhandleidingen (2026-12-15)
Goedgekeurd plan. Breid de bestaande privéchat uit met alleen-lezen toegang tot de eigen inventaris en positie en met het opzoeken van goedgekeurde Markdown-spelhandleidingen. Gebruik dezelfde begrensde tooluitvoering voor een terminalexperiment.

- De Node-server geeft het model vier alleen-lezen tools. De WebSocket-sessie bepaalt wiens positie en inventaris gelezen worden. `get_recipe` gebruikt de echte craftinggegevens. `search_docs` en `read_doc` werken met een vaste lijst uit `game-docs/`, daarna toont de privéchat de werkelijk gelezen bronnen. De spelhulp bewaart per speler alleen de gewone gespreksbeurten. Een vraag heeft maximaal vier modelaanvragen en zes toolaanroepen.
- `node experiments/llm/tools.js --one-tool` demonstreert spelerstatus en dezelfde opdracht zonder vlag combineert die met een recept. Geladen VIVES-sleutel vereist voor live antwoorden.
- `node tests/game-helptest.js`, Chrome via de echte WebSocket met een modelmock en de vijf bestaande servertests slagen. Getest op frisse spelerstatus, gescheiden gesprekken, documentbronnen, ongeldige argumenten, verboden document-ID’s en toollimieten. Syntaxis en `git diff --check` slagen. De echte schooldienst is niet gebruikt omdat de sleutel in deze terminal ontbreekt.

## Opdracht 06 · projectskills (2026-12-15)
De GitHub-workflowskill legt vast hoe je wijzigingen beoordeelt, relevante tests kiest, een commit voorbereidt en na toestemming publiceert. De tweede skill beschrijft hoe je wijzigingen aan Fabriek.io via de echte gameserver verifieert. Beide staan onder `.agents/skills/`.

De metadata, mapnamen en projectverwijzingen zijn lokaal gecontroleerd. De gebruiksdemonstratie in twee nieuwe VS Code-chats staat nog open. Roep `github-workflow` eerst expliciet aan voor een Git-review. Vraag in de tweede chat om dezelfde review zonder de skill te noemen en kijk of VS Code de skill vanzelf laadt. Gebruik daarna een apart verzoek voor de commit en push.

## Minder kliffen en toegankelijke binnenruimtes (2026-12-15)
Goedgekeurd plan. Verspreid ongeveer tien formaties over de kaart, met twee grotere hoefijzervormige kliffen en kleinere, losse randen. Behoud open ingangen en controleer de routes vanaf de spawn.

- De generator probeert tien formaties te plaatsen met minstens 48 tegels tussen hun centra. Twee grotere hoefijzers omsluiten gras rond een vrije ingang. De generator reserveert het looppad tot binnenin en controleert bereikbaarheid vanaf de spawn voordat een klif geplaatst wordt. De andere formaties zijn korte, losse randen.
- Bij 31 wereldzaden verschenen 9–10 formaties en vier toegankelijke grotere kliffen. De bewegingslogica is getest door op zaad 1337 via alle vier ingangen naar binnen en weer buiten te lopen. De klifwand blijft onbebouwbaar. Chrome toonde de ingang en binnenruimte op 0,62×. Na de verlaging naar twee is de generatie opnieuw getest op 31 wereldzaden. Elk had precies twee bereikbare binnenruimtes en in totaal negen of tien formaties. Alle vijf WebSocket-tests, syntaxis en `git diff --check` slagen.

## Steilere en rafeligere klifranden (2026-12-15)
Goedgekeurd plan. Teken een smalle gebroken rotsrand boven donkere klifvlakken met verticale scheuren, schaduw en steenschilfers. Behoud de wereldindeling, doorgangen en rotsblokken.

- De Canvas-tekening volgt de buitenranden van kliftegels. Smalle lichte bovenranden, donkere rotsvlakken met breuklijnen en puin geven diepte. De bovenkant sluit aan op de graskleur. Randen lopen taps toe bij bochten.
- Op kaartzaad 1337 in Chrome bekeken op 0,85×. Rechte klifdelen, bochten en de doorgang renderen zonder browserfouten. Alle vijf WebSocket-tests, JavaScript-syntaxis en `git diff --check` slagen.

## Natuurlijke kliffen en grote rotsen (2026-12-15)
Goedgekeurd plan. Maak klifranden grilliger met brede plateaus en behoud hun doorgangen. Voeg 2×2-rotsen toe als één obstakel, met meer steen en bonuserts en vier tegels die tegelijk vrijkomen.

- Klifranden krijgen onregelmatige verbredingen. Aangrenzende tegels delen plateaus met steile rotsvlakken langs de buitenkant en losse steentjes aan de voet. De generator bewaart de geplande doorgangen en controleert bereikbaarheid.
- Grote rotsen beslaan 2×2 tegels en delen één tekening, mijnvoorraad en ertsbonus. Ze leveren 16–28 steen en één bonusstapel van 3–6 kool, ijzererts of kopererts. Het standaardwereldzaad heeft 39 grote rotsen.
- Wereldgeneratie op 25 zaden getest op bereikbaarheid, rotsoppervlakken, olie-footprints en determinisme. De productiecode bevestigt blokkeren, breken, één ertsbonus en gelijktijdig vrijkomen van vier bouwtegels. In Chrome de klifranden en de grote rots op een kaartdeelgrens bekeken. Alle vijf WebSocket-tests, JavaScript-syntaxis en `git diff --check` slagen.

## Rotsblokken en kliffen (2026-12-15)
Goedgekeurd plan. Vul open gebieden met verschillende breekbare rotsblokken die steen en een willekeurige ertsbonus geven. Voeg grillige onbebouwbare klifranden met doorgangen toe. Houd de spawn en routes naar starterts bereikbaar.

- De generator vult open gras met losse rotsblokken en groepjes en plaatst gebogen klifranden met doorgangen van twee of drie tegels. Een deel van de randen ligt bij meren. Rotsen en kliffen blokkeren lopen, rijden en bouwen. De generator controleert bereikbaarheid vanaf de spawn en houdt de spawn, olie-footprints en bestaande grondstoffen vrij.
- Rotsblokken geven vier tot acht steen en bij de laatste slag één tot drie kool, ijzererts of kopererts. Breken laat gras achter. Bij een volle inventaris valt overtollige ertsbonus op de grond.
- Op 25 wereldzaden gecontroleerd op determinisme, bereikbaarheid en olie-footprints. De productiecode is getest op botsingen voor spelers en auto's, plaatsing, breken, volle inventaris, eenmalige ertsbonus en bouwen op vrijgekomen gras. De obstakelweergave is uitgezoomd bekeken in Chrome. Alle vijf WebSocket-tests, JavaScript-syntaxis en `git diff --check` slagen.

## Schaarse olie en natuurlijke bossen (2026-12-15)
Goedgekeurd plan. Verspreid ongeveer 10–12 oliegroepen over de kaart, met drie of vier afzonderlijke bronnen per groep. Laat bossen als onregelmatige gebieden met open plekken en verschillende groottes groeien en houd de spawn vrij.

- De generator kiest verspreide oliecentra over de hele kaart. De groepen bevatten drie of vier bronnen, met minimaal vier tegels tussen bronnen op minstens één as. De bosdichtheid varieert over de hele kaart, met kleinere open plekken en grillige randen. Er staan geen bomen binnen tien tegels van het spawnpunt.
- Bij 47 wereldzaden telde de kaart telkens 10–12 oliegroepen. Getest op groepsgrootte, onderlinge afstand, water bij pumpjacks, opbrengst, boomvoorraad, vrije spawn en determinisme. Wereldzaad 1337 telt 11 groepen met samen 40 bronnen. De bosverdeling is uitgezoomd in Chrome bekeken en alle vijf WebSocket-tests slagen. Syntaxis en `git diff --check` slagen.

## Camera volgen en meer grondstoffen (2026-12-15)
Goedgekeurd plan. Laat de camera op elk zoomniveau de speler volgen. Geef elke gewone ertstegel 200 eenheden, genereer per soort 7–10 verspreide velden en plaats olie in groepen van drie of vier bronnen met ruimte voor afzonderlijke pumpjacks.

- De camera blijft de speler of diens auto volgen op elk zoomniveau. Een gewoon ertsveld bevat 200 eenheden per tegel. De generator voegt één gewoon veld per grondstof toe. Oliegroepen tellen drie of vier bronnen, met minimaal vier tegels afstand op ten minste één as. De olieopbrengst per bron blijft 18–32 per seconde.
- Bij 40 wereldzaden nam het aantal gewone velden toe van 1.323 naar 1.476 (+11,6%). Alle 1.920 groepen hadden drie of vier bronnen. Gecontroleerd op droge 3×3-plaatsingsruimte, onderlinge afstand, olieopbrengst en ertsvoorraad. Chrome bevestigde uitzoomen en blijven volgen in een kaarthoek op 0,45× met gesimuleerde spelerposities. Alle vijf WebSocket-tests, de syntaxiscontrole en `git diff --check` slagen.

## Grotere wereld, startinventaris en scrollen (2026-12-15)
Goedgekeurd plan. Verdubbel beide kaartzijden naar 240×180 tegels, geef nieuwe spelers één Burner Miner, één oven en één gewone inserter en beperk wereldzoom tot het speelveld. Controleer bereikbare startertsen en scrollen in de menu's.

- De wereld telt 240×180 tegels. Meren behouden hun schaal en ontbrekende startertsen krijgen een bereikbaar veld op droge grond rond de spawn. Nieuwe spelers beginnen binnen de spawntegel en ontvangen één Burner Miner, één oven en één gewone elektrische inserter. De kaartzoom reageert alleen op het muiswiel boven het speelveld.
- Alle vier startertsen waren bereikbaar bij 77 geteste wereldzaden. Chrome bevestigde de startinventaris, scrollen in het craftmenu zonder kaartzoom en zoomen op het speelveld. De vijf WebSocket-tests slaagden, inclusief de aangepaste kaartopstelling voor water, stoom en stroom. Syntaxis en `git diff --check` slagen.

## Opruiming van de projectstructuur (2026-12-15)
Goedgekeurd plan. Verwijder de verouderde testserver en de tijdelijke craftscripts, haal de ongebruikte functie `inRange` weg en groepeer de bruikbare tests in `tests/`. Werk de README bij en draai de tests tegen de huidige server.

- Vijf bruikbare scripts staan samen onder `tests/`. Ze gebruiken `PORT` en kunnen op aparte instanties van de echte gameserver draaien. De oude testserver, de daarvan afhankelijke timingtest en het tijdelijke craftscript zijn verwijderd. Ook `inRange` in `server/index.js` is verwijderd. De README bevat de actuele mapindeling en testcommando's.
- Alle vijf scripts liepen succesvol op afzonderlijke verse servers met zaad 1337. De tickmeting rekent nu met werkelijk verstreken tijd en registreerde 20,4 positie-updates per seconde. Syntaxis van alle project-JavaScript en `git diff --check` slagen.

## Gebouwen en auto's oprapen na sloop (2026-12-15)
Goedgekeurd plan. Laat gebouwen en auto's die uit een inventaris zijn geplaatst als voorwerp op de grond vallen. Gebruik de bestaande optie om voorwerpen op te rapen. Inhoud en brandstof vallen apart. De bestaande sloopregels voor bezette auto's en gratis cheatgebouwen blijven gelden.

- Een uit de inventaris geplaatst gebouw valt op het midden van het vloeroppervlak. Een auto valt op zijn actuele positie. Bij overlappende voorwerpen kiest de klik het bovenste item, zodat de machine of auto vóór de onderliggende inhoud kan worden opgeraapt.
- Productiehandlers getest op plaatsen, slopen, erop aflopen en oppakken met een tweede speler, volle inventaris, herplaatsen, losse inhoud en brandstof, cheatgebouwen en het slopen van een verplaatste auto na uitstappen. De Canvas-klikhandler is apart getest op overlappende items. JavaScript-syntaxis en `git diff --check` slagen. Geen visuele browsertest uitgevoerd.

## Zuinigere stoomstroom (2026-12-15)
Goedgekeurd plan. Verdubbel de elektriciteit per kool, behoud het maximale generatorvermogen en stop stoomverbruik als het net vol of losgekoppeld is. Controleer verbruik en hervatten onder belasting.

- De boiler maakt per twee seconden tien stoom uit één water en één kool of twee hout. De generator levert twee energie per stoom en maximaal vijf energie per seconde. Hij neemt alleen stoom af voor de beschikbare ruimte in het net. Een volle stoomketen stopt daardoor ook de boiler.
- Productiecode getest op vermogen, gedeeltelijk volle en losgekoppelde netten, hout, respect voor buffercapaciteit, twintig gesimuleerde minuten zonder extra verbruik bij volle buffers en automatisch hervatten bij stroomvraag. De bestaande stroom- en pijptest slaagde op een lokale server. JavaScript-syntaxis en `git diff --check` slagen. De aangepaste panelen zijn niet visueel getest.

## Burner miner en burner inserter (2026-12-11)
Goedgekeurd plan. Voeg vanaf de start craftbare varianten toe volgens de bestaande miner en inserter. Gebruik hout en kool zonder aansluiting op het stroomnet. Ondersteun handmatig vullen, banden en inserters en test verbruik en hervatten.

- De burner miner gebruikt het 2×2-ertsvoetprint en de uitvoerbuffer van de miner. De burner inserter gebruikt het bereik en de snelheid van de gewone inserter. Beide zijn direct craftbaar. Eén hout geeft vijf werkbeurten en één kool tien. Een inserter verbruikt bij oppakken en kan daarna een geblokkeerde afgifte opnieuw proberen op dezelfde lading. Het brandstofslot accepteert maximaal 100 stuks van één soort tegelijk. Onverbrande brandstof komt vrij bij sloop.
- Gecontroleerd met de productiecode: stilstand zonder brandstof, hout en kool, hervatten, handmatig vullen en terugpakken, aanvoer per band en inserter, volle buffer en geblokkeerde uitvoer. De echte server levert beide recepten zonder onderzoeksvereiste. De bestaande multiplayer-smoketest, JavaScript-syntaxis en `git diff --check` slagen. De machinepanelen zijn niet visueel in een browser gecontroleerd.

## README (2026-12-01)
Goedgekeurd plan: documenteer in de README de spelinfo, de bestandsindeling en de startstappen.

- Begonnen als `README.txt`, nadien **omgezet naar `README.md`** (Markdown, beter leesbaar: koppen, tabellen voor config/toetsen/chat, codeblocks, een boom-overzicht van de mappen). `README.txt` is verwijderd.
- De startstap "server starten" bevat de (door de gebruiker aangepaste) PowerShell-regels om `VIVES_LLM_API_KEY` privé in te laden via `Read-Host` + `npm start`. De omgevingsvariabelenaam `VIVES_LLM_API_KEY` is geverifieerd in `server/game-help.js`.
- Inhoud: vereisten (Node >= 16), `npm install` + `npm start`, openen op `http://localhost:3000`, omgevingsvariabelen `PORT`/`WORLD_SEED`/`VIVES_LLM_API_KEY`, toetsen (WASD, I/C/T/F/E/Y, 1..0 hotbar, `/ai`, `/cheat`), spelinhoud, mappenstructuur, dat `client/industry.js` + `client/belt-paths.js` door server én client worden gebruikt (server herstarten na wijziging), interne werking (20 TPS, 120x90 wereld, `rebuildNets`).
- Bronnen gecontroleerd: `package.json`, `server/index.js` (start, PORT/SEED, tick-loop, static-serve op `client/`), `server/world.js` (MAP_W/H, tegelcodes), `client/index.html` (scriptvolgorde + UI), `client/game.js` (DEFAULT_BINDS), `server/game-help.js` (VIVES_LLM_API_KEY).
- Git: op verzoek gecommit (`f7e6f0d`) en gepusht naar `origin/master` (github.com/KevinBakeland/BrowsergameFactorio). Gecommit: `client/game.js`, `client/industry.js`, `MEMORY.MD`, `README.md` (nieuw), `_ticktest.js` (nieuw). `README.txt` verwijderd in dezelfde commit. Werkmap daarna schoon; `master` = `origin/master`.

## Elektrische draden tussen stroompalen (2026-12-01)
Goedgekeurd plan: teken op de client draden tussen stroompalen die daadwerkelijk aan elkaar gekoppeld zijn, zodat je op een oogafstand ziet welke palen in één net zitten en waar de palen te ver uit elkaar staan (en dus géén net vormen). Alleen op de client; de server-netlogic blijft ongewijzigd.

- Nieuwe functie `drawPowerWires(cx, cy, ts, t)` in `client/game.js`, aangeroepen in de draw-loop net vóór de machine-tekening zodat de draden achter de palen liggen. Het verzamt alle palen (`Industry.poles[b.type]` met `b.net != null`), berekent hun centrum via het footprint-formaat (`x + size/2`, dus size-2 paal = 2 tegels) en tekent tussen twee palen een zacht zakkende quadratic-lijning alleen als ze in hetzelfde net zitten ÉÉN binnen elkaars bereik (`hypot <= min(reachA, reachB)`) — zelfde test als `rebuildNets` op de server. De draad gloeit goudsgeel als het net energie heeft (`netEnergy[net] > 0`) en is anders grijs. Er is viewport-culling op de aanslagpunten.
- De aanslagpunt ligt bij de kop van de paal (iets boven het tegelmidden), waar de bestaande knop/dwarsbalk staat, zodat de draad in de paal loopt.
- Bug bevonden en opgelost tijdens het testen: de basispaal `pole` staat níét in `Industry.buildings` (alleen `pole_medium`/`pole_big`), dus `Industry.buildings[b.type].size` crashte per frame. Opge lost met optionele chaining (`?.size || 1`).

## Minder dubbele draden + grotere paal-koppeling (2026-12-01)
Twee opvolgende aanpassingen op verzoek: (1) in één net met veel palen zag het web van draden er rommelig uit; (2) de gewone stroompaal kon alleen coupleren als ze bijna naast elkaar stonden.

- (1) `drawPowerWires` in `client/game.js` gebruikt nu Kruskal (union-find) per net over de geldige kanten (zelfde net + binnen bereik), gesorteerd op afstand: per net één minimale spanboom, dus geen dubbele draden of lusjes. Voor een rechte lijn van palen ontstaat nu één lange keten in plaats van een dicht web. De draadkleur/gloed en zakkende curve blijven dezelfde.
- (2) `pole.reach` in `client/industry.js` van 1.5 naar 2.5. Server en client delen dit bestand (server require `../client/industry`), dus de echte net-aansluiting (`rebuildNets`) én de draden-tekening veranderen tegelijk. Server moest voor de werking worden herstart.
- Git: geen commit/push (niet gevraagd).

- Gecontroleerd: (1) in Chrome met 16 medium-palen in één net vielen 34 geldige kanten terug naar een minimale boom (geen web); screenshot `_vizboom.png`. (2) `node --check` slagt voor client en server. Een tijdelijk script laadde de echte `client/industry.js` en bevestigde dat `pole.reach` nu 2.5 is en palen op afstand 2.0 (1 tegel ertussen) én op de schuine hoek (2.24) coupleren, maar op 2.83/3.0 niet. Syntaxis slagt. Het tijdelijke script is verwijderd.
- Nog niet getest: de nieuwe bereik door daadwerkelijk via de bouwbalk geplaatste gewone palen in een live fabriek (hier logisch + via de geladen module verifieerd, niet via een echte bouw). Server draait nu op poort 3000 (leeg wereld).

- Gecontroleerd in Chrome met de lokale gameserver (zaad 1337): twee basispalen op 1 tegel in één net kregen een gouden draad, een paal in een ander net ernaast en een paal ver buiten bereik in hetzelfde net kregen géén draad. Screenshot `_vizdraden.png`. Syntaxis van `client/game.js` en `server/index.js` slagen (`node --check`).
- Nog niet getest: echte draden via daadwerkelijk geplaatste palen in een live fabriek (hier tijdelijk via client-side geteste palen), en het uiterlijk bij grote netten met veel palen (prestaties/visuele dichtheid). Server is nu gestart op poort 3000; herstart geeft een leeg wereld.

## Muziek en fabrieksgeluiden (2026-12-01)
Goedgekeurd plan: voeg een originele industriële soundtrack en spelgeluiden toe, met een dempknop die de keuze onthoudt. Start audio vanuit een gebruikersactie en koppel effecten aan bevestigde acties.

- De browser speelt een originele Web Audio-soundtrack met 32 maten en zachte synthlagen. Er zijn geluiden voor bouwen, slopen, erts mijnen, hout kappen, handcraften en onderzoek afronden. Bouw-, sloop- en mijngeluiden worden zachter op afstand. De dempknop onthoudt de keuze en audio pauzeert in een verborgen tabblad.
- Chrome en een aparte lokale gameserver bevestigden echt audiosignaal, hout hakken, een kist craften, bouwen en slopen, het onderzoekssignaal met testdata en dempen met behoud van keuze na herladen. Syntaxis en `git diff --check` slagen. Mobiele audio en het volledige muziekstuk zijn niet beluisterd. Herstart de gameserver voor de bevestiging van afgeronde crafts.

## GitHub consolideren op master (2026-12-01)
Goedgekeurd plan: commit de huidige gamewijzigingen op `master`, neem de geschiedenis van `main` mee met behoud van de actuele gamebestanden, zet `master` als standaardbranch op GitHub en verwijder daarna `main`.

- De gamewijzigingen staan in `4340bcf`. Merge `a41b132` bewaart de eerdere `main`-geschiedenis met de actuele `master`-bestanden. JavaScript-syntaxis en `git diff --check` slagen. GitHub bevestigde `master` als standaard en als enige branch. De echte school-AI blijft te testen vanaf de andere pc.

## Privéchat met de VIVES-spelhulp (2026-12-01)
Goedgekeurd plan: maak een Node-terminalexperiment en integreer de VIVES Qwen-schooldienst in de bestaande chat via `/ai`. Houd gesprekken per speler bij, geef uitleg over Fabriek.io en sta gewone berekeningen toe. Geef bij duidelijk andere onderwerpen een korte vaste melding. De school-API-sleutel blijft in de omgeving van het serverproces.

- `/ai` wisselt tussen de gewone en de privéchat. `/ai <vraag>` opent de privéchat en stuurt meteen een vraag. De game gebruikt de VIVES Chat Completions-dienst met `qwen3.8-27b` vanuit de Node-server en leest alleen `VIVES_LLM_API_KEY` voor de toegang. De prompt gebruikt recepten en onderzoeken uit het project. De server bewaart vier succesvolle beurten per verbonden speler. Vragen en antwoorden worden als tekst getoond.
- `node experiments/llm/chat.js "Hoeveel hout vervangt een kool?"` doet één aanvraag. Zonder argumenten opent hetzelfde script een gesprek met `/quit` als afsluitcommando. Laad de school-API-sleutel privé volgens de schoolhandleiding en start `npm start` in dezelfde omgeving.
- Gecontroleerd in Chrome met twee spelers en een gesimuleerde schooldienst: privégesprekken, aparte geschiedenis, vervolgvraag, een losse som, vaste afwijzing, foutmelding bij storing, uitvoer als tekst en normale chat inclusief `/cheat`. Ook getest zonder sleutel. Syntaxis en `git diff --check` slagen. De echte schooldienst is niet getest omdat `VIVES_LLM_API_KEY` hier niet geladen is. De tests gebruikten aparte gameservers.

## Ingenieur met spelerskleuren (2026-12-01)
Goedgekeurd plan: vervang het ronde personage door een eigen fabrieksingenieur met werkpak, helm, vizier en gereedschapsrugzak. Laat de ingenieur naar de looprichting kijken en bij mijnen of kappen het passende gereedschap gebruiken. Geef verbonden spelers verschillende kleuren die elke client hetzelfde weergeeft. Controleer multiplayer, beweging en herkenbaarheid bij uitzoomen.

- De Canvas-tekening toont een okerkleurig werkpak met stalen helm, vizier, werklaarzen en rugzak. Lopen en mijnen sturen de richting en animatie. Kleuren verschijnen op het pak en in de naam. De server geeft ieder verbonden personage een vrije kleur, met tien vaste kleuren en extra tinten voor grotere groepen.
- Chrome met twee verbonden clients bevestigde dezelfde spelerskleuren aan beide kanten, stappen en stilstaan, de gereedschapskeuze met testtegels en zichtbare accenten bij 0,45×. Ook inzoomen tot 4× en renderen zonder browserfouten zijn gecontroleerd. De WebSocket-test gaf zestien gelijktijdige spelers unieke kleuren en hergebruikte een vrijgekomen kleur. Volledige mijn- en kapcycli met de nieuwe animaties zijn niet opnieuw getest.
- Syntaxis en `git diff --check` slagen. De lokale server luistert op poort 3000 en serveert de pagina met `engineer.js`.

## Uitzoomen zonder haperingen (2026-12-01)
Goedgekeurd plan: meet de framebelasting, bewaar het terrein en de bomen per kaartdeel, werk gewijzigde delen na het mijnen of kappen bij en herhaal de zoomtest in Chrome.

- Op normale en verre zoom hergebruikt de client getekende kaartdelen van 8×8 tegels. Bij een koude start bouwt de cache zich over meerdere frames op en vult een vereenvoudigde kaart de delen die nog wachten. Waterglinsteringen blijven bij normale zoom bewegen en vanaf 1,25× wordt het terrein op volledige detailresolutie getekend. Voor mijnen en kappen maakt de client de betreffende kaartdelen opnieuw.
- Inventarisslots worden bij serverupdates gerenderd. De client tekent gebouwen één keer en slaat items buiten beeld over.
- Chrome headless met lokale gameserver op 1920×1080 en wereldzaad 1337: van 83,4 naar 16,7 ms op p95 tijdens het uitzoomen en van 166,7 naar 16,8 ms op p95 bij 0,45×. Op 0,45× daalde het aantal canvasafbeeldingen per frame van 9.240 naar 165. Een speler kapte op 0,45× een boom, ontving vier hout en de boom verdween uit beeld. De grens tussen twee kaartdelen vernieuwde goed en opnieuw inzoomen tot 2,5× werkte. Syntaxis en `git diff --check` slagen. Geen prestatietest met een grote opgebouwde fabriek.

## Rode en groene research, olie en machines (2026-12-01)
Goedgekeurd plan: alle nieuwe onderzoeken met rode én groene packs, werkende machines en upgrades, bestuurbare auto, olievelden en productie via petroleumgas, plastic, zwavel, zwavelzuur, batterijen en advanced circuits. Factorio 2.0.77 dient als referentie, met aangepaste Stack inserter en Oil processing.

- Veertien nieuwe onderzoeken gebruiken beide packs. Toolbelt vergroot de inventaris van 16 naar 26 voor huidige en nieuwe spelers. De rode banden lopen dubbel zo snel. Stack inserter pakt vier items per beweging, het vervolgonderzoek geeft alle inserters +1. Engine units komen uit een assembling machine. De auto rijdt met de gewone bewegingstoetsen, verbruikt kool of hout en gebruikt E voor in- en uitstappen.
- Oliebronnen zijn deterministisch en dragen alleen pumpjacks. De draaiing bepaalt de vloeistofpoorten. Verschillende vloeistoffen delen geen pijp. De olie-industrie voegt opslagtanks en elektrische pijppompen toe, plus raffinage en de keten naar plastic, zwavel, zwavelzuur, batterijen en advanced circuits.
- Gecontroleerd: syntaxis en diff, twaalf bronnen op vijf wereldzaden, beide packs en afhankelijkheden, inventarisuitbreiding, snelle banden met tunnel en splitter, stapelbonus, stroompaalbereik, de vloeistofketen, behoud van vloeistof en brandstof voor de auto. Bestaande multiplayer-, autocrafter-, pijp- en stroomtests slagen. Chrome controleerde researchkaarten, vergrendelde recepten, nieuwe machines en in- en uitstappen. De lange productieketen is versneld getest in de serversimulatie.

## Kaarttextures en lopende banden (2026-12-01)
Goedgekeurd plan: kaartmachines in de stijl van de itemiconen met behoud van animatie. Erts herkenbaar maken als rotsen en water tekenen met oevers en rimpels. Banden krijgen automatisch bochten en samenvoegingen, met dezelfde route voor de transportanimatie en bandtekening.

- Machines op de kaart gebruiken scherpere sprites, metalen behuizingen en dezelfde werkingsanimaties. Gras is getextureerd, erts gebruikt gesteenten per soort en water heeft doorlopende ondieptes, oeverranden en rimpels.
- Gewone banden herkennen toevoer uit gewone banden, splitters en tunneluitgangen. Dezelfde bochtberekening wordt op server en client gebruikt. Goederen behouden hun ingang zolang ze op het bandstuk liggen, ook als je ondertussen een aansluiting sloopt. De client interpoleert tussen serverupdates.
- Gecontroleerd: syntaxis en diff, alle bochtrichtingen, twee toevoeren zonder itemverlies, sloop, tunneluitgang en splitter, en bestaande multiplayer-, pijp- en stroomtests. Chrome toonde de machine- en terreintekeningen en echt gemijnde kolen bereikten de kist via de bocht.

## Industriële itemiconen (2026-12-01)
Goedgekeurd plan: eigen game-iconen voor alle grondstoffen, onderdelen en gebouwen, in een industriële stijl en leesbaar in de kleine UI-slots. Dezelfde iconen gebruiken in crafting, inventaris, machinepanelen, onderzoek, bouwbalk en op de kaart.

- 33 oorspronkelijke item- en machinesprites met metaal, koper, hout en gekleurde scienceflacons. Eén Canvas-bron per sprite, zowel voor de HUD-afbeeldingen als voor items op het speelveld. De interface gebruikt dezelfde stijl voor de mijn-, stroom- en bedieningssymbolen.
- Gecontroleerd in Chrome: alle 33 sprites zijn uniek en laden, inventaris en cursor hergebruiken de juiste afbeelding, en crafting, onderzoek, bouwbalk en Canvas renderen zonder fouten. Visueel bekeken op het werkelijke formaat van het craftmenu en in een tijdelijk overzicht. JavaScript-syntaxis en diff gecontroleerd.

## Research en nieuwe machines (2026-12-01)
Goedgekeurd plan: Factorio 2.0.77 als referentie voor zes technologieën, met een elektrisch 3×3-lab, rode en groene science packs, één gedeelde wachtrij, meerdere labs en behouden voortgang. De ontgrendelbare machines werken in de fabriek. Automation ontgrendelt ook de autocrafter en Advanced material processing de 2×2 steel furnace.

- Technologiegegevens: https://github.com/wube/factorio-data/blob/2.0.77/base/prototypes/technology.lua. Gedeelde serverwachtrij, één actief project, originele aantallen/tijden, benodigde voorafgaande onderzoeken en voortgang per technologie. Labs werken parallel; een actief lab gebruikt 1 energie per seconde in het bestaande Fabriek.io-stroommodel.
- T opent onderzoek. Rode science is direct maakbaar, groene science na onderzoek. Onderdelen komen via het craftmenu of een autocrafter; staal en bakstenen komen uit een oven. Steel furnace smelt dubbel zo snel en is 2×2. F wisselt tijdens het plaatsen van underground belts tussen ingang en uitgang.
- Gecontroleerd: syntaxis, diff, alle bestaande multiplayer-, autocrafter-, pijp- en stroomtests. Tests met productiesimulatie dekten twee labs, stroomuitval en hervatten, alle kosten, twee soorten science, vrijspelen, labs voeden via inserter, smelten, ondergrondse aanvoer en 50/50-verdeling. Chrome dekte het onderzoeksvenster, wachtrij, vergrendelde recepten en labplaatsing.
- Grenzen: voortgang is servergeheugen zoals de rest van de wereld. Een deels verbruikte pack blijft tijdens wisselen in het lab en verdwijnt als je het lab sloopt. De lange onderzoeken zijn versneld getest in de simulatie.

## Gebouwen craften (2026-12-01)
Goedgekeurd plan: alle elf gebouwen in het C-menu met de recepten uit de Factorio-basisgame en eventuele ontbrekende ingrediënten. Rechtsklik op een gebouw in de inventaris om het te plaatsen, met teruggave bij sloop. `/cheat` en `/ cheat` schakelen de oude gratis bouwbalk per speler om zonder chatbericht.

- Handcraften en autocrafter gebruiken dezelfde serverrecepten. Alle ingrediënten bestonden al. IJzeren staven, koperdraad en basic chips zijn de equivalenten voor iron plates, copper cables en electronic circuits. De drie bestaande onderdelenrecepten behouden hun eigen aantallen.
- Gebouwen zijn inventarisitems. Geldige plaatsing verbruikt er één, een ongeldige plaatsing verbruikt niets. Alleen uit inventaris geplaatste gebouwen worden bij sloop als item teruggegeven. De bouwcheat staat bij iedere nieuwe verbinding uit.
- Gecontroleerd: alle elf recepten, invoer en uitvoer, bouwen en slopen, autocrafter, stille cheat afzonderlijk voor twee spelers, en gewone chat. Chrome bevestigd: kist craften uit gekapt hout, plaatsen vanuit inventaris, sloop en beide cheatcommando’s. Multiplayer-, pijp- en stroomtests slagen. Mobiele bediening is niet getest.

## Bossen en hout (2026-12-01)
Goedgekeurd plan: verspreide bossen met gevarieerde kruinen en schaduwen, bomen één voor één kappen, en hout als brandstof voor ovens en boilers. Twee hout vervangen één kool met dezelfde cyclustijd en opbrengst. Een brandstofslot bewaart één soort tegelijk.

- De generator maakt twaalf bosgebieden op bestaand gras, met open plekken en vrije ruimte rond de spawn. Een boom geeft vier hout. Na de laatste hak verandert de tegel in gras en kan erop gebouwd worden.
- Ovens en boilers gebruiken hout of kool. Handmatige invoer, banden en inserters behouden het brandstoftype, evenals terugpakken en sloop. De client tekent gevarieerde kruinen en schaduwen en toont hout in de inventaris en de machinepanelen.
- Gecontroleerd: deterministische wereldgeneratie op vijf seeds met dezelfde water- en ertstegels, kappen en vrijmaken, brandstofverbruik en opbrengst per cyclus, itemtransport, sloop en bestaande multiplayer-, pijp- en stroomtests. Chrome toonde het bos en een muisklik leverde vier hout op zonder clientfout. Langdurige stresstest niet uitgevoerd.

## Bugronde (2026-12-01)
Goedgekeurd plan: bestaande tests op de echte gameserver draaien, bevestigde bugs herstellen, gericht hertesten en de resultaten vastleggen.

- Inventaris en crafting: reststapels blijven oppakbaar, mijnen pauzeert bij een volle inventaris, craft-overloop valt op de grond en annuleren werkt per recept. Autocrafter houdt passende invoer bij een receptwissel en geeft overige invoer terug.
- Logistiek: gedeeltelijke leveringen naar kist, miner en autocrafter laten de rest op de band staan. Item-ID's zijn uniek voor grond en banden. Inserters geven hun vastgehouden vaste item terug bij sloop.
- Client en machines: beweging stopt bij focusverlies, één verbinding per joinpoging, lege minerbuffers en gewijzigde autocrafterlabels worden bijgewerkt. Stroompalen ontvangen nieuwe netwerk-ID's. Doorstromende pijpen blijven zichtbaar als een machine de hele instroom meteen opneemt.
- Gecontroleerd: `node --check` voor alle JS en `git diff --check`. HTTP en WebSocket getest op een echte, telkens verse server (seed 1337). Multiplayer, chat, minen, autocrafter, pijprichtingen, stoomproductie en stroomnet inclusief sloop geslaagd. Pijp- en stroomtests geactualiseerd voor de huidige kaart. Gerichte tests met de productiecode dekten ook inventaris- en bandranden plus clientlogica.
- Open: visuele controle in een browser en langdurige belasting met veel spelers en machines.

## Project
Multiplayer Factorio-achtje, Node (express + ws). Server-geautoriseerd, 20 TPS. Map 120x90 (sinds 2026-11-27, was 60x45).

## Sessie: map verdubbelen + resources spreiden (2026-11-27, user)
**Doel (user):** "maak de wereld dubbel zo groot maar de resource spawns blijven hetzelfde zodat ze niet overal zijn en wat meer gespreid over de map". Plan goedgekeurd via askQuestions (water: zelfde visuele grootte).
**Aanpassingen (alleen `server/world.js`; server+client lezen w/h dynamisch, geen andere bestanden nodig):**
- `MAP_W/MAP_H` 60×45 → **120×90** (4× oppervlakte).
- Water-noise frequentie schaalt mee met mapgrootte (`0.08 * (MAP_W/60)` / `* (MAP_H/45)`) → meren/beekjes houden dezelfde visuele grootte.
- Resource-bulten: **aantal (6–9 per resource) en straal (2.5–7) ongewijzigd**, maar centra nu via **rejection sampling**: min. `MIN_FIELD_DIST=15` tegels tussen centra, 50 retries, fallback willekeurig. Start-erts rond spawn ongewijzigd.
**Geverifieerd (seed 1337, node-script + browser):**
- 120×90, tiles.length=10800, spawn (60,45)=midden. Tegels: gras 8789, water 1843 (≈17%), erts 168 (16800 eenheden).
- Velden per resource: steen 9, kolen 8, koper 7, ijzer 6 → totaal 30 (was op de kleine map relatief veel dichter).
- Screenshot 0.45x: velden goed gespreid over het zichtbare gebied, watergrootte consistent.
- NB: bij zoom 0.45 (viewport ≈73×46 tiles) is nu NIET meer de hele map zichtbaar (was wél bij 60×45) — verwachte consequentie, niet een bug.

## Sessie: snellere speler + grotere vijvers + tick-drift bug (2026-11-27, user)
**Doel (user):** "character een beetje sneller omdat de map groter is en water wat minder spawn, en als het spawn, grote vijvers en niet bv 3 tiles".
**Aanpassingen:**
- `server/index.js`: `PLAYER_SPEED` 4.2 → **5.2** (tegels/s).
- `server/world.js` water-gen: frequentie `0.08*(MAP_W/60)` → **`0.04*(MAP_W/60)`** (lager = grotere vormen), octaven 4 → **3** (minder kleine details), drempel 0.36 → **0.30** → resultaat **8.7% water** (was 17%), in **14 samenhangende vijvers van 7–319 tegels** (grootste 319; geen 3-tile poeltjes meer).
- `server/index.js` **TICK-DRIFT BUG (zelf ontdekt, user-vraag was "waarom loopt het niet sneller?")**: `setInterval(tick, 50)` drift per tick uit met de tick-duur zelf (~6 ms) → effectief ~56.5 ms/tick = **17.7 TPS** → speler deed ~4.3 tiles/s in plaats van 5.2. Fix: **driftvrije rooster-scheduler** (IIFE): `t0=Date.now(); tick(); grid = t0 - t0%TICK_MS; setTimeout(loop, max(0, grid + TICK_MS - Date.now()))`.
  - OORSPRONKELIJK BEGRENZE FOUT IN DIE FIX: `next = grid + TICK_MS - (Date.now()-t0)` → absolute epoch-tijd als setTimeout-duur → `TimeoutOverflowWarning` + 1ms-loop (50× snellere simulatie). Ontdekt via een Node-ws-test (27 pos/s + overvloedige `TimeoutOverflowWarning`-log), gefixt naar `grid + TICK_MS - Date.now()`.
**Geverifieerd:**
- `node --check` server+client OK.
- Tickrate: Node-ws-test (`_ticktest.js`, losse client) → pos-per-second: **20 / 40 / 60** (exact 20 TPS, was 17.7).
- Snelheid: browser, 2 s rechtop lopen op open gras → **5.02 tiles/s** (doel 5.2; verschil = meet-rondtrek van evaluate-laten, acceptabel; was 4.28–4.43 met drift).
- Screenshot 0.45x: 3 grote meren + verspreide erts-velden, oogt correct.
**Nog niet getest (user test zelf):**
- Langdurige loop zonder drift (of scheduler over min/uren stabiel blijft).
- Meerdere spelers + machines tegelijk (tick-duur stijgt → scheduler moet meeblijven).
- `node --check` client + server OK (al gesproken).

## Git
- Repo: https://github.com/KevinBakeland/BrowsergameFactorio (remote `origin`, branch `master`).
- Eerste commit `eef0ca9` (2026-11-18): autocrafter-versie (server+client), 15 bestanden. `.gitignore` = `node_modules/`. `agents/` is leeg en staat dus niet in git.
- Commit `bff18eb` (2026-12-01, gepusht op uitdrukkelijk verzoek user): map 120×90 + erts-spreiding + grote vijvers + PLAYER_SPEED 5.2 + driftvrije tick-scheduler + eerdere sessies (elektriciteit, autocrafter-fixes, zoom/keybinds) + Ideas.md + testscripts. Scratch-bestanden `_ticktest.js`/`_vizverificatie.png` bewust NIET ge-commit.

## Draaien
- Server: `node server/index.js` (vanuit de fabriek-map) → http://localhost:3000. Na wijzigingen aan server-code: herstarten verplicht (oude terminal killen, command opnieuw).
- Testserver (ws-tests): `$env:PORT='3001'; $env:WORLD_SEED='1337'; node server/index.js`. Start een script uit `tests/` in een aparte terminal met dezelfde `PORT`.

## Sessie: generator meer stroom + orphan-net bug (2026-11-25, user)
**Doel (user):** "de stoom generator meer stroom moet maken" → `GEN_RATE` 3→5 (server/index.js). Client-legenda "5 stoom/s → energie" aangepast.

**Gefixt deze sessie (server/index.js):**
- **ORPHAN-NET bij paal-sloop:** demolish-handler riep `rebuildNets()` TERWIJL de paal nog in `buildings` stond (delete stond eronder) → net werd herbouwd + generator opnieuw gekoppeld, paal verdween daarna → net bleef bestaan en de generator bleef laden op een verweesd net (geen paal). **Fix:** eerst `buildings.delete` + `bById.delete` (incl. chest/miner/belt/oven/autocrafter/boiler-drop), DAARNA `rebuildNets()`.
- **nets-sync altijd sturen:** `t:'nets'` ging nu ONCONDITIONEEL elke 500ms, ook met leeg `{}`, zodat de client een opgebroken net verget (`netEnergy`→`{}`). Was voorheen alleen bij verandering.

**Geverifieerd (browser + server-log):**
- Volledige keten gepoold: pomp(50,28)→waterpijp(51,28)→boiler(52,27, 2×2)→stoompijp(54,27)→generator(55,25, 2×6 rot1)→paal(54,26). `node --check` server+client OK.
- **Generator laadt net met GEN_RATE=5:** server-log toonde net steady-climb (bv. 160→211 in 11 s ≈ 4,5–5/s; boiler levert 10 stoom/s = ruim genoeg). Generator steam-buffer pind op `GEN_STEAM_CAP=20` (expected — buffer is vol, consume=5/s).
- **Paal-sloop net leeg (de bug):** paal gesloopt → client `netEnergy`=`{}` EN server-log `netten=[], palen=[]`; generator `net=null`, geen nieuwe energie. Vóór de fix bleef het net bestaan en groeien.

**Gotchas (leerzame vastlopers deze sessie):**
- `buildingsById` is een **Map** → `.get(id)`.
- Speler-positie betrouwbare via eigen `ws.addEventListener('message')` op `t:'pos'` → `window.__pos` (originale handler alleen voor `self`).
- **Mijnen vereist stilstaande speler:** eerst `send({t:'input',mx:0,my:0})`, wacht, dan `send({t:'mine',x,y})`. Elke succesvolle mine → `mined` broadcast.
- Speler kan "verdrift" (overshoot) naar wereldrand → placement faalt met "er staat een speler" als je op het footprint staat. Eerst checken via `window.__pos` vóór place.
- Inventaris op client: **`self.inv.slots`** (array 16, each `{id,n}` of null) + `self.inv.cursor` — GEEN globale `inv`.
- `run_playwright_code`: `page` is pre-declared (NIET `const page`). `setTimeout` is **niet gedefinieerd in de OUTER scope** → gebruik `page.waitForTimeout(ms)` (of `const sleep=(ms)=>page.waitForTimeout(ms)`); `setTimeout` WÉL oké binnen `page.evaluate`.
- Server tick-loop kon vastvriezen (onbekende oorzaak) → herstarten lost het op.

**Nog niet getest (user test zelf):**
- Visuele ⚡-flikkering op machine zonder stroom (client).
- Inserter-arm "vries" gedrag bij stroomloos.
- Net leeg (energie=0) → verbruikers stoppen totdat generator weer laadt.
- Waarom generator steam-buffer exact pind op 20 (boiler/pipe buffer-interplay) — laag prioriteit, niet nodig voor de ask.
- Multiplayer: twee spelers tegelijk bouwen/place-conflicten.

## Stack / bestanden
- `server/index.js` — autoritair. Constants: TICK_MS=50, MINE_SPEED=1.4/s, BELT_SPEED=1.6, INSERTER_CYCLE=250ms, MINER_CAP=64, CHEST_SLOTS=16, STACK_MAX=100. DIRS=[[1,0],[0,1],[-1,0],[0,-1]] (rot 0=rechts,1=omlaag,2=links,3=omhoog).
- `server/world.js` — map generatie (MAP_W/MAP_H = 120×90; water-noise frequentie schaalt mee; erts-bultcentra min. 15 tegels uit elkaar).
- `client/game.js` — canvas renderer + UI. TILE=32, rAF, camera lerp.
- Tile codes: 0=gras, 1=water, 2=coal, 3=iron, 4=copper, 5=stone.

## Machines (fase 6)
- Miner: 2x2, auto-mined ore, interne buffer (store, cap 64).
- Kist: 16-slot opslag.
- Inserter: roteerbaar, front=DIRS[rot] (pak), back=DIRS[(rot+2)%4] (duw).
- Loopband: gericht, items varen met u 0->1.

## Autocrafter (fase 7, server+client klaar)
- Machine 2x2, key `6` in hotbar. Geen generieke storage — alleen in-slots die exact matchen met het gekozen recept.
- Data-model: `{ recipe:string|null, inputs:[{id,n}], out:{id,n}|null, progress }`. `inputs` heeft per recept een slot per materiaal (volgorde = `Object.keys(CRAFT[recipe].inputs)`). Slot 0..n-1 = materialen, slot n = output.
- `bupdate` veld is **`prog`** (niet `progress`). Client normaliseert in `applyBuilding`→`b.ac={prog,recipe,inputs,out}`.
- Recept wijzigen: `{t:'acreceipt', id, recipe}` (null=geen). Server: valideert `CRAFT[recipe]`, BUILD_RANGE vanaf 2x2-midden, reset progress, herbouwt `inputs=[{id,n:0}]`.
- `AC_CRAFT_TIME=1000ms` (zelfde tempo als hand-craften CRAFT_TIME). `AC_OUT_CAP=100`. Craft alleen als out null/matchend + ruimte én alle in-slots genoeg hebben.
- Inserter pakt uit autocrafter (eerst out, dan in-slots met n>0) en duwt naar bijpassende in-slot; band eindvoer→bijpassende in-slot. Demolish dropt in-slots + out.
- Client: `CRAFT_UI`-rij hergebruikt als recept-knoppen (`buildAcRecipeRow`), `renderPanel` herbouwt in-slots bij receptwissel (`acSlotCount`).

### Bugs deze sessie (na eerste testronde) gefixt
- **Inserter sukte in-slots leeg** (server tickInserter pak-faze): bij autocrafter pakte hij na `out` ook materialen uit in-slots → staven verdwenen en het craften stopte. Fix: inserter pakt bij autocrafter **alleen** `gb.out`. Handmatig pakken uit in-slots (grabFrom) blijft wel werken.
- **Receptknoppen niet klikbaar** (CSS): `#machinePanel` ervelde `pointer-events: none` van `#hud` → `elementFromPoint` gaf het canvas. Fix: `pointer-events: auto` op `#machinePanel`.
### Eerder deze sessie (recepten niet te kiezen)
1. `buildAcRecipeRow`: `mkBtn` maakte knop maar **`acRecipeRow.appendChild(btn)` ontbrak** → rij leeg, geen knoppen. (PRINCIPALE oorzaak)
2. `buildAcRecipeRow`: rij werd alleen ingevoegd als `!acRecipeRow`; na `.remove()` (closePanel) bleef variabeel naar gedetacht div wijzen → niet opnieuw in DOM. Fix: her-plaatsen als `parentNode` verschilt.
- NB: `server/_actest.js` (oorspronkelijk scratch-testbestand) is tijdens debuggen overschreven met een ws-autocrafter-test; niet git-getracked, originele inhoud onherstelbaar.

## Fase 8 (2026-11-24, user) — poortjes bevestigd + menu rechts onder + smooth zoom
- **Poortjes (afgesloten)**: user bevestigde "de pijpen zien er goed uit" — poortje op exacte tegel-rand (niet midden van de zijkant), stub 0.16×ts overbrugt de 0.14×ts-spleet van de pipe-body (0.72×ts). Geen serverwijziging, puur client.
- **Menu RECHTS ONDER** (index.html `#sideMenu`: `right:12px; bottom:12px;`, zichtbaar na join): alleen knop "⌨️ Controls" (speler-naam `#sideName` op verzoek van user VERWIJDERD) → `#bindPanel` (ook rechts: `right:12px; bottom:104px`). De besturingsbalk onderaan (`#controls` + `updateControlsBar`) is op verzoek van user VERWIJDERD.
- **Keybinds** (game.js, boven de input-sectie): `BINDS` = {up,down,left,right,rotate,inv,craft,chat, hot[11]}; default WASD/R/I/C/Y + 1-0/Q. Opslag `localStorage 'fabriek_binds'`; klik op toets → volgende keydown = nieuwe bind (Esc annuleert; dubbele toets → toast; chat-toets niet als bind). `keyName()` vertaalt code→label; `bindTargets()` = rijen voor het panel.
- Keydown-handler + `sendInput` + `buildHotbar` (keyLabels) gebruiken allemaal `BINDS`. Reset-knop in bindPanel → DEFAULT_BINDS.
- **Smooth zoom + zoom-verankering**: `camera.tzoom` (target); wheel-stap 1.09, range nu **0.45–4.5** (was 0.35, daarna 0.6); easing in `draw()`: `zoom += (tzoom - zoom) * min(1, dt*14)`. Camera-verankering is zoom-afhankelijk: `follow = clamp((zoom - 0.45) / (1.15 - 0.45), 0, 1)` → doelpunt = speler×follow + wereldmidden×(1-follow), met bestaande dt*5-easing. Eiland: bij uitzoomen (zoom→0.45) schuift de camera vloeiend naar het wereldmidden (hele layout zichtbaar); inzoomen→1.15+ volgt de speler weer. User koos expliciet "huidig gedrag is ok" (cameras volgt de speler NIET altijd).
- **Zoom-minima verlaagd 0.6→0.45** (2e vraag user: "beetje verder uitzoomen"): bij 0.45 is viewport ≈73×46 tiles ≥ wereld 60×45 → hele map zichtbaar. Geverifieerd: cam [30,22.5]=wereldmidden bij 0.45x; screenshot toont volledige map + HUD + hotbar.
- **HUD-afkapping links — OORZAAK GEVONDEN (2026-11-24)**: de browserpagina stond op **pinch-zoom**: `visualViewport.scale = 1.062`, `offsetLeft = 34.7px` → heel de pagina (HUD+chat+canvas) visueel ~106% gezoomd en ~35px naar links verschoven → links afgesneden. DOM-metingen (getBoundingClientRect, scrollX, scrollWidth) lieten dit NIET zien (layout viewport bleef 1047px) — daarom onvindbaar. Pinch (trackpad of Ctrl+wiel) zet deze staat; `page.reload()` resette hem NIET, pas een volledige `page.goto()`. Fix: wheel-handler blokkeert nu `e.ctrlKey` (`e.preventDefault()`, `{passive:false}`) → browser-paginazoom via pinch/Ctrl+wiel is afgezet, game-zoom werkt alleen met muiswiel. Defensief: `overflow: clip` op html,body blijft staan. Geverifieerd: Ctrl+wiel (10×) → vvScale blijft 1.0, gameZoom ongewijzigd; HUD volledig zichtbaar op screenshot. Als de HUD weer afgesneden lijkt: check `visualViewport.scale/offsetLeft` EERST.
- **Chat-bug gefixt**: `chatInput` had een keydown-listener met `e.stopPropagation()` → Escape (en elke andere toets) bereikte de window-handler NIET, dus Esc sloot de chat niet en game-toetsen werden niet afgevangen. Fix: die listener verwijderd (Enter/Escape staan in de window-handler); `chatInput.focus()` + `e.preventDefault()` bij openen zodat de open-toets niet als karakter wordt getypt; in de chat mag gewoon getypt worden (ook y/c/r/i).
- Geverifieerd in browser (2026-11-24): balk weg, menu rechts onder (right=1035/winW=1047), Y opent chat leeg, "yocr ict" getypt, Esc blur, S beweegt 2.73 tiles, bindPanel rechts (19 rijen) en Esc sluit. `node --check` ok.
- Geverifieerd (2e ronde, na zoom 0.45 + overflow:clip): fresh reload → 0.45x: hele wereld zichtbaar (viewport 73×46 tiles), cam=wereldmidden; 4.5x: HUD volledig (labels+titel zichtbaar, infoX=12), camera volgt speler (cam==player 37.83), 'd' beweegt (server-confirmed, x 29.6→37.8), FPS 96–120.
- Geverifieerd (3e ronde, pinch-zoom fix): zoom in/out via wheel werkt soepel (0.45↔4.5, ook snelle flicks); Ctrl+wiel blokkeert (vvScale blijft 1.0); na `page.goto()` reset is HUD + chat volledig zichtbaar (screenshot bevestigd); `node --check` ok.

## Onlangs gefixt (deze sessie)
- Badge `.craft-q` bleef altijd zichtbaar met "1" erop, ook na craft voltooid: **CSS `display: flex` overschreef het `hidden` attribuut**. Fix: `.craft-q[hidden] { display: none; }` in style.css.
- Server tickBelts: item dat einde band bereikt op zelfde-richting band -> spliced uit huidige band en in volgende band geduwd (was: bleef in huidige -> snapte terug).
- Server tickInserter: push naar band alleen als `entryClear = !pb.items.some(it2 => it2.u < 0.5)` (was: length===0).
- Server tickBelts: band->kist en band->miner eindvoer toegevoegd.
- Server tickBelts: **grond-items (droppedItems) worden nu opgepakt door een loopband** als de ingang vrij is (u<0.4); dichtstbijzijnde item op de tegel, broadcast `{t:'pickup',id}`.
- Client renderPanel: miner leest `b.store` (was `b.buf` -> leeg paneel).
- Client drawBuilding inserter: 180° zwaaiende arm met tang, start op pakzijde.
- Client drawBuilding belt: chevrons die in transport-richting scrollen (dirSign).
- Client: **belt `horiz` declaratie vóór gebruik verplaatst** -> ReferenceError (TDZ) per frame verholpen; die brak draw() af (onzichtbare speler + "rare grid").
- Client: **machine-paneel zichtbaarheid** — openBuilding/closePanel togglen nu het `hidden`-attribuut (was `style.display`, dat `hidden` niet overschrijdt). Click op miner/kist opent nu zichtbaar paneel met slots + drag&drop.
- **Inserter-animatie (arm stutering opgelost)**: Server tickInserter opsplitsen in FAZE 1 (pakken → `buf` set) + FAZE 2 (plaatsen → `buf` leeg). Constanten: `INSERTER_CYCLE` verwijderd → `INSERTER_HOLD=500`ms (arm beweegt pak↔duw) + `INSERTER_RETRY=200`ms (band vol → herhaal place, arm blijft op duw-kant met item).
- Client updateBuilding: `if ('buf' in m)` (was `!= null`) zodat `b.buf` WÉL naar null gaat na plaatsen (was: arm bevriezde altijd op duw-kant). `b._lastRes` onthoudt laatste res.
- Client drawBuilding inserter: arm volgt `b.buf` via lerp (0.10/frame ≈ 500ms), swing 0=pak-kant, 1=duw-kant; item zichtbaar alleen als `b.buf` gevuld.

## Geverifieerd (browser)
- **Autocrafter**: receptknoppen (Koperdraad/Basic chip/Tandwiel/geen) zichtbaar in paneel; kiezen van Basic chip → 2 in-slots (IJzeren staaf + Koperdraad) + output-slot, legenda "maakt Basic chip · 0%"; server bevestigt `recipe=basic_chip`, `inputs=[iron_ingot:0,copper_wire:0]`. Sluiten (Esc) + heropenen herplaatst de rij.
- Receptknoppen klikbaar na `pointer-events: auto` op `#machinePanel` (echte muis-klik → server bevestigde `recipe=basic_chip`).

## Nog niet getest (user test zelf)
- Inserter pakt bij autocrafter nu alleen `out` (niet meer in-slots) — pas ingeleverd, nog niet in de browser bekeken.
- Transport miner->inserter->belt->kist werkt; chevrons scrollen correct.
- Kist-paneel: 16 slots, zichtbaar. Miner-paneel: 1 slot (store), zichtbaar. Esc sluit paneel.
- `node --check` client + server OK.
- Crafting: `i` opent invCraft (Inventaris-tab); klik op "Craften" tab wisselt naar craft-tab; craft-klik zonder materialen → toast (server-validering); tab-klik terug werkt. Fix: `pointer-events: auto` op `#invCraft .tab` (geërfd none van `#hud`).
- **Craft-queue (ws-test, testserver port 3001 + `testgive` cheat)**: 5× snels-klikken → 5 items, elk exact 1s (klaar op ~1.6/2.7/3.8/5.0/6.2s), badge telt mee 5→4→…→0, bar vult per item. **Fixes**: (1) `craftProg -= CRAFT_TIME` toegevoegd — zonder shiftten restant >= CRAFT_TIME en gingen resterende items per tick (50ms) weg; (2) `cqueue` nu ook na elk tick-klare item → badge verdween niet. Browser-doorloop (bar onder char, badges zichtbaar) = **niet getest, user test zelf**.
- Testinfrastructure: `server/_testserver.js` (kopie index.js + `testgive` = 5 koperen staven; port via `\$env:PORT='3001'`), `server/_crafttimingtest.js` (ws-client die craft-queue logt). Beide ephemeral.
- Server-meldingen: init = `t:'init'`, inventaris = `{t:'inv', inv:{slots,cursor}}` (NIEUW `m.inv.slots`).

## Elektriciteit (GEÏMPLEMENTEERD, server+client, browser-gecheckt)
5 nieuwe gebouwen: waterpomp, pijp, boiler, stoomgenerator, stroompaal. Server-authoritair.
### Constants (server/index.js)
`PUMP_RATE=5, BOILER_WATER_CAP=100, BOILER_CYCLE=1000, BOILER_OUT_CAP=100, GEN_STEAM_CAP=20, GEN_RATE=3, POLE_RADIUS=2, NET_POOL_CAP=1000, BOILER_FUEL='coal', ADJ8` (8-richtingen voor net-connectie).
### Data
- Items `water` + `steam` (RES-only, geen tile). Client `RES`/`ITEMS`/`CRAFT_UI`/`BUILD_DEFS` + hotbar (7=pomp,8=pijp,9=boiler,0=generator,Q=paal) toegevoegd.
- Pijp: **omni-directioneel continue vloeistofmodel** — `b.water` + `b.steam` (floats, cap `PIPE_FLUID_CAP=100` per tegel). Geen richting/R, geen items. Diffusie per tick rijk→arm over aangesloten pijpen; helper `footprintNeighborPipes(b)` (omni-directionele buren van het footprint).
- Pomp: `b.side` (0=land,1=water). Duwt `PUMP_RATE` water/s omni-directioneel naar alle aangesloten pijpen (verdeeld, `tickPump`).
- Boiler: `{fuel,water,out,progress}` — 1 water + 1 coal → 10 stoom, cyclus 1s. Water in via aangesloten pijp; stoom uit via aangesloten pijp (ook naar de waterpijp als geen aparte).
- Generator: `{steam,net,progress}` — trekt stoom uit aangesloten pijp, 5 stoom/s, laadt `net.energy`.
- Net: `nets` Map (nextNetId). `rebuildNets()` (op plaatsing/sloop) groepeert palen via ADJ8 → één net per samenhangend geheel; elk net heeft `energy` (cap 1000) + `gens[]`. Generator laadt zijn `gen.net`. `t:'nets'` sync naar alle clients (max 1×/500ms) voor net-status in paneel.
### 3 wijzigingen na eerste levering (2026-11-19, user)
1. **Boiler → 2×2** (was 1×1).
2. **Stoomgenerator → 2×6** (was 1×1). Rotatie: **even rot = 6 breed × 2 hoog (horizontaal), oneven rot = 2 breed × 6 hoog (verticaal)**. `footprint()` (server+client) draait dat per rot.
3. **Pijp-animatie inhoud-stuurd, géén items als cirkels**: lege pijp = **geen animatie** (statisch). Pijp met water = **blauwe** streep die meestroomt. Pijp met stoom = **witte** streep. (Kleuren: water `rgba(90,170,255,.9)`, stoom `rgba(255,255,255,.85)`.)
   - Server: `collectBeltItems()` stuurt nu **alleen band-items**; `water`/`steam` op pijpen gaan NIET meer in `items`. Tick stuurt belts-**altijd** (ook leeg) mét `pipes`-map = `{buildingId:{w,s}}` zodat client animatie start/stopt.
   - Client: `drawBelts()` skippt `water`/`steam`. `pipeState` (per buildingId) stuurt de pijp-streep; `drawBuilding` pijp-branch toont streep alleen als `w||s`.
- Server helpers voor grote footprints: `inFootprint(b,x,y)`, `fpCenter(b)` (centroid), `buildingOnTile` scannt ±6 ankers (2×2/2×6), `rebuildNets` + demolish-drop gebruiken `fpCenter`.
### Pijp-rework: omni-directioneel continue vloeistof (2026-11-19, user — vervangt het gericht-itemmodel)
3 user-eisen: (1) **stoom ging niet in de pijpen**, (2) **pijpen omni-directioneel** (richting onafhankelijk), (3) **pijp met water breken → NIET droppen**.
- **Nieuw data-model:** pijp heeft `b.water` + `b.steam` (floats), cap `PIPE_FLUID_CAP=100`. **Geen `b.items[]`, geen richting/R.** Client rendert nooit items — alleen de streep uit `pipeState[id]={w,s}`.
- **Nieuwe constants:** `PIPE_FLUID_CAP=100`, `PIPE_DIFFUSION=6.0` (diffusie-factor/tick, f≈0.3), `PIPE_TO_MACHINE=60` (per sec pomp→pijp & pijp→boiler/generator). *Balans-tuning 2026-11-23 (user):* meer doorvoer — `PUMP_RATE` 2→5, `PIPE_DIFFUSION` 2→6, `PIPE_TO_MACHINE` 20→60, `GEN_RATE` 5→3 (boiler levert nu 10 stoom/s vs. 3 stoom/s vraag, 1 boiler dekt ruim 1+ generator).
- **Helper `footprintNeighborPipes(b)`:** unieke pijpen die aan ELKE tegel van het footprint van b aansluiten (4 dirs/tegel, dedup op id) → omni-directioneel, werkt voor 1×1 én 2×2/2×6.
- **`tickPipes(dt)` = 3 fasen:** (1) boiler duwt stoom (`b.out`) naar aangesloten pijpen; (2) **diffusie** — per (pijp,pijp)-rand (alleen oost+zuid, dus elke rand 1×) vloeistof rijk→arm met `f=min(0.49, PIPE_DIFFUSION*dt)`; (3) afnemers — boiler trekt water, generator trekt stoom uit aangesloten pijpen.
- **`tickPump(dt)`:** verdeelt `PUMP_RATE*dt` over alle aangesloten pijpen (continue).
- **Exclusiviteit (2026-11-23, user):** een pijp draagt maar ÉÉN vloeistof tegelijk — zit er stoom in, kan er geen water in en omgekeerd (eerste vloeistof wint). Drempel `PIPE_EPS=0.1`: vloeistof boven deze waarde blokkeert de andere. Aangewend in fase 1 (boiler duwt stoom alleen in stoompijpen), diffusie (ontvangende pijp moet de vloeistof accepteren) én fase 3 (boiler trekt water alleen uit waterpijpen, generator stoom alleen uit stoompijpen); `tickPump` slaat stoompijpen over en verdeelt alleen over waterpijpen.
- **Demolish:** pijp **dropt NIET** (alleen banden droppen). Kool in boiler alleen via inserter/handmatig (niet meer via pijp).
- **belt-sync:** `pipeState[b.id] = { w: b.water>1e-6, s: b.steam>1e-6 }`; `collectBeltItems()` blijft band-only.
- **Client:** `applyBuilding` pijp-init → `b.water=0; b.steam=0`. Geen renderwijziging nodig (streep is al inhoud-stuurd via `pipeState`).
### Geverifieerd (browser + node --check beide 0)
- `node --check` server+client OK.
- Client `footprint()`: boiler=[4 tegels 2×2], generator rot0=[12 tegels 6breed×2hoog], rot1=[12 tegels 2breed×6hoog], pipe=[1].
- `drawBuilding` boiler/generator(both rots)/pipe(water+steam states) → geen fout.
- Live: boiler rendert 2×2, generator 2×6 horizontaal, lege pijp = statisch blauw vierkant. Server stuurt `belts` met `pipes:{id:{w,s}}` + belt-only `items`.
### Nog niet getest (user test zelf)
- Reële water-/stoom-doorvoer door pijpen + zichtbaarheid van de blauwe/witte meestromende streep in realtime.
- **Omni-directioneel:** water/stoom verspreidt zich onafhankelijk van pijp-rotatie; branchings leiden in alle richtingen.
- **Geen drop:** pijp met water/stoom slopen → niets valt op de grond.
- Stoom uit boiler vult aangesloten pijp (witte streep) en bereikt generator ongeacht 2×2-boiler-positie.
- **Exclusiviteit:** waterpijp en stoompijp die elkaar raken, doorvoeren elkaar NIET (geen menging).
- Boiler→generator→paal complete keten (energie vult pool, paneel toont net-status).
- Pomp op water-rand pompt water in pijp.

## Fase 3c + 3d (2026-11-24, user) — vloeistof-lockdown + poortkoppeling
3 eisen: (1) **geen vloeistof mag ooit vallen/te pakken/op te pakken** (water én stoom — verdampen); (2) **geen komma-getallen** in UI terwijl water vult; (3) **poorten gelijk met de buizen** — eerst geïmplementeerd als VASTE poorten (boiler: waterpoort rot-richting + stoompoort overkant; generator: beide eindjes lange as), **dezelfde dag door user aangepast**: machine koppelt automatisch aan ELKE aangesloten pijp (zie hieronder).
### Automatische poortkoppeling (user: "de poorten gelijk zijn met de buizen")
- Boiler/generator koppelen automatisch aan **alle aangesloten pijpen** — rotatie bepaalt geen poort meer (rotatie is alleen nog relevant voor de generator-vorm 6×2 vs 2×6).
- **Helper `machinePipePorts(b)`:** geeft `[{pipe, d}]` voor alle aangesloten pijpen; `d` = richting VAN de pijp NAAR de machine (aangeliegend footprint-tegel). Richtingsboeking: `fs[d] -= push` (instroom), `fw[d]`/`fs[d] += pull` (uitstroom). Vervangt `portPipes(b, dir)`.
### Vloeistof-lockdown
- `dropworld`: `water`/`steam` op cursor → **niet dropbaar** (verdampen, cursor=0). `pickup`: water/steam items **niet op te pakken**. `demolish` boiler: alleen kool droppen (water+stoombuffer verdampen); generator stoombuffer dropt niet.
- `grabFrom`: boiler alleen slot 0 (kool); generator: geen slots (`return`). `dropTo`: boiler alleen slot 0 + exact kool; generator: geen.
### Geen komma-getallen
- `bupdate` boiler: `fuel: Math.floor(b.fuel), water: Math.floor(b.water)` (integer sync). Client legenda's `Math.floor(b.water||0)` etc.
### Client (game.js)
- `drawBuilding(b,…,t=0)`. **Dynamische poortjes**: per zijde (0..3) × footprint-tegel `buildingAtTile(fx+px, fy+py)` scannen; poortje alleen op zijden waar écht een pijp aansluit. Boiler: blauw = water / wit = stoom / grijs = leeg. Generator: wit = stoom / grijs = leeg. Geen protocolwijziging — client berekent uit `buildings`-map + `pipeState`. Paneel-legenda's: "koppelt automatisch aan aangesloten buizen".
- `openBuilding`: boiler 1 slot (kool), generator 0 slots. `renderPanel`: boiler slots=`[kool]`, generator `[]`, legenda's integer (water/stoombuffer/net).
### Stroomrichting (client-animatie) — server bijhoudt per-tick stroom, stuurt `wd`/`sd`
- `b.fw[d]`/`b.fs[d]` = netto uitstroom NAAR d (positief) / instroom VANUITS d (negatief), per tick. **Conventie: bron (pomp/boiler) boekt instroom IN de pijp aan de bron-richting (negatief); afnemer (boiler/generator) boekt uitstroom NAAR de machine (positief).** EMA `b.sw/b.ss` 0.85/0.15; dominante richting `b.fwd/b.fsd` (→ client `wd`/`sd`).
- **Fix 1 (tickPump + fase 1):** `dirBetween(pipe, bron)` — bron is de pomp/boiler op `pipe - reisrichting` → `dirBetween(pipe, {x:fx,y:fy})` (pomp) / `dirBetween(pipe, {x: pipe.x - sdx, y: pipe.y - sdy})` (boiler).
- **Fix 2 (boiler/generator-pull):** machine staat op `pipe − poortrichting` (pijp zit op de poort-kant) → `dirBetween(pipe, {x: pipe.x - wdx, y: pipe.y - wdy})` (boiler) / `… - gdx` (generator). Was `+` (verkeerd, wees vóór de machine).
- **Fix 3 (`dom`):** abs-max ruis bij doorstroom (gelijk +Q uit/oost én −Q in/west) → per-AS teken: `h=arr[0]-arr[2]` (oost+), `v=arr[1]-arr[3]` (zuid+); dominante as op magnitude, teken → richting; drempel 0.004, else -1.
### Pipetest (server/pipetest.js) — layout
- Pomp (31,31) rot=2; pijpen (32/33/34,31) WATER; **boiler (35,31) rot=2** (waterpoort W → pijp 34, stoompoort O → pijp 37); pijpen (37/38,31) STEAM; **generator (39,31) rot=0** (6×2, poorten W+O). **Fixes:** boiler rot 0→2 (andere boiler-poten stonden op waterpijpen); generator (45,31)→(39,31) rot=0 (westpoort raakt pijp 38); `dropslot`-slot nu top-level `slot:0` (was nested in dst → NaN → stil geen-op).
### Testresultaat (node server/pipetest.js, 8/8 PASS, zowel met vaste als met automatische poorten)
- Waterlijn [0,0,0] = oost; stoomlijn [0,0] = oost. Boiler water 2→100 (20 kool verbruikt), boiler produceert stoom, gen stoom → 20 (cap). Waterlijn bevat NOOIT stoom (waterNet-bescherming). `dropslot` werkt (boiler kool=20).
### Nog niet getest (user test zelf, browser)
- Dynamische poortjes: op boiler.generator alleen zijden met een pijp getoond, gekleurd op inhoud (blauw/wit/grijs); verschijnt verdwijnt live bij plaatsing/sloop van een pijp.
- Machine in willekeurige rotatie koppelt aan pijpen aan willekeurige zijden; keten van meerdere generators via gedeelde pijpen.
- Geen vloeistof-drop bij sloop/loslaten/oppakken (verdampen). Gehele getallen in boilerpaneel tijdens vullen.
- Stroomrichting-animatie wijst in de stroomrichting (niet meer willekeurig oost/west).

## AKKOORD PLAN: Machines kosten elektriciteit (2026-11-24, user) — GEÏMPLEMENTEERD
**Doel:** bepaalde machines kosten elektriciteit uit het stroomnet.

Keuzes (gebruiker, via vraagronde):
- **Verbruikers (verbruiken stroom):** ⛏️ miner, 🦾 inserter, 🏭 autocrafter. **Alle 1 energie/sec** ("laat het minder kosten").
- **GEEN stroom (uitgesloten):** 💧 **waterpomp** (user: "de pomp ook geen elektriciteit mag gebruiken"), ➡️ loopband (expliciet user-verzoek), 🔥 oven + ♨️ boiler (verbranden kool), ⚡ stoomgenerator (levert stroom), stroompaal/kist/pijp (geen bedrijf).
- **Aansluiting:** machine gebruikt het net van een stroompaal binnen `POLE_RADIUS=2` (Chebyshev, vanaf `fpCenter(b)`) — dezelfde regel als de generator. Geen paal in de buurt → `b.net=null` → geen stroom.
- **Gedrag zonder stroom** (geen paal in aura OF leeg net): machine **stopt VOLLEDIG** + **flitsend ⚡-tekening** op de machine (client, rode badge, `Math.abs(Math.sin(t*5))` als fase, `b.id` als seed).
  - Miner: `b.active=false`, `b.progress=0`, mineert niet.
  - Inserter: bevriest waar-ie staat (`b.cool` wordt niet bijgewerkt).
  - Autocrafter: pauzeert (progress blijft staan).
  - Pomp: draait gewoon door (geen stroom nodig).

Server (`server/index.js`) — geïmplementeerd:
- Constanten: `POWER_CONSUMERS = Set(['miner','inserter','autocrafter'])`; `POWER_DRAIN = { miner:1, inserter:1, autocrafter:1 }` (energie/sec).
- `makeBuilding`: `b.net=null` ook voor verbruikers.
- `rebuildNets()`: generator-lus gegeneraliseerd → koppelt generators EN verbruikers aan paal-net in aura.
- `tickPower(dt)` (nieuw): per verbruiker `b.powered = !!(net && net.energy>0)`; als aangeschakeld `net.energy -= POWER_DRAIN[b.type]*dt`. Draait in `tick()` VÓÓR de machine-lus.
- Early-returns: `tickMiner` (`!b.powered → active=false,progress=0,return`), `tickInserter` (`!b.powered → return` vóór cool-decay), `tickAutocrafter` (`!b.powered → return`). **`tickPump`: géén power-check** (verbruikt geen stroom).
- `bupdate`: `if (POWER_CONSUMERS.has(b.type)) m.net = b.net;`. `briefBuilding`: `o.net = b.net` voor verbruikers.
- Place + Demolish handler: na `rebuildNets()` → `bupdate(nb)` voor alle generators+verbruikers (net-toewijzing kan veranderen).

Client (`client/game.js`) — geïmplementeerd:
- `const POWER_CONSUMERS = new Set(['miner','inserter','autocrafter'])` (spiegel server; géén pomp).
- `drawPowerWarning(b,cx,cy,ts,t)` (nieuw): als `b.net==null` of leeg net → flitsende ⚡-badge (rode cirkel + geel ⚡) boven het footprint-midden. Geroepen uit `drawBuilding` bij verbruikers (`!ghost`).
- `updateBuilding`: `if (POWER_CONSUMERS.has(b.type) && 'net' in m) b.net = m.net;`.
- Paneel-legenda: verbruiker toont `⚡ net: X energie opgeslagen` of `⚡ geen stroom — geen paal in de buurt (max 2 tegels)`.

Geverifieerd: `node --check` server+client OK (pomp-uitzondering).
Nog niet getest (browser): miner zonder paal stopt+flitst; met paal+generator werkt; oven/boiler/band/pomp blijven zonder stroom draaien; demolish paal → stoppen terug.

## AKKOORD PLAN: Elektriciteit (GEWEEKT → zie boven; oorspronkelijke keuzes)
Keuzes (gebruiker):
- **Verbruikers: voor nu GEEN**. Later krijgen autocrafter + inserter energieverbruik (continue 1 energie/sec tijdens werk; bij stroomtekort stopt de machine tot er weer stroom is + flikkerend ⚡-icoontje op de machine).
- **Nieuwe gebouwen (5):**
  1. **Waterpomp** 1×2: één helft OP een water-tegel, de andere op land. Moet op de rand van het water staan. 2 water/sec. Pompt water naar pijpen aangesloten op de LAND-helft (geen richting/R nodig; pijpen verbinden via hun eind, zoals bij banden).
  2. **Pijp** 1×1, gericht (R draaien): vervoert `water` en `steam` exact zoals een loopband (BELT_SPEED, max 1 eenheid/tegel, verbinding via eindjes).
  3. **Boiler** 1×1: 1 water (via pijp) + 1 kool (handmatig/inserter) → **10 stoom**, cyclus **1 sec**. Stoom naar pijp.
  4. **Stoomgenerator** 1×1: trekt stoom uit aangesloten pijp, 1 stoom = 1 energie-eenheid, **5 stoom/sec → 5 energie/sec**. Moet binnen de aura van een stroompaal staan om het net te voeden.
  5. **Stroompaal** 1×1: **5×5 tegels aura** (= straal 2 in alle richtingen, te bevestigen). Aangrenzende palen (8 richtingen) = één net. Machines binnen de aura van een paal gebruiken het net.
- **Stroommodel:** elk net (samenhangend geheel palen) heeft een gezamenlijke energiepool (met cap, bv 1000). Generator laadt op, (later) verbruikers onttrekken.
- **Items:** nieuwe `water` + `steam` (RES-namen, geen tegel; water alleen via pomp).
- **Hotbar:** voor nu gewoon uitbreiden — toetsen 1-9,0 + Q (volgorde: miner, kist, inserter, band, oven, autocrafter, pomp, pijp, boiler, generator, paal). Later verdwijnt de bar → gebouwen craftbaar.
- **UI:** generator/boiler/pomp krijgen visuele status (voortgang/brandstof) op de machine zelf; ⚡-flikkering bij stroomloze verbruiker. Net-status (energie in pool) tonen in HUD of paal-paneel.

## AKKOORD PLAN: Inserter 1-item + Oven (geakkoord 2026-07-22)
Keuzes (gebruiker):
- Inserter: **1 eenheid per draai** (max 1 per 0.25s). Belt/miner/chest pakken allemaal 1 eenheid. Push duwt de (max-1) buffer.
- Oven-snelheid: **1 ingot per ~2s** (1 erts + 1 kool -> 1 ingot).
- Oven-output: **1 slot, 1 type, max 100**.
- Verticale-band bug `off is not defined`: **fix mee**.

Oven (server):
- Nieuw type `oven` (1x1). State: `{ fuel:0, ore:null, out:null, progress:0 }` (slots zijn `{id,n}` of null).
- Recipies: copper ore + coal -> copper ingot; iron ore + coal -> iron ingot.
- `OVEN_CYCLE = 2000ms`. Smelt alleen als ore is copper/iron, fuel>0, out heeft ruimte, en out is leeg of == expected ingot.
- Nieuwe RES: `copper_ingot` + `iron_ingot` (geen tegel, alleen items).
- Inserter: oven = geldig pak-doel (uit out-slot) én duw-doel (naar fuel/ore-slot).
- Band-eindvoer: coal -> oven fuel; copper/iron -> oven ore-slot.
- makeBuilding/bupdate/briefBuilding/demolish/place += oven.

Oven (client):
- RES += ingots (kleuren), BUILD_DEFS.oven {size:1, icon 🔥}, hotbar slot 5 + toets 5.
- drawBuilding oven (gloedt als smelt), paneel 3 slots (ore/fuel/out), openBuilding/renderPanel oven-case, click-conditie += oven, grabFrom/dropTo += oven, updateBuilding spijgelt fuel/ore/out.

Volgorde: server (world.js -> index.js) -> client -> node --check -> herstart -> browser check.

## AKKOORD PLAN: UI — inventaris verborgen + chat doorzichtig (geakkoord 2026-11-10)
Keuzes (gebruiker):
- Inventaris: **verborgen bij spawn**, openen/sluiten met `i` (bestaande toggle blijft werken).
- Chat: **doorzichtig/ingeremd bij rust** (opacity laag; berichten nog zichtbaar, input inactief). Op **y** → helder + input gefocust. **Enter** post het bericht (focust níét meer). Op y-weder / Esc / blur → terug doorzichtig.
- `Enter` opent de chat níét meer; alleen **y**.

Wijzigingen:
- index.html: `#inventory` += `style="display:none"`; `#controls` hint += `i` inventaris + `y` chat (en 1-4→1-5).
- style.css: `#chat` default `opacity:.42` + transition; `#chat.active` → `opacity:1`.
- game.js: verwijder `if (e.code==='Enter') chatInput.focus()`; voeg `KeyY` → `chatInput.focus()` toe; `chatInput` focus/blur → toggle `#chat.active`.

Volgorde: index.html → style.css → game.js → node --check client → browser reload + test.

## AKKOORD PLAN: Crafting-systeem + inventory-redesign (geakkoord 2026-11-10)
Keuzes (gebruiker):
- Nu alleen het **systeem** + de **tussenvormen** (koper→draad, ijzer→staven), steen + machines craften komt LATER.
- **Koperdraad** = hand-craft: **1 koperen staaf (uit oven) → 1 koperdraad** (nieuw item `copper_wire`).
- **IJzeren staven** blijven **alleen oven** (geen hand-craft).
- **Machines**: plaatsen blijft **gratis/vrij** (geen consumptie); craften van machines = later.
- **Craft-UI**: eigen paneel met grid + tooltips (naam + recept), openen/sluiten met **C**, 1 click = 1× craften.
- **Wijziging (2026-11-18)**: inventory + crafting samengevoegd in ÉÉN paneel `#invCraft` met twee tabs (Inventaris / Craften). `i` → Inventaris-tab, `c` → Craften-tab, tab knoppen klikbaar, Esc sluit. Oorspronkelijke 2 aparte panelen (`#inventory` + `#craftPanel`) zijn vervangen.
- **Inventory**: emoji-iconen per item (Factorio-achtig), data-gedreven `ITEMS`-catalogus.
- **Wijziging (2026-11-18, user)**: craften duurt **1s per item** met **craft-queue**. Links klik = +1 in queue (badge getal op het item), rechtermuisklik = −1 uit queue. Laadbar **onder het personage** tijdens craften (server-authoritatief, via `craft`-veld in pos-broadcast: `{id, n, prog}`).

Queue-implementatie (server/index.js):
- `CRAFT_TIME=1000`ms, `CRAFT_QUEUE_MAX=50`; speler staat `craftQueue[]` + `craftProg`.
- `case 'craft'`: valideert HELE queue (helper `queueCost`) → push + `{t:'cqueue',n}`. `case 'cunqueue'`: pop + cqueue.
- tick-loop: `craftProg += TICK_MS`; bij `>= CRAFT_TIME` → `craftProg -= CRAFT_TIME` (belangrijk: anders lopen resterende items per tick weg!), shift item, materialen verbruiken (bij te weinig: `perr` + skip), `sendInv`, en `cqueue` sturen (badge updaten naar 0).
- pos-broadcast: `craft: {id, n, prog} | 0` per speler.
- Badge (client): `setCraftBadge()` — wordt bij ELKE pos (20 TPS) van eigen speler bijgewerkt én op `cqueue`; badge is dus server-stuurbaar en verdwijnt gegarandeerd bij lege queue (fix: badge bleef op oude pagina's staan).

Wijzigingen:
- server/index.js: `CRAFT = { copper_wire: { inputs:{copper_ingot:1}, output:{id:'copper_wire',n:1} } }`; helpers `countItem(p,id)` + `removeItem(p,id,n)`; `case 'craft'` (valideert inputs → verbruikt → `addItem(p.inv,...)` → `sendInv(p)`).
- client/game.js: `ITEMS` (icon+name) + `itemIcon/itemName` + `CRAFT_UI`; `renderInventory`/`renderPanel`/cursor tonen emoji (conditie `ITEMS[s.id]` i.p.v. `RES`); `buildCraftPanel`/`toggleCraft`; `KeyC` → toggleCraft.
- index.html: `#craftPanel` (head + `#craftSlots` + legend); `#controls` += `C` craften.
- style.css: `.slot-item` → gecentreerd emoji (flex); `#craftPanel`/`.craft-slot`/`.craft-icon`/`.craft-name` styling.

Volgorde: server → client → html → css → node --check (server+client) → herstart server → browser: craft paneel, koperstaaf→koperdraad, inventaris emoji.

## Nog te doen / ongetest
- Crafting-recepten nu (2026-11-18): koperen staaf→koperdraad; ijzeren staaf + koperdraad→basic chip; ijzeren staaf→**2× tandwiel** (`gear`, output n:2). Badges zijn nu per-recept (server stuurt `cqueue.counts`, client `.craft-q[data-id]`).
- Nog te doen crafting: steen-recipes en **machine-recipes** (dan place consumeert het item).
- server/smoketest.js is nog niet bijgewerkt voor machine-transport.
- Volledige end-to-end: items vloeien van miner tot gevulde kist in realtime (nog niet gecontroleerd met items erin).
- Langetermijn: stoomgenerators, elektrische oven, elektrische miner.

## Afspraken (uit AGENTS.MD + user)
- Geen wachtwoorden/keys in deze file.
- Vraag vóór commit/push.
- **User test zelf altijd de browser** na afloop van code. Ik doe alleen snelle checks (syntax, ws/automated tests) en meld dan klaar → user geeft terug wat goed/slecht werkt. Geen uitgebreide browser-verificatie meer door mij tenzij gevraagd.
