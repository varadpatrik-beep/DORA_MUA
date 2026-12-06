# Dóra Makeup – Tesztelés és dokumentáció (`qa-docs` branch)

Ez a fejlesztési ág a **Dóra Makeup** időpontfoglaló és adminisztrációs webalkalmazás funkcionális, vizuális, kompatibilitási és biztonsági teszteléséhez kapcsolódó fájlokat, automatizált tesztprogramokat, valamint a projekt műszaki dokumentációját tartalmazza.

---

## Implementált komponensek (2026. dec. 6.)

| Fájl / Mappa | Állapot | Szerepkör és funkciók |
| --- | --- | --- |
| `Tesztelő/teszt.py` | Implementálva | Az időpontfoglalási rendszer, szabad időpontok, foglalások, lemondások és adminisztrációs funkciók ellenőrzése. |
| `Tesztelő/teszt_chatbot.py` | Implementálva | AI chatbot automatizált funkcionális, API-integrációs és biztonsági tesztjei, szimulált AI-válaszokkal. |
| `Tesztelő/chatbot_tesztterv.md` | Elkészült | Az AI chatbot 18 manuális elfogadási tesztesete, elvárt eredményekkel és ellenőrzési feltételekkel. |
| `Tesztelő/Dokumentacio/Dora_Makeup_Funkcionalis_Specifikacio.docx` | Aktualizálandó | A rendszer funkcióinak, felhasználói folyamatainak és használati eseteinek dokumentációja. |
| `Tesztelő/Dokumentacio/Dóra_Makeup_Tesztelési_Jegyzőkönyv.docx` | Korábbi verzió elkészült | Funkcionális, navigációs, kompatibilitási, reszponzív és UI/UX tesztek dokumentálása. |

---

## Funkcionális tesztelés

A webalkalmazás fő funkcióinak és felhasználói folyamatainak ellenőrzése az alábbi területekre terjed ki:

- Főoldal és aloldalak megfelelő betöltése.
- Navigációs menüpontok és hivatkozások működése.
- Portfóliógaléria és képek megjelenése.
- Szolgáltatások és árak ellenőrzése.
- Négylépéses időpontfoglalási folyamat.
- Szabad időpontok lekérdezése.
- Kötelező űrlapmezők és hibás adatok kezelése.
- Dupla foglalások megakadályozása.
- Foglalások megtekintése és lemondása.
- Naptárexport (`.ics`) működése.
- Adminisztrációs felület és bejelentkezés.
- Foglalások kezelése és visszaigazolása.
- GDPR-adatexport és adattörlés.

---

## AI chatbot tesztelése

A projekt AI-alapú virtuális asszisztenséhez külön automatizált tesztprogram és manuális tesztterv készült.

| Tesztelési terület | Ellenőrzött funkció |
| --- | --- |
| Felhasználói felület | Chatbot megnyitása, bezárása és navigáció. |
| Üzenetkezelés | Kérdések küldése és válaszok megjelenítése. |
| Gyors kérdések | Előre meghatározott kérdésgombok működése. |
| AI-válaszok | Szolgáltatásokkal, árakkal és foglalással kapcsolatos válaszok pontossága. |
| Kontextuskezelés | Korábbi üzenetek figyelembevétele és folytatólagos kérdések. |
| API-integráció | A frontend és a Flask backend közötti kommunikáció. |
| Hibakezelés | Hiányzó API-kulcs, hálózati hibák és szerveroldali hibák kezelése. |
| Adatvédelem | Személyes adatok és bizalmas rendszerinformációk védelmének ellenőrzése. |
| Biztonság | Érvénytelen kérések, HTML-injekció és prompt injection próbálkozások kezelése. |
| Rate limiting | Túlzott mennyiségű API-kérés korlátozása. |
| Reszponzivitás | Mobil-, tablet- és asztali megjelenés. |
| Beszélgetés visszaállítása | Új beszélgetés indítása és előzmények törlése. |

Az automatizált chatbot tesztek helyettesített AI-válaszokat használnak, így valódi OpenAI API-hívás és kapcsolódó költség nélkül futtathatók.

---

## Kompatibilitási és vizuális tesztelés

A tesztelési stratégia az alábbi böngészőkre és eszközökre terjed ki:

| Környezet | Tesztelési terület |
| --- | --- |
| Google Chrome | Funkcionális és vizuális működés. |
| Mozilla Firefox | Böngészőkompatibilitás. |
| Microsoft Edge | Funkcionális és vizuális kompatibilitás. |
| Safari | Apple-eszközökön történő megjelenés. |
| Asztali számítógép | Teljes weboldal és adminisztrációs felület. |
| Tablet | Reszponzív elrendezés és navigáció. |
| Mobiltelefon | Mobilmenü, foglalási űrlap és AI chatbot. |

További ellenőrzési szempontok:

- Képek betöltése és teljesítmény-optimalizálása.
- CSS-animációk és vizuális átmenetek.
- Billentyűzetes navigáció.
- Akadálymentességi beállítások.
- Űrlapok és hibaüzenetek megjelenése.
- Álló és fekvő mobilnézet.
- Jogi és kapcsolati hivatkozások működése.

---

## Biztonsági és adatvédelmi tesztelés

- Adminisztrációs hozzáférés ellenőrzése.
- Hibás bejelentkezési adatok kezelése.
- Jogosulatlan API-hozzáférések blokkolása.
- CSRF-védelem ellenőrzése.
- Foglalási tokenek kezelése.
- Személyes adatok védelme.
- GDPR-adatexport és adattörlés.
- API-kulcsok szerveroldali kezelésének ellenőrzése.
- Chatbot bemeneti validáció és kéréskorlátozás.

Az automatizált tesztprogramok ideiglenes SQLite adatbázist használnak, így nem módosítják a valódi vendégadatokat, és nem küldenek valódi SMTP-leveleket.

---

## Felhasznált technológiák

| Technológia | Felhasználás |
| --- | --- |
| Python | Automatizált tesztprogramok. |
| unittest | Automatizált tesztesetek és eredmények ellenőrzése. |
| unittest.mock | Külső AI-szolgáltatás szimulálása. |
| Flask Test Client | Backend API-végpontok tesztelése. |
| SQLite | Izolált tesztadatbázis. |
| Browser Developer Tools | Vizuális és reszponzív ellenőrzések. |
| Markdown | Teszttervek és GitHub-dokumentáció. |
| Microsoft Word | Funkcionális specifikáció és tesztjegyzőkönyv. |
| Git / GitHub | Verziókezelés és csapatmunka. |
| GitHub Projects | Kanban-alapú feladatkezelés és hibakövetés. |

---

## Automatizált tesztek futtatása

A projekt főmappájából a szükséges Python-függőségek telepítése:

`python -m pip install -r Backend/requirements.txt`

Foglalási rendszer tesztelése:

`python "Tesztelő/teszt.py"`

AI chatbot tesztelése:

`python "Tesztelő/teszt_chatbot.py"`

---

## Tesztelési eredmények és projektállapot

A 2026. november 15-i eredeti tesztelési jegyzőkönyv eredményei:

| Tesztcsoport | Tesztesetek | Sikeres | Optimalizálandó |
| --- | --- | --- | --- |
| Funkcionális és navigációs tesztek | 7 | 7 | 0 |
| Kompatibilitási és mobiltesztek | 4 | 4 | 0 |
| UI/UX és teljesítménytesztek | 4 | 3 | 1 |
| **Összesen** | **15** | **14** | **1** |

A korábbi teljesítmény-optimalizálási észrevétel a képek késleltetett betöltésére vonatkozott, amelyet a projektzáró frontend fejlesztések során kezeltek.

A kibővített rendszer tesztelési állapota:

| Tesztelési terület | Állapot |
| --- | --- |
| Python és JavaScript szintaktikai ellenőrzés | Sikeres |
| Chatbot szimulált API-válaszokkal | Sikeres |
| Frontend űrlapvalidáció előzetes ellenőrzése | Sikeres |
| Automatizált chatbot tesztprogram | Elkészült |
| 18 manuális chatbot teszteset | Elkészült tesztterv |
| Teljes Flask-integráció | Végleges ellenőrzés szükséges |
| Valódi OpenAI API-integráció | Végleges ellenőrzés szükséges |
| Teljes rendszer elfogadási tesztje | Véglegesítés szükséges |

A novemberi eredmények az eredeti portfólióoldalra vonatkoznak. A saját időpontfoglalási rendszer és az AI chatbot bevezetése miatt az integrált alkalmazás ismételt ellenőrzése szükséges.

---

## Projektzárás

A tesztelői fejlesztési ág tartalmazza az automatizált tesztprogramokat, a funkcionális specifikációt, a tesztelési jegyzőkönyvet és az AI chatbot külön teszttervét.

A tesztelés célja a frontend és backend összehangolt működésének, a felhasználói élménynek, az adatbiztonságnak és a rendszer megbízhatóságának ellenőrzése a végleges projektleadás előtt.

**Szerepkör:** Tesztelés és dokumentáció  
**Fejlesztési ág:** `qa-docs`  
**Projektzárási állapot:** 2026. december 6.  
**Tervezett projektleadás:** 2026. december 7.
