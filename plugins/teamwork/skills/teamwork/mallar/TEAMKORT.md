# Teamkort för [projekt]

Ansvarig: [team och roll]

Kontakt: [godkänd kontaktväg]

Källa: [namn och eventuell tillåten länk, version eller beslutsdatum]

Kontrollerat mot källan: [datum eller ej verifierat]

Granska igen: [datum eller vid ändring av angiven förutsättning]

## Vad gäller här?

[Korta konkreta besked, när de gäller och hur de kan kontrolleras i projektet.
Markera uttryckligen om det saknas ett godkänt besked.]

## När något är oklart

Kortet är en kopia. Om det är inaktuellt, okontrollerat eller motsäger kod,
tester eller andra beslut, visa avvikelsen och kontrollera med ägaren före
en beroende ändring. Fortsätt med oberoende arbete. Påstå aldrig att en
extern källa lästs bara för att länken finns här.

## Engångskoppling

Gör detta endast när användaren ber dig koppla projektet. Kontrollera
att kortet gäller detta repo och att användaren godkänt innehållet för
repots läsare. Om det är oklart, visa vad som behöver avgöras. Använd inte
en ofylld mall. Läs befintliga instruktioner. Bevara dem och egna ändringar.
Arbeta bara i projektroten, i vanliga filer. Följ inte symboliska länkar.

1. Skapa AGENTS.md om den saknas, annars lägg till blocket nedan en gång
   om motsvarande hänvisning saknas. För Codex har en icke-tom
   AGENTS.override.md företräde. Finns den, se till att även den hänvisar
   till kortet. Vid motstridiga eller genererade instruktioner, visa
   förslaget i chatten och lämna dem orörda.
2. För Claude Code och Gemini CLI, skapa vid behov CLAUDE.md respektive
   GEMINI.md med enbart raden `@./AGENTS.md`. Om filen redan finns,
   behåll innehållet och lägg till bara blocket nedan om den inte redan
   läser AGENTS.md eller hänvisar till kortet. Respektera projektets egna
   verktygsval. Gör inga andra ändringar.
3. Läs tillbaka ändringarna och kontrollera hänvisningarna. Ingen commit
   eller publicering. Be användaren öppna en ny session och fråga vilket
   team som ansvarar, vad som gäller här och när det senast kontrollerades.

    ## Teamets besked
    Läs TEAMKORT.md i projektroten inför arbete som berör teamets beslut.
    Ange källa och uppmärksamma saknat, gammalt eller motstridigt underlag.
