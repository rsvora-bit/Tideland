# Tideland v0.22 – zadání oprav a podzemního metra pro Claude Code

Pracuj na `dev/v0.22.0-outpost-fauna-2` po kontrole aktuálního HEAD a stavu pracovního stromu. Zachovej práci ostatních. Nemerguj do main, netaguj a nepublikuj release. Ověř skutečné cesty a existující systémy před úpravami. Tato specifikace popisuje požadovanou práci, ne hotové funkce.

## 1. Hotfix vizuálu a interakcí
- Stromy: podle přiložených screenshotů reprodukuj černé dlouhé trojúhelníky při pohledu zblízka. Prověř geometrii, indexy, transformace instancí, bounds, LOD a deformaci větrem. Oprav příčinu, ověř pohled z více úhlů a těžbu.
- Bouřky: nástup a ústup plynule interpoluj, zabraň skokům a průniku efektů do stromů a kamery. Ověř déšť, blesky a zhasínání požáru.
- Toolbox: změř první i opakované otevření, dlouhé úlohy, DOM a přípravu ikon. Omez zbytečné přepočty a alokace, zachovej aktuální obsah a ovládání.
- Harbor a Outpost: oprav nevhodné opakující se materiály, UV, proporce a osvětlení interiérů. Dveře a kontejnery musí mít skutečné otvírání, odpovídající kolize v obou stavech a průchozí vstup. Sklo musí mít odpovídající zásah, kolizi a rozbití podle pravidel hry. Ověř i střelbu a interakci.
- Vstup do existujícího metra je z dálky bílý a materiály se objeví až blízko. Prověř načítání materiálů, LOD a vzdálenost vykreslení. Zajisti konzistentní siluetu a materiál už z dálky bez vykreslování detailních interiérů na velkou vzdálenost.

## 2. Nová podzemní železnice
- Síť pokryje celou mapu včetně okolních ostrovů. Vede po celé délce pod zemí, i pod mořským dnem. Vyhodnoť skutečnou výšku terénu a dna a potřebnou rezervu nad tunelem. Žádné otevřené úseky na povrchu.
- Připoj existující podzemní nástupiště. Přidej vstup z Harboru a na každém okolním ostrově rozpoznatelný opuštěný vstup se schodištěm nebo rampou k hlubšímu nádraží. Vytvoř skutečně průchozí přístupy, dveře, osvětlení a orientační značení.
- Stanice navrhni jako plnohodnotné prostory v různých hloubkách podle terénu. Přístup v Harboru má mít čitelný vstup, schody či rampu, mezipodlaží a navazující nástupiště. Doplň kabelové trasy, značení, servisní místnosti a odlišnou podobu ostrovních vstupů. Kolize a interakce musí odpovídat geometrii.
- Dvě koleje. Místy vedou vedle sebe, jinde se rozdělují do samostatných tunelů oddělených betonovou stěnou. Navrhni výhybky, návaznost tras, nástupiště, servisní chodby a bezpečné průjezdné profily. Nevytvářej slepé nebo nedosažitelné úseky.
- Použij deterministický seed a existující vlakové systémy. Ověř cestu mezi hlavním ostrovem, Harbor a každým vnějším ostrovem, pohyb vlaku a hráče, přechody mezi úseky a ukládání. Při načtení starého světa nepřekrývej hráčské stavby. Pokud bezpečná migrace není možná, zdokumentuj omezení a zvol bezpečný postup.
- Geometrii, kolize, světla a obsah načítej po úsecích podle blízkosti. Celá síť nesmí být aktivně vykreslována ani simulována najednou.

## 3. Výkon a benchmarky
Profiluj CPU/GPU, animace, raycasty, fyziku, stíny a načítání chunků. Zachovej vizuální kvalitu a herní funkce. Objekt za kamerou může být vyřazen z kreslení, pokud neovlivní stíny, odrazy, fyziku ani AI. Nepoužívej prosté vypnutí všeho za hráčem.

Rozšiř existující benchmark o blízké stromy a animace, toolbox cold/warm, bouři s požárem, Harbor a Outpost včetně interiérů, vstup do metra z dálky a nové stanice/tunely. Fixní seed 731942, High, 1280×720 pro srovnání. Na Windows RTX 5060 porovnej před a po, zaznamenej FPS, 1% low, p95/p99 a nejhorší snímky. Pokud GPU čas není dostupný, označ jej jako nedostupný. Nevymýšlej výsledky. Porovnej obraz i průchodnost.

## 4. Dokumentace a launcher
Aktualizuj README, CHANGELOG a relevantní docs včetně PLAYTEST a PERFORMANCE podle skutečně provedených změn. Rozliš hotové, plánované a ručně neověřené. Zkontroluj odkazy a verze. Changelog člen na Features, Improvements, Fixed.

Launcher je samostatný repozitář `rsvora-bit/Tideland-Launcher`. Zkontroluj existující PR #3 a jeho větev `dev/launcher-install-and-play`. Nepřepisuj souběžnou práci. Ověř, že Hrát vyžaduje skutečně nainstalovanou verzi, rychlost stahování ukazuje měřené bajty/s a instalátor Windows má vlastní grafiku a zachovává uživatelská data při aktualizaci. Ověř také macOS build. Oprav případné zbývající chyby a dokumentaci ve větvi launcheru.

## 5. Dokončení
Začni reprodukcí chyb a krátkým profilem. Implementuj hotfixy, potom síť po ověřitelných úsecích. Spouštěj cílené kontroly změněných částí a produkční build. Při pádu oprav příčinu a opakuj dotčenou kontrolu. Zaznamenej skutečný stav CI a neověřené ruční kontroly. Commit a push pouze na uvedené vývojové větve. Na konci vypiš SHA, změny, výsledky a zbývající práci. Nevydávej neověřené funkce za hotové.

## 6. Kolejový štěrk a živé ostrovy
- Vylepši kolejové lože z kameniva pod kolejemi, po stranách i mezi dvěma kolejemi. Přidej přirozeně nepravidelné velikosti, barvy a rozmístění kamenů, mírné nerovnosti a místy rozptýlený štěrk. Vyhni se pravidelnému opakování textury a dokonale rovným okrajům. Zachovej průjezdný profil, kolize a výkon pomocí instancí a LOD.
- Každý okolní ostrov se zastávkou metra oživ podle jeho prostředí. Přidej vhodné stromy a vegetaci, místní zvířata a menší průchozí lokaci, například opuštěnou servisní boudu, přístřešek nebo pozůstatky zásobovacího místa. Neumisťuj je přímo do vstupu nebo přes hráčské stavby.
- Vstupy i okolí odlišuj tvarem, materiály a značením. Zachovej deterministické rozmístění podle seedu a limity aktivní fauny. Ověř průchod ze vstupu na nástupiště a výkon při příchodu na ostrov.
