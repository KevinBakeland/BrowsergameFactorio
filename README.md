# Fabriek.io

Een kleine **multiplayer Factorio-achtige browsergame**. Je loopt over een
gegenereerde wereld, mijnt erts, kappt bomen en bouwt machines (ovens,
inserters, banden, laboratoria, stroomnetten, een olie-industrie).

De server berekent beweging, mijnwerk en machines. Spelers in dezelfde multiplayerwereld zien zo dezelfde fabriek.

**Documentatie** · [Spelersgids met screenshots](docs/SPELERSGIDS.md) · [Technische opbouw](PROJECTUITLEG.md)

> **Multiplayer:** open de game in een tweede tab (of deel de link) en speel samen.
> Er is een spelchat én een privé-spelhulp via `/ai`.

---

## 1. Starten

### Vereisten

- **Node.js** ≥ 16 (getest op Node 22)
- Een browser (Chrome / Firefox / Edge)

### Stappen

1. **Dependencies installeren** (één keer):

   ```bash
   npm install
   ```

   Dit haalt alleen `express` + `ws` op (de enige twee dependencies).

2. **Server starten** — in Windows PowerShell:

   ```powershell
   # (optioneel, alleen nodig voor de /ai-spelhulp) laad je VIVES-school-API-sleutel in:
   $key = Read-Host "VIVES-school-API-sleutel" -AsSecureString
   $env:VIVES_LLM_API_KEY = [System.Net.NetworkCredential]::new('', $key).Password

   # start de server:
   npm start
   ```

   > Bij de `Read-Host`-regel typt je je API-sleutel (de letters worden niet
   > zichtbaar getoond). Zonder sleutel werkt de game gewoon; alleen de
   > privé-spelhulp (`/ai`) is dan niet beschikbaar.

3. **Open in je browser:**

   ```
   http://localhost:3000
   ```

4. Kies **Meedoen** voor multiplayer of **Singleplayer-tutorial** voor vijf oefeningen en een voorbeeldfabriek. Voor multiplayer kun je de game in een tweede tab of venster openen.

Bij start toont de server:

> `Fabriek.io draait op http://localhost:3000 (wereldzaad 1337)`

> ⚠️ **LET OP:** de wereld leeft alleen in het geheugen van de server.
> Server herstarten = een verse, lege wereld. Er is nog geen bewaren op schijf.

---

## 2. Configuratie (omgevingsvariabelen)

| Variabele      | Betekenen                                          | Standaard |
| -------------- | -------------------------------------------------- | --------- |
| `PORT`         | Poort waarop de server luistert                    | `3000`    |
| `WORLD_SEED`   | Zaad voor de (deterministische) wereld             | `1337`    |
| `VIVES_LLM_API_KEY` | API-sleutel voor de privé-spelhulp (`/ai`)   | *(geen)*  |

Dezelfde `WORLD_SEED` geeft dezelfde wereld (handig voor herhaalbare tests).

Voorbeeld in Windows PowerShell:

```powershell
$env:PORT = 8080; node server/index.js
```

---

## 3. Sturen / toetsen

Standaard toetsen, aanpasbaar via de knop **“Controls”** (keuze wordt in de
browser onthouden, in `localStorage` onder `fabriek_binds`).

| Toets              | Actie                                              |
| ------------------ | -------------------------------------------------- |
| `W A S D`          | Bewegen (ook met pijltjes)                         |
| `R`                | Draaien (bij het plaatsen van een machine)         |
| Linkermuisklik     | Bouwen / interactief klikken (erts = minen, boom = kappen) |
| Rechtermuisklik    | Een stapel halveren of één item neerleggen. Op een inventarisgebouw met lege cursor start je bouwen. |
| `I`                | Inventaris openen                                  |
| `C`                | Craft-menu openen                                  |
| `T`                | Onderzoek (research)                               |
| `F`                | Underground-belt: ingang/uitgang wisselen          |
| `E`                | Auto in-/uitstappen                                |
| `Y`                | Chat openen                                        |
| `1..0 Q L Z X B V` | Hotbar-slots (machines selecteren, 17 slots)       |

Shift+rechtsklik op een gebouw in je inventaris om die stapel te splitsen. Met de linkermuisknop kun je een hele stapel oppakken, neerleggen of slepen.

### Chat

| Commando      | Actie                                              |
| ------------- | -------------------------------------------------- |
| `/ai`         | Wisselen naar de privé-spelhulp (VIVES-schooldienst) |
| `/ai <vraag>` | Privé-spelhulp + meteen een vraag stellen          |
| `/cheat`      | Cheat-modus (lokaal)                               |

Probeer `/ai Hoeveel steen heb ik en hoeveel moet ik nog verzamelen voor een oven?` voor een antwoord over je eigen inventaris. Met `/ai Hoe sluit ik een stoomgenerator aan?` kan de bot de spelhandleiding raadplegen. De chat toont de gebruikte handleiding en sectie bij het antwoord.

Met een geladen school-API-sleutel kun je de tooluitvoering ook in de terminal volgen. `node experiments/llm/tools.js --one-tool` demonstreert één tool op een fictieve speler. `node experiments/llm/tools.js` combineert de inventaris met een craftingrecept.

---

## 4. Wat er in het spel kan

- **Wereld:** 240×180 tegels, deterministisch gegenereerd uit een zaad.
- **Startinventaris:** één Burner Miner, één oven en één Burner Inserter.
  Tegeltypes: gras, water, kolenerts, ijzererts, kopererts, steen, bomen, olie, rotsblokken en kliffen.
- **Begroeiing:** struiken en lang gras zijn decoratief. Bij het plaatsen van een gebouw verdwijnt de begroeiing onder het hele oppervlak.
- **Obstakels:** rotsblokken en kliffen blokkeren lopen, rijden en bouwen. Breek rotsblokken met een linksklik voor steen en een ertsbonus. Grote rotsen nemen 2×2 tegels in en leveren meer grondstoffen op. De kaart heeft ongeveer tien klifformaties. Twee grotere hoefijzervormige kliffen hebben een ingang naar een open binnenruimte.
- **Grondstoffen:** elke ertstegel bevat 200 eenheden. Olie is schaars. De kaart bevat ongeveer tien tot twaalf groepjes van drie of vier bronnen, met ruimte voor afzonderlijke pumpjacks.
- **Gebouwen:** miner, kist, inserter, loopband, oven, autocrafter, waterpomp,
  pijp, boiler, stoomgenerator, stroompaal, research-lab, auto en de
  olie-industrie (raffinage, chemicaliën, etc.).
- **Stroom:** stroompalen koppelen aan elkaar; generators leveren stroom;
  verbruikers (miner, inserter, machine, lab) hebben stroom nodig. Er worden
  draden getekend tussen palen die daadwerkelijk in één net zitten (niet
  alleen nabij, maar ook binnen elkaars bereik).
  Paaltypes: `pole` (reach 4), `pole_medium` (reach 9), `pole_big` (reach 30).
- **Onderzoek:** rode + groene science-packs; onderzoeksvelden (labs)
  ontgrendelen nieuwe machines en recepten.
- **Vloeistoffen:** water, stoom en olie stromen door een pijpnet
  (continuum-model met diffusie van rijk naar arm).

---

## 5. Projectstructuur

Voor een uitleg per onderdeel en bibliotheek, zie [Hoe Fabriek.io in elkaar zit](PROJECTUITLEG.md).

Waar de belangrijkste files zitten:

```
fabriek/
├─ package.json          npm-scripts + dependencies (alleen express + ws)
├─ README.md            dit bestand
├─ AGENTS.MD            samenwerkingsregels voor (AI-)bijdragers
├─ MEMORY.MD            werknotities / geheugen van wat er gedaan is
├─ Ideas.md             functie-ideeën
│

├─ server/              DE SERVER (autoritaire game-logic)
│  ├─ index.js          HOOFDBESTAND: express + WebSocket server, alle
│  │                    game-state, tick-loop (20 TPS), bouwen/slopen,
│  │                    stroomnetten (rebuildNets), vloeistofnetten, etc.
│  ├─ world.js          deterministische wereldgeneratie uit een zaad
│  ├─ research.js       technologieën, science, research-logic
│  ├─ fluid-industry.js olie-/vloeistof-industrie (raffinage, chemicaliën)
│  └─ game-help.js      prompt-bouw + spelhulp voor de AI-chat (/ai)
│
├─ client/              DE CLIENT (browser: Canvas + input)
│  ├─ index.html        HOOFDPAGINA: canvas, HUD, inventaris, craft,
│  │                    onderzoek, chat, join-screen
│  ├─ game.js           HOOFDCLIENT: renderloop, toets/muiss, net-visualisatie
│  │                    (draden tussen palen), interpoleert server-updates
│  ├─ industry.js       GEDEELDE data: gebouwen, palen (reach/coverage),
│  │                    processen. Wordt door SERVER én CLIENT gebruikt.
│  ├─ belt-paths.js     GEDEELDE band-routing (server én client gebruiken
│  │                    dezelfde bocht-logica)
│  ├─ world-art.js      terrein-/textuurrendering (gecacheerd per kaartdeel)
│  ├─ engineer.js       de "ingenieur"-personage (sprite)
│  ├─ icons.js          item-/gebouwen-iconen (Canvas-sprites)
│  ├─ audio.js          Web Audio soundtrack + geluidseffecten (met dempknop)
│  └─ style.css         styling van de UI
│
├─ game-docs/           goedgekeurde spelhandleidingen voor de spelhulp
│
├─ tests/               tests van de spelhulp en de draaiende gameserver
│  ├─ smoketest.js      multiplayer, lopen, mijnen en chat
│  ├─ autocraftertest.js plaatsing en receptkeuze van de autocrafter
│  ├─ pipetest.js       water, stoom en vloeistofstromen
│  ├─ eleksmoketest.js  leidingtest met stroomproductie en afkoppelen
│  ├─ ticktest.js       meet het aantal positie-updates per seconde
│  └─ game-helptest.js  privéchat, tools en bronvermeldingen met een modelmock
│
└─ experiments/
   └─ llm/              VIVES-school experimenten met chat en tools
```

Start een aparte server voor tests vanuit de hoofdmap met PowerShell.

```powershell
$env:PORT = '3001'
$env:WORLD_SEED = '1337'
node server/index.js
```

Draai een test in een tweede PowerShell-venster met dezelfde poort.

```powershell
$env:PORT = '3001'
node tests/smoketest.js
```

Start voor `pipetest.js` en `eleksmoketest.js` telkens een verse server, zodat de testopstelling vrij is. Draai `node tests/game-helptest.js` rechtstreeks vanuit de hoofdmap voor de spelhulptest met modelmock.

---

## 6. Gedeelde bestanden (belangrijk om te weten)

`client/industry.js` én `client/belt-paths.js` staan in de **client**-map, maar
worden **óók door de server geladen** (`require('../client/...')`).

Wijzig je daar iets (bijv. de `reach` van een stroompaal), dan geldt het zowel
voor de echte netwerk-logic op de server als voor de tekening op de client.
**Herstart daarna de server**, want de server laadt de waarde bij start op.

---

## 7. Interne werking (voor wie mee wilt helpen bouwen)

- **Tick-loop:** de server tickt op een vast rooster van 50 ms = **20 updates
  per seconde** (driftvrij). Beweging, mijnwerk en machines worden hier
  geïntegreerd.
- **Wereld:** 240×180 tegels, gegenereerd vanuit een zaad (deterministisch).
- **Snelheid:** speler = 5.2 tegels/sec; minen = 1.4 ertseenheden/sec;
  band = 1.6 tegels/sec.
- **Stroomnet:** `rebuildNets()` (in `server/index.js`) bouwt na elke
  verandering de netten opnieuw op (flood-fill over palen binnen elkaars bereik).
- **Net-sync:** de client ontvangt per paal zijn net-id en de energie per net,
  en tekent daarop de draden + de "aan/uit"-gloed.

---

## 8. Noten

- De enige dependencies zijn `express` + `ws`; er is geen bundler/framework nodig.
- Dit project wordt (deels) met AI-assistentie ontwikkeld; zie `AGENTS.MD` voor
  de afspraken (plannen, `MEMORY.MD` bijhouden, pas committen op verzoek).
- Werken wordt bijgehouden in `MEMORY.MD` (werknotities), niet in dit bestand.
