# Playtest a benchmark v0.21 na Windows (RTX 5060)

Historický návod pro kandidáta. v0.21.0 je vydaná, viz [release záznam](RELEASE-CHECKLIST.md). Pro opakování původního testu potřebuješ Node.js 22 a Chrome se zapnutou hardwarovou akcelerací. Testuj v nové složce.

## Spuštění

```
git clone --single-branch --branch dev/v0.21.0-survival-2 https://github.com/rsvora-bit/Tideland.git tideland-v021-test
cd tideland-v021-test
npm ci
npm run build
npm run preview
```

Otevři `http://localhost:4173`. V menu dole má být **v0.21.0** a slovo candidate s prvními osmi znaky commitu; porovnej ho s `git rev-parse HEAD`. Uložené hry patří k adrese, světy z veřejné hry tu neuvidíš.

## 1. Benchmark (15 minut, jako první)

Původní plán měření na RTX 5060. Výsledek Quick byl animation-frame benchmark s neověřenou hardwarovou klasifikací; nejde o GPU čas.

1. V `chrome://gpu` ověř, že se používá RTX 5060. Zavři ostatní náročné programy.
2. Profil High, VSync vypnutý, běžné rozlišení monitoru. Zapiš rozlišení a obnovovací frekvenci.
3. Rychlý benchmark třikrát, potom Velký jednou. Každý výsledek exportuj.
4. Totéž na veřejné hře v0.20.0, ve stejném okně a rozlišení. Verze střídej (0.21, 0.20, 0.21, 0.20), ať výsledek neurčí zahřátí karty.
5. Stopky: jak dlouho trvá od otevření stránky do menu a do chvíle, kdy zmizí ukazatel přípravy.

Zajímá nás průměr FPS, 1% low, p95, p99 a každé viditelné trhnutí. Pošli exportované soubory.

## 2. Menu a start (5 minut)

1. Otevři stránku. Menu s pobřežím má být hned, vpravo dole běží příprava ostrova.
2. Než doběhne: otevři nastavení, změň jazyk, podívej se na novou hru. Svět otevřít nejde a hra řekne proč.
3. Až ukazatel zmizí, založ hru. Má se otevřít bez další načítací obrazovky.

## 3. Hraní (45 minut)

Rychlá cesta k místům: Shift+F3 a Testing Mode. V něm se neukládá.

1. **Začátek:** inventář, výroba, výzkum. Víš vždy, co ti chybí?
2. **Mapa:** denní doba, mraky, sníh, karta stanice, laboratoře a plošiny.
3. **Zbraně a brnění:** míření pravým tlačítkem, doplňky, zvuky, síla protivníků.
4. **Základna:** pancéřová stěna, barikáda, past, věž. Nájezd přijde nejdřív pátý den večer, když jsi doma.
5. **Malá plošina:** pojistka a modrá karta.
6. **Velká plošina:** přijeď lodí nebo ponorkou, vezmi pojistku a červenou kartu. Po spuštění bedny vydrž 3 minuty. Jsou strážci moc silní, nebo slabí? Je alarm příjemně hlasitý?
   Vyzkoušej i ventilační šachty na palubách L2 a L4: mřížku otevřeš `E`, dovnitř se dostaneš v dřepu (`C`). Zkontroluj, jestli rošty v dálce neblikají a jestli FPS na palubě neklesá.
7. **Smrt na plošině:** batoh má zůstat na palubě, kde jsi zemřel.
8. **Metro a vlak:** otevři dveře na nástupišti a pod schody, zhasni stanici vypínačem, projeď portály a oblouky. U moře zkontroluj, že na schodech není podvodní mlha.
9. **Let pod mapou:** Fly Mode, proleť zemí a zkus `K` a `N`. Neseká se první přepnutí? Pod hladinou hledej světla laboratoří.
10. **Postava a stín:** otevři inventář, otoč postavu myší a obleč se. V noci se postav k ohni nebo pod lampu, ve dne na slunce, a zkontroluj stín.
11. **Ropné plošiny:** v novém světě mají být na opačných stranách ostrova. Zhasni a rozsviť světla vypínačem v místnosti i na palubě.
12. **Starý svět z dřívějšího testu:** krajina, stavby a věci se nesmí změnit.

Chybu popiš takto: co jsi dělal, co se stalo, snímek obrazovky se zapnutým F3, seed světa.

## 4. Co čeká na tvoje rozhodnutí

- vzhled: předměty, plošiny, kabiny, zbraně, brnění, obrana základny, mapa
- zvuky a hudba
- síla strážců a nájezdů
- Full Release QA spouštíš ty, až budou opravy z playtestu hotové

## Vlastní uložená hra a novinky závěrečné dávky

1. Veřejná v0.20 ještě nemá tlačítko pro export. Ve hře v0.20 otevřete konzoli prohlížeče (F12) a zadejte `copy(localStorage.getItem('tideland:save:v1:slot:1'))`. Obsah schránky uložte jako soubor `.json`. U jiné pozice změňte číslo na konci.
2. Ve v0.21 otevřete seznam uložených her a zvolte import ze souboru. Hra se uloží do první prázdné pozice, ostatní zůstanou beze změny.
3. Po prvním uložení starší hry se u ní objeví tlačítko pro stažení původní kopie.
4. Podívejte se na stopy ve sněhu a v blátě, vlnky v kalužích, páru od dechu v mrazu a námrazu na oknech vlaku při sněžení.

## Boj (etapa T)

1. Vystřelte do betonu, oceli, dřeva a kamene. Má být vidět stopa střely, průstřel a prach, jiskry nebo třísky.
2. Nechte na sebe střílet strážce na plošině. Před výstřelem krátce míří a ozve se zvuk; oblouk na obrazovce ukazuje, odkud rána přišla.
3. Schovejte se za zeď. Strážci nesmí vidět ani střílet skrz ni a mají vás zkusit obejít.
4. Zraňte strážce pod polovinu zdraví. Má se schovat a jednou se ošetřit; zásah ošetření přeruší.
5. Napište, jestli je boj příliš těžký, nebo příliš lehký, a jestli se někdo zasekl. Přiložte číslo ostrova.

## Release gate

Record the actual RTX 5060 results and check grates on D3D11, a train outside the metro and your own old save. Full Release QA neprošlo. Roman schválil zkrácený postup pro v0.21.0. Viz [release záznam](RELEASE-CHECKLIST.md).
