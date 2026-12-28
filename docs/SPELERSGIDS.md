# Fabriek.io · Spelersgids

[Installatie en starten](../README.md#1-starten) · [Technische opbouw](../PROJECTUITLEG.md)

Vorm erts om tot onderdelen en laat machines het werk overnemen. Begin met de singleplayer-tutorial of bouw meteen samen in de multiplayerwereld.

- [Eerste keer spelen](#eerste-keer-spelen)
- [Bediening en inventaris](#bediening-en-inventaris)
- [Mijnen, craften en smelten](#mijnen-craften-en-smelten)
- [Productie automatiseren](#productie-automatiseren)
- [Elektriciteit en pijpen](#elektriciteit-en-pijpen)
- [Onderzoek en olie](#onderzoek-en-olie)
- [Chat en spelhulp](#chat-en-spelhulp)

## Eerste keer spelen

Start de server met `npm start` en open `http://localhost:3000`. Vul een spelersnaam in en kies een speelmodus.

| Modus | Wat je kunt verwachten |
| --- | --- |
| **Singleplayer-tutorial** | Een eigen wereld met vijf oefeningen. Je wint steenkool, maakt tandwielen, smelt ijzer, maakt stoom en sluit een generator aan. Na het afronden ga je naar een werkende voorbeeldfabriek waarin je verder kunt bouwen. |
| **Meedoen** | Een gedeelde wereld op dezelfde server. Je begint met een Burner Miner, een oven en een Burner Inserter. Open een tweede tab of geef medespelers het adres van de gameserver om samen te spelen. |

Wacht in de tutorial tot de knop **Volgende oefening** verschijnt. De gele markering wijst aan welk vak of gebouw je nodig hebt.

![Eerste tutorialoefening met een geel gemarkeerde steenkooltegel](screenshots/tutorial.jpg)

*De eerste oefening leert je steenkool winnen. In het paneel staat wat je moet aanklikken en waar je de opbrengst vindt.*

> De server bewaart de wereld in het geheugen. Een serverherstart maakt een nieuwe wereld. Met **Terug naar start** verlaat je je eigen tutorialwereld.

## Bediening en inventaris

| Actie | Bediening |
| --- | --- |
| Lopen en zoomen | Gebruik **WASD** of de pijltjes. Scroll boven de kaart om te zoomen. |
| Inventaris, craften en onderzoek | Druk op **I**, **C** of **T**. Via **Controls** kun je toetsen aanpassen. |
| Machine openen of voorwerp oprapen | Klik links op de machine of het voorwerp. Loop eerst dicht genoeg bij een voorwerp. |
| Hele stapel verplaatsen | Klik links om op te pakken en nog eens links op een doelvak. Slepen werkt ook. |
| Halve stapel oppakken | Rechtsklik met een lege cursor. Bij vijf items pak je er drie. Voor gebouwstapels in je inventaris gebruik je **Shift+rechtsklik**. |
| Eén item neerleggen | Rechtsklik met een stapel aan de cursor. In een vak gaat er één item bij. Op de kaart valt het bij je speler op de grond. |
| Gebouw plaatsen | Rechtsklik met een lege cursor op het gebouw in je inventaris. Draai het met **R** en klik links om te plaatsen. Bij een ondergrondse band wisselt **F** tussen ingang en uitgang. |
| Annuleren of slopen | Rechtsklik of druk op **Esc** om de bouwmodus te sluiten. Buiten de bouwmodus sloop je met rechtsklik en een lege cursor. Gebouwen die je uit je inventaris hebt geplaatst vallen als item op de grond. |
| Auto gebruiken | Loop naar de auto en druk op **E** om in of uit te stappen. Klik op de auto om brandstof toe te voegen. |

## Mijnen, craften en smelten

1. **Verzamel grondstoffen.** Sta stil en klik op een ertsveld, boom of rots binnen twee tegels van het midden van een tegel in dat veld. Een aaneengesloten ertsveld deelt zijn voorraad. Water en kliffen blokkeren de route. Struiken en lang gras zijn decoratie en verdwijnen onder een geplaatst gebouw.
2. **Maak onderdelen.** Open het craftmenu met **C** en klik op een recept. De voortgang verschijnt terwijl het recept in de wachtrij staat. Rechtsklik op een recept om één aanvraag uit de wachtrij te halen.
3. **Smelt ertsen.** Stop ijzererts of kopererts in **Grondstof** en doe hout of steenkool in **Brandstof**. Haal de staven uit **Product**. Een oven gebruikt één kool of twee hout per smeltbeurt.

![Craftingmenu in de tutorial met het recept voor tandwielen](screenshots/crafting.jpg)

*In oefening twee gebruik je één ijzerstaaf voor twee tandwielen.*

![Ovenpaneel met aparte vakken voor ijzererts, steenkool en ijzerstaven](screenshots/oven.jpg)

*In oefening drie zie je de gesmolten ijzerstaaf rechts in het productvak.*

## Productie automatiseren

Plaats een Burner Miner op een ertsveld en geef hem hout of kool. Zet er een Burner Inserter naast om het product naar een loopband, oven of kist te brengen. Beide brandstofmachines krijgen vijf werkbeurten uit één hout en tien uit één kool. De elektrische versies werken zodra hun stroomnet energie levert.

Een inserter pakt aan één kant en legt af aan de tegenoverliggende kant. Draai hem tijdens het bouwen zodat de bron en bestemming goed uitkomen. Loopbanden tekenen automatisch bochten waar ze aansluiten. Een inserter houdt zijn vracht vast als de bestemming vol is. Een kist kan dienen als voorraad tussen twee machines.

```mermaid
flowchart LR
    M[Miner] --> I[Inserter] --> L[Loopband]
    L --> O[Oven] --> K[Voorraadkist]
    K --> A[Autocrafter] --> U[Uitvoerkist]
```

Armen brengen items van de ene stap naar de volgende. In de voorbeeldfabriek gaat kopererts door de oven en maakt de autocrafter van de koperstaven koperdraad.

![Werkende productielijn van elektrische miner tot kist met koperdraad](screenshots/voorbeeldfabriek.jpg)

*Links begint de lijn met kopererts. Het geopende paneel rechts toont koperdraad in de laatste kist.*

## Elektriciteit en pijpen

1. Plaats een **waterpomp** aan de oever met de waterkant naar het water.
2. Leg **waterpijpen** tussen de pomp en de **boiler**. Geef de boiler hout of kool.
3. Verbind de stoomkant van de boiler met de **stoomgenerator** via een aparte leiding.
4. Plaats een **stroompaal** binnen bereik van de generator. Breid het net met verbonden palen uit tot bij je elektrische machines.

Pijpen tekenen hun rechte stukken, bochten en aftakkingen op basis van aangrenzende aansluitingen. Elke pijp voert één vloeistof tegelijk. Blauwe stroom in de pijp toont water. De stoomleiding voert stoom van de boiler naar de generator. Klik op de generator om de stoombuffer en opgeslagen energie te zien.

![Waterpomp aan de oever met boiler, aangesloten stoomgenerator en het generatorpaneel](screenshots/stroom.jpg)

| Signaal | Wat je controleert |
| --- | --- |
| Vlam boven een brandstofmachine | Controleer of er hout of kool in de brandstofsleuf zit. |
| Bliksem boven een elektrische machine | Controleer of een stroompaal dichtbij staat en het aangesloten net energie levert. |
| Wel stroom of brandstof, geen productie | Controleer het recept, de invoer en de vrije ruimte in het uitvoervak. |

## Onderzoek en olie

Plaats een **onderzoekslab**, sluit het aan op een stroomnet en laad de gevraagde science packs. Open met **T** de gedeelde onderzoekswachtrij. De kaart van elke technologie toont de vereisten, de benodigde science packs en de recepten die je vrijspeelt. Meerdere labs kunnen tegelijk bijdragen.

![Onderzoekspaneel met science packs, vrij te spelen recepten en de wachtrijknoppen](screenshots/onderzoek.jpg)

*Met rode science begin je onder andere aan Automation en Logistics. Logistic science pack speelt de groene packs vrij waarmee je verder onderzoek kunt doen.*

| Onderzoekspad | Wat het oplevert |
| --- | --- |
| Automation en Logistics | Autocrafters, langere inserters, ondergrondse banden en splitters. |
| Staal, groene science en vervolgonderzoek | Stalen ovens, snellere banden, assemblers, grotere stroompalen, motoren, auto's en extra inventarisruimte. |
| Fluid handling en Oil processing | Opslagtanks, vloeistofpompen, pumpjacks, raffinaderijen en chemische fabrieken. |
| Plastics, Sulfur processing en vervolgonderzoek | Plastic, zwavel, zwavelzuur, batterijen en geavanceerde circuits. |

Plaats voor olieproductie een **pumpjack** op een oliebron en geef hem stroom. Voer de ruwe olie via een pijp naar de raffinaderij om petroleumgas te maken. Leid dat gas naar een chemische fabriek. Die gebruikt het met de overige ingrediënten van het gekozen recept, bijvoorbeeld steenkool voor plastic.

## Chat en spelhulp

Open chat met **Y**. Gewone berichten gaan naar de andere spelers in dezelfde wereld.

- **`/ai`** opent de privéspelhulp. Met **`/ai Hoe sluit ik een stoomgenerator aan?`** stel je direct een vraag. De hulp kan recepten, je eigen inventaris en spelhandleidingen raadplegen. De server heeft hiervoor een VIVES-sleutel nodig. [Serverconfiguratie](../README.md#2-configuratie-omgevingsvariabelen)
- **`/cheat`** toont het bouwmenu voor het testen van opstellingen. Typ het opnieuw om het menu te sluiten.

[Terug naar de README](../README.md) · [Bekijk de technische opbouw](../PROJECTUITLEG.md)
