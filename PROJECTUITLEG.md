# Hoe Fabriek.io in elkaar zit

[Spelersgids met screenshots](docs/SPELERSGIDS.md) · [Installatie](README.md#1-starten)

Fabriek.io bestaat uit een browserclient en een Node.js-server. Met `npm start` start je `server/index.js`. Die server levert de webpagina en houdt via een WebSocket-verbinding de spelers op de hoogte van de spelwereld. De browser stuurt acties door, zoals bewegen en bouwen. De server controleert of die acties mogen, werkt de spelwereld bij en stuurt de wijzigingen naar de browser.

```mermaid
flowchart LR
    Browser[Browser] <-->|WebSocket| Server[Gameserver]
    Server --> Wereld[Wereld en spelregels]
    Server --> Spelhulp[Spelhulp]
    Spelhulp <-->|HTTPS| VIVES[VIVES-model]
    Spelhulp --> Bronnen[Spelhandleidingen en spelgegevens]
```

## Wereld, verbinding en simulatie

Bij het verbinden stuurt de server een `init`-bericht met de kaart, gebouwen, spelers, recepten en onderzoeksstatus. Daarna gaan er gerichte updates over dezelfde WebSocket. De browser stuurt acties zoals `input`, `place` en `craft`. De server controleert onder meer bouwbereik, materiaal, voetafdruk en vrijgespeelde recepten voordat hij de speltoestand wijzigt.

De simulatie draait op stappen van 50 ms, ongeveer twintig per seconde. In die stappen verwerkt de server beweging, mijnen, machineproductie, transportbanden, elektriciteit en vloeistoffen. De browser tekent op zijn eigen renderfrequentie. Hij maakt beweging vloeiender tussen positie-updates en hergebruikt getekende kaartdelen op alle zoomniveaus. Na bijvoorbeeld bomen kappen of bouwen worden de getroffen kaartdelen opnieuw getekend.

### Twee speelmodi

| Verbinding | Wereld | Levensduur |
| --- | --- | --- |
| Gewone WebSocket op `/` | Eén gedeelde multiplayerwereld. De server genereert de kaart met `WORLD_SEED`. | Tot de server stopt. |
| WebSocket op `/tutorial` | Een eigen wereld per tutorialverbinding, met zaad 1337 en vooraf geplaatste oefenopstellingen. | Tot die verbinding sluit. |

De server bepaalt of een tutorialopdracht klaar is. Pas daarna kan de speler verder naar de volgende oefenplek. Bij de laatste stap krijgt de voorbeeldfabriek brandstof. De browser toont de markeringen, uitleg en voortgang.

![Voorbeeldfabriek met productielijn, inventarispaneel en actieve machines](docs/screenshots/voorbeeldfabriek.jpg)

*Het terrein en de iconen worden in de browser getekend. De server bepaalt onder meer welke items op de banden liggen, hoeveel koperdraad in de kist zit en welke machines actief zijn.*

### Van water naar stroom

De server berekent vloeistofstromen door aangrenzende pijpen en machinepoorten. De boiler zet water met brandstof om in stoom. De generator voert energie aan een net zolang dat net plaats heeft. Stroompalen vormen de verbinding tussen generator en verbruikers. De browser tekent pijpbochten en aftakkingen op basis van aangrenzende aansluitingen en gebruikt de gemelde vloeistofstromen om de leiding te animeren.

![Waterpomp, boiler en stoomgenerator met zichtbare vloeistofstroom en netstatus](docs/screenshots/stroom.jpg)

## Server en spelregels

| Bestand | Wat het doet |
| --- | --- |
| [server/index.js](server/index.js) | Start de gameserver, verwerkt acties van spelers en laat de simulatie lopen. Hier staan onder meer craftingrecepten, inventarissen, bouwregels en de werking van machines en stroomnetten. |
| [server/world.js](server/world.js) | Genereert de kaart uit een wereldzaad. Verdeelt water, ertsen, olie, bossen, stenen, kliffen en decoratieve begroeiing. |
| [server/research.js](server/research.js) | Bevat de technologieën, vereiste science packs, onderzoeksvoortgang en vrij te spelen recepten. |
| [server/fluid-industry.js](server/fluid-industry.js) | Verwerkt vloeistofstromen en de werking van onder andere pompen, olieraffinaderijen en chemische fabrieken. |
| [client/industry.js](client/industry.js) | Bevat gegevens over gebouwen, stroompalen en industriële recepten. Zowel de server als de browser laden dit bestand. |
| [client/belt-paths.js](client/belt-paths.js) | Berekent de routes en bochten van transportbanden. De server gebruikt die routes voor items en de browser gebruikt ze om de banden te tekenen. |

## Browser en vormgeving

| Bestand | Wat het doet |
| --- | --- |
| [client/index.html](client/index.html) en [client/style.css](client/style.css) | Bepalen de indeling en het uiterlijk van de spelpagina, met onder meer het canvas, de inventaris, het craftingmenu en de chat. |
| [client/game.js](client/game.js) | Verwerkt toetsen en muis, volgt de speler met de camera, regelt het zoomen en toont de speltoestand die via WebSocket binnenkomt. |
| [client/world-art.js](client/world-art.js) | Tekent het terrein, water, grondstoffen, kliffen en begroeiing. Bewaart getekende kaartdelen in twee resoluties zodat de browser ze op alle zoomniveaus kan hergebruiken. |
| [client/icons.js](client/icons.js) en [client/engineer.js](client/engineer.js) | Tekenen de iconen van items en machines en het uiterlijk en de animaties van de ingenieur. |
| [client/audio.js](client/audio.js) | Maakt de muziek en geluidseffecten met de Web Audio API en onthoudt de geluidsinstelling. |

## AI-spelhulp

Een `/ai`-vraag loopt van de browser via de gameserver naar de VIVES-dienst. Voor spelinformatie kan het model alleen-lezen hulpmiddelen gebruiken. De server koppelt spelersgegevens aan de eigen verbinding en geeft alleen toegang tot de vooraf gekozen handleidingen. Als de hulp een sectie leest, voegt de server die bron toe aan het antwoord.

| Bestand of map | Wat het doet |
| --- | --- |
| [server/game-help.js](server/game-help.js) | Bouwt de instructies voor de spelhulp, bewaart de recente gespreksgeschiedenis per speler en stuurt vragen via HTTPS naar het VIVES-model `qwen3.8-27b`. De server stuurt het antwoord op `/ai` privé terug. |
| [server/game-help-tools.js](server/game-help-tools.js) | Laat de spelhulp de inventaris en positie van de vragende speler, craftingrecepten en toegestane spelhandleidingen raadplegen. |
| [game-docs](game-docs/) | Bevat de spelhandleidingen over de bediening en het bouwen van een fabriek. |
| [experiments/llm](experiments/llm/) | Bevat terminalexperimenten waarmee je de chat en de hulpmiddelen van de spelhulp los kunt proberen. |

## Gebruikte bibliotheken

Het project installeert twee directe npm-afhankelijkheden. [package.json](package.json) legt die vast, samen met het startcommando. [package-lock.json](package-lock.json) legt de concrete versies van de volledige installatie vast.

| Bibliotheek | Waarvoor Fabriek.io ze gebruikt |
| --- | --- |
| `express` | Levert de HTML, CSS en JavaScript uit `client/` via HTTP wanneer je de gamepagina opent. |
| `ws` | Draait de WebSocket-server voor multiplayerverkeer. De servertests gebruiken `ws` ook om een spelerverbinding na te bootsen. |

De browserscripts gebruiken rechtstreeks de ingebouwde WebSocket API, Canvas 2D voor de beelden, Web Audio voor het geluid en `localStorage` voor instellingen. De server gebruikt ook modules die standaard bij Node.js zitten, zoals `http` voor de webserver, `https` voor de AI-aanvragen, `fs` voor het lezen van de spelhandleidingen en `path` voor bestandspaden.

## Waar begin je bij een wijziging?

| Onderdeel | Begin hier |
| --- | --- |
| Terrein, ertsen en begroeiing | [server/world.js](server/world.js) voor de kaart en [client/world-art.js](client/world-art.js) voor de weergave. |
| Crafting, inventaris of machines | [server/index.js](server/index.js) voor de spelregels. Het menu en de tekenfuncties staan in [client/game.js](client/game.js). |
| Onderzoek en vrij te spelen recepten | [server/research.js](server/research.js) voor de technologieën en hun vereisten. |
| Tutorial | Zoek `setupTutorial` en `advanceTutorial` in [server/index.js](server/index.js) en `renderTutorial` in [client/game.js](client/game.js). |
| Uitleg die de spelhulp kan opzoeken | Pas de bijbehorende sectie in [game-docs](game-docs/) aan. |

## Starten en testen

- De installatie, het opstarten en de omgevingsvariabelen staan in de [README](README.md#1-starten).
- [tests](tests/) bevat controles voor multiplayer, craftingmachines, vloeistoffen en stroom, plus een meting van de updatesnelheid. De spelhulptest gebruikt een nagebootst AI-model en kan draaien zonder schoolverbinding. [Testinstructies in de README](README.md#5-projectstructuur)
