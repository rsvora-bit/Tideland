# Playtest na Windows (RTX 5060), v0.20

Playtest vývojové verze před vydáním v0.20.0. Potřebuješ Node.js 22 a Chrome se zapnutou hardwarovou akcelerací. Testuj v nové složce, vydaná v0.19 tím není dotčena.

> **Vydanou verzi** v0.20.0 spustíš pohodlněji přes [Tideland Launcher](https://github.com/rsvora-bit/Tideland-Launcher/releases): Windows `v0.5.2`, macOS `v1.0` se připravuje. Postup níže je záznam playtestu před vydáním.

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

## Co je nové od minulého hraní (20 minut)

Nejrychleji na Development Islandu, panel zón otevřeš Shift+F3.

1. **Voda, mosty a přejezdy:** ústí řek, silniční mosty, závory na přejezdech, střecha majáku. Vidíš ještě někde divný obdélník nebo díru?
2. **Metro:** světlý obdélník na zdi má být pryč, stejně tak díry u portálů.
3. **Laboratoř:** podlaha má být šedá a rezavá. V sestaveních mezi opravou metra a tímto stavem svítila zeleně.
4. **Lanovka:** obě ruce drží hrazdu, obraz se netřese, tělo se lehce houpe.
5. **Vlak:** E pustí páku a vlak jede dál. A a D volí větev na příští výhybce, k dispozici je čtvrtý stupeň výkonu. Vystup za jízdy: zhruba za 14 sekund zastaví sám. Zvuk kol posuď sluchem.
6. **Cesty Development Islandu:** projdi hlavní zóny po pěšinách. Potom ve Fly Mode přeleť celý ostrov. Trhá se obraz?
7. **Sněžení, zóna W:** v panelu postupně Mraky, slabé, silné, všechno bílé, tání. V novém světě sněží hlavně v horách a na severu, někdy jen prší. Nížina mimo chladné období zůstává zelená.
8. **Benchmark:** v menu vyber Velký benchmark (31 scén, asi 8 minut), nebo si klepáním na náhledy sestav vlastní. Výsledek exportuj a pošli.

## 1. Výkon jako první (10 minut)

1. V `chrome://gpu` ověř, že se používá RTX 5060.
2. High, VSync vypnutý: Rychlý benchmark třikrát, potom Velký. Výsledek exportuj a pošli soubor.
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
11. Starý svět z dřívějšího testu: krajina se nesmí změnit, řeky, silnice ani železnice v něm nebudou.

### Doprava, podzemí a nové činnosti

Každá nová hra má silnice, železnici s metrem a jeskyně. Na stejném ostrově budeme, když zadáš seed 731942.

1. Mapa (M): najdi trať a stanice, klávesou U přepni povrch a podzemí.
2. Dojdi po silnici na stanici a po schodech do metra. Svítilna se hodí. Jaká je tam atmosféra a jak zní?
3. Nastup do vlaku (E). W a S výkon, mezerník brzda, H houkačka, L světla. Objeď celý okruh a za jízdy přejdi na vagon.
4. Ulož hru ve vlaku a v metru, načti ji. Vlak, náklad i ty musíte být na stejném místě.
5. Jeskyně a důl: vejdi, vytěž rudu, vrať se. Vidíš někde dírou ven?
6. Prut a past na ryby u jezera, řeky a moře. Volné kameny, větve, úlomky rud a máta u vody.
7. Benzinka, rozvodna, maják a letadlo se zásobami.
8. Polož na zem malé věci (bylinky, nůž, konzerva). Tráva kolem nich má lehnout.

### Moře, lodě a laboratoře

Hluboké moře má každá nová hra. Uložené světy si nechávají svůj ostrov i moře. Nejrychlejší cesta ke všemu je Development Island, zóny T, U a V: na pláži zóny U stojí od každé lodi jedna a truhla s výbavou.

| Co | Ovládání |
| --- | --- |
| Loď a kolo | E nastoupit a vystoupit, W/S plyn nebo pádlo, A/D řídit |
| Motorové lodě a ponorka | navíc L světla |
| Ponorka | navíc mezerník nahoru, Ctrl dolů; pod bazénem laboratoře E zakotví |
| Zakotvená ponorka | E do laboratoře, Ctrl odplout |

1. Kajak, motorový člun, rychlý člun: nastup, jeď, vystup u břehu. Sedí ovládání? Drží loď na vlnách, i v bouři?
2. Zvuky: motory, náraz, voda pod hladinou, kolo a zvonek. Posuď sluchem, to za tebe nikdo neudělal.
3. Lahev, maska a ploutve: nasaď je v inventáři a potop se. Rozumíš ukazateli vzduchu a varováním? Doplnění stojí 1 palivo u pracovního stolu.
4. Laboratoř: najdi ji, vplav zespodu do bazénu, projdi místnosti, zapni proud, použij kartu, vyber truhly a vrať se ven.
5. Ponorka: sonar, hloubka, zakotvení v laboratoři a odplutí.
6. Ulož a načti: v lodi na vodě, v laboratoři a pod vodou. Musíš být na stejném místě, loď i s nákladem taky.
7. Mořská voda: vak jde naplnit, ale pít se nedá. Převař ji u ohně.
8. Bouře u pobřeží: pěna má ležet v pruzích na vlnách. Líbí se ti?
9. Výkon: Quick benchmark v novém světě a potom chvíli rychlým člunem podél pobřeží. Na RTX 5060 to ještě nikdo neměřil.

## 2b. Průzkum podzemí ve Fly Mode (5 minut)

Shift+F3 → Testing Mode → FLY MODE. V testovacím režimu se hra neukládá.

| Klávesa | Co dělá |
| --- | --- |
| K | terén: jako ve hře → průhledný → skrytý |
| N | trasa metra, vchody a názvy stanic |

Proleť pod terén, podél celé trasy a zpátky nahoru. Zmizí někde tunel, stanice nebo vlak?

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
- **T, U a V – Silnice, moře a laboratoř:** kola, všechny lodě, výbava na potápění a skutečná malá laboratoř. Při letu tě klávesa J přenese do laboratoře a zpět.
- **Lokace:** garáž, klinika, loděnice a potopená loď jsou v nabídce Lokace.

## 4. Co potřebuju rozhodnout

Vzhled předmětů, nových lokací, řek a jezer jsi schválil 25. 12. 2026 ([galerie](SCHVALENI.md)).

1. Údržba základny je v nastavení jako volba a je vypnutá. Stačí to tak?

Chybu popiš takto: co jsi dělal, co se stalo, snímek obrazovky se zapnutým F3, seed světa.
