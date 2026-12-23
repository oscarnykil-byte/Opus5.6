# Skvallerholmen

En liten ö i webbläsaren där fem invånare minns, skvallrar och missförstår varandra, även när ingen tittar.

Öppna `index.html` i en webbläsare. Inget bygge och inga beroenden (typsnitten hämtas från Google Fonts om du är uppkopplad).

## Så fungerar det

- **Fakta och tro är olika saker.** En händelse sparas som den var. Varje invånare har sin egen version, med källa och säkerhet.
- **Rykten förvrängs på vägen.** Den som berättar kan bredda på, minnas fel plats eller byta ut den skyldige mot någon hen ogillar.
- **Tro styr känslor.** Får någon höra en bättre version tas den gamla känslan tillbaka.
- **Holmbladet** trycks kl. 05.30 utifrån vad redaktören Vera tror, och läses kl. 08. Det som står där börjar ön tro på.
- **Du kan prata med invånarna.** På claude.ai svarar Claude i rollen och får bara veta det invånaren själv tror. Det du berättar blir ett rykte som alla andra. Lokalt finns färdiga frågor med svar ur simuleringen.
- **Du är vädret:** flaskpost, dimma, fyren och storm.
- **Ön lever vidare när du är borta:** ungefär ett dygn på två timmar, högst två veckor. Den sparas i webbläsaren.

## Filer

| Fil | Innehåll |
| --- | --- |
| `sim.js` | Simuleringen, utan DOM och med sparbart slumpfrö |
| `render.js` | Ritar ön på canvas, ändrar aldrig simuleringen |
| `app.js` | Tid, paneler, krafter, ljud och sparning |
| `voice.js` | Invånarnas röster: frågor till Claude, och enklare svar utan |
| `test.js` | `node test.js` kör 60 öar i 20 dygn, `node test.js tidning 7` skriver ut två veckors tidningar |
