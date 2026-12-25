# Playtest na Windows (RTX 5060), v0.20

Vývojová verze, není vydaná. Potřebuješ Node.js 22 a Chrome se zapnutou hardwarovou akcelerací. Testuj v nové složce, vydaná v0.19 tím není dotčena.

## Spuštění

```
git clone --single-branch --branch dev/v0.20.0-world-survival-overhaul https://github.com/rsvora-bit/Tideland.git tideland-v020-test
cd tideland-v020-test
npm ci
npm run build
npm run preview
```

Otevři `http://localhost:4173`. Commit ověříš přes `git rev-parse HEAD`. Hra i package.json stále píší verzi 0.19.0, protože v0.20 není vydaná. Uložené hry patří k adrese, svoje světy z veřejné hry tu neuvidíš.

### Který režim spustit

| Příkaz | Adresa | Co dostaneš | K čemu je |
| --- | --- | --- | --- |
| `npm run build` a `npm run preview` | `http://localhost:4173` | hru přesně tak, jak vyjde: probuzení na pláži, vstávání s rukama na zemi, nové ruce | **playtest a měření výkonu** |
| `npm run dev` | `http://localhost:5173` | stejný začátek i ruce, ale nezabalený kód: pomalejší start, čísla výkonu neplatí | práce na hře |
| sestavení s `VITE_TIDELAND_QA=1` | podle testu | bez probuzení a s prvními rukama, dokud si je test nevyžádá (`?wake=1`, `?viewmodel=production`) | jen automatické testy, **ne hraní** |

Dříve `npm run dev` probuzení přeskočil a ukázal staré ruce. To je opravené, žádný parametr v adrese není potřeba. Pro práci na hře jde obojí vypnout přes `?wake=0` a `?viewmodel=legacy`.

**Kontrola na začátku:** v novém světě ležíš a vidíš nebe, stiskneš klávesu a při vstávání se opřeš rukama v zelených rukávech o písek. Načtená hra začíná rovnou na nohou. Pokud to vypadá jinak, napiš to jako první věc.

## 1. Výkon jako první (10 minut)

1. V `chrome://gpu` ověř, že se používá RTX 5060.
2. High, VSync vypnutý: Quick benchmark třikrát, potom Cinematic. Výsledek exportuj a pošli soubor.
3. Totéž udělej na veřejné hře v0.19.0. Tahle čísla nám chybí a bez nich nejde v0.20 porovnat.
4. Nový styl: Nastavení → Grafika → Shaderové styly → Ultra atmosféra. Quick benchmark třikrát na profilu High a třikrát na Ultra, stejně tak s Původním stylem. Střídej je, zajímá nás hlavně 1% low.
5. Zapiš rozlišení, obnovovací frekvenci a případné trhání při prvním sprintu.

## 2. Nový svět bez testovacího režimu (30 minut)

1. Sekera, krumpáč, pec, stůl I, vak na vodu, postel. Kde jsi nevěděl, co dál?
2. Byliny na loukách, houby pod stromy. Poznáš je od trávy?
3. Sudy, bedny, kufr s nářadím, lékárnička. Rozbij, vyber, ulož hru, načti.
4. Domek: trojúhelník, schody, okno, polostěna. Zbourej základ a sleduj varování a pád.
5. Déšť: přístřešek, sběrač vody. Kov, kámen a dřevo mají být viditelně mokré.
6. Kompas, mapa, řazení inventáře, připnutý cíl.
7. Jezero a řeka: najdi je na mapě, dojdi tam, napij se klávesou E a naplň vak. Teče voda přirozeně, sedí břehy?
8. Garáž, loděnice a polní klinika jsou na mapě. Projdi dveřmi, přečti vzkaz, vyber bednu.
9. Potopená loď: leží 4 až 6 metrů hluboko u pobřeží. Stihneš bednu na jeden nádech?
10. Vezmi do ruky materiály a stavební sady, žádná ruka nemá být prázdná.
11. Starý svět z dřívějšího testu: krajina se nesmí změnit a řeky v něm nebudou.

## 3. Development Island (20 minut)

Hlavní menu → Development Island. Panel zón otevřeš Shift+F3.

- **M – Novinky v0.20:** předměty na stolech, stanice, stavební díly. Vezmi je do ruky a polož.
- **N – Jezero a potok:** napij se klávesou E, naplň vak, zaplav si, poslouchej potok, podívej se na mapu.
- **O – Terminál a vlaky:** všechny čtyři lokomotivy a sedm vozů. Nastup, E = řídit, W/S = výkon, mezerník = brzda, H = houkačka, L = světla. Objeď okruh přes most a tunel, zkus spojit vagony a naložit je.
- **P – Řeka a mosty:** ústí do moře, silniční, železniční a dřevěný most, jezero, vodní kolo. Prut dostaneš v panelu (Zásoby).
- **Q a R – Metro:** po schodech na nástupiště a zpět, na mapě (M) přepni podzemí klávesou U. Tlačítko R tě přenese rovnou dolů, O zpět nahoru.
- **S – Proud a zásilka:** v panelu vezmi díly rozvodny, oprav ji klávesou E, pak zkus benzinku a maják. Letadlo se zásobami přivoláš v panelu.
- **B – Těžba:** rudy, stromy, byliny a houby.
- **C – Voda:** ryby pod hladinou.
- **Lokace:** garáž, klinika, loděnice a potopená loď jsou v nabídce Lokace.

## 4. Co potřebuju rozhodnout

Vzhled předmětů, nových lokací, řek a jezer jsi schválil 25. 12. 2026 ([galerie](SCHVALENI.md)).

1. Údržba základny je v nastavení jako volba a je vypnutá. Stačí to tak?

Chybu popiš takto: co jsi dělal, co se stalo, snímek obrazovky se zapnutým F3, seed světa.
