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

## 1. Výkon jako první (10 minut)

1. V `chrome://gpu` ověř, že se používá RTX 5060.
2. High, VSync vypnutý: Quick benchmark třikrát, potom Cinematic. Výsledek exportuj a pošli soubor.
3. Totéž udělej na veřejné hře v0.19.0. Tahle čísla nám chybí a bez nich nejde v0.20 porovnat.
4. Zapiš rozlišení, obnovovací frekvenci a případné trhání při prvním sprintu.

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
- **B – Těžba:** rudy, stromy, byliny a houby.
- **C – Voda:** ryby pod hladinou.
- **Lokace:** garáž, klinika, loděnice a potopená loď jsou v nabídce Lokace.

## 4. Co potřebuju rozhodnout

1. Vzhled nových modelů a ikon ([galerie](GALLERY.md)): schváleno, nebo seznam předmětů k předělání.
2. Vzhled řek, jezer a čtyř nových lokací v novém světě ([galerie](SCHVALENI.md)).
3. Údržba základny je v nastavení jako volba a je vypnutá. Stačí to tak?

Chybu popiš takto: co jsi dělal, co se stalo, snímek obrazovky se zapnutým F3, seed světa.
