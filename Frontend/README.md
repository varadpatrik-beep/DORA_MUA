# Dóra Makeup – Frontend (`frontend` branch)

Ez a fejlesztési ág a **Dóra Makeup** időpontfoglaló webalkalmazás teljes felhasználói felületét tartalmazza. A megvalósítás HTML5, CSS3 és JavaScript technológiák használatával történt, saját időpontfoglalási felülettel, reszponzív megjelenéssel és AI-alapú chatbottal.

---

## Implementált komponensek (2026. dec. 6. – Frontend megvalósítás kész)

| Fájl / Mappa | Állapot | Szerepkör és funkciók |
| --- | --- | --- |
| `Frontend/weboldal/index.html` | Kész | Teljes főoldal, navigáció, bemutatkozás, portfóliógaléria, szolgáltatások, árlista, vendégvélemények, kapcsolat és AI chatbot felület. |
| `Frontend/weboldal/css/style.css` | Kész | Egységes vizuális arculat, tipográfia, animációk, szolgáltatáskártyák, reszponzív elrendezés és vizuális optimalizálás. |
| `Frontend/weboldal/css/app.css` | Kész | Időpontfoglalási és lemondási felület formázása, naptár, űrlapmezők, állapotjelzések és hibaüzenetek. |
| `Frontend/weboldal/css/chatbot.css` | Kész | AI chatbot arculati megjelenése, üzenetbuborékok, lebegő indítógomb, mobil- és tabletnézet. |
| `Frontend/weboldal/js/script.js` | Implementálva | Navigáció, mobilmenü, galéria és interaktív vizuális elemek működtetése. |
| `Frontend/weboldal/js/chatbot.js` | Implementálva | Chatbot üzenetkezelés, API-kommunikáció, gyors kérdések, beszélgetési előzmények, betöltési állapotok és hibakezelés. |
| `Frontend/weboldal/js/booking-validation.js` | Kész | Kliensoldali űrlapvalidáció, kötelező mezők, e-mail-cím, telefonszám, kiszállási cím és hozzájárulások ellenőrzése. |
| `Frontend/weboldal/foglalas.html` | Kész | Négylépéses időpontfoglalási felület: szolgáltatás, helyszín, időpont, ügyféladatok és összesítő. |
| `Frontend/weboldal/lemondas.html` | Kész | Tokenalapú foglalásmegtekintő és lemondási felület, állapotjelzések és naptárexport lehetősége. |
| `Frontend/weboldal/aszf.html` | Kész | Általános szerződési feltételek aloldala, egységes arculati megjelenéssel. |
| `Frontend/weboldal/adatkezeles.html` | Kész | Adatkezelési tájékoztató az időpontfoglalási rendszerre és az AI chatbotra vonatkozó információkkal. |
| `Frontend/weboldal/img/` | Kész | Logók, portfólióképek, szolgáltatásokhoz tartozó képek és vizuális elemek. |
| `Dora_Makeup_Frontend_Megvalositas_v2.1.docx` | Kész | Aktualizált frontend megvalósítási dokumentáció, technológiai leírással és integrációs információkkal. |

---

## AI chatbot

A projekt kiegészült egy AI-alapú virtuális asszisztenssel, amelynek célja a látogatók tájékoztatása a szolgáltatásokról, árakról és időpontfoglalási lehetőségekről.

A frontend oldalon megvalósított funkciók:

- Lebegő chatbot indítógomb.
- Arculathoz illeszkedő beszélgetési felület.
- Gyors kérdésválasztó gombok.
- Üzenetküldés és válaszok megjelenítése.
- Backend API-integráció az `/api/chatbot` végponton keresztül.
- Beszélgetési előzmények kezelése.
- API-kérések méretének korlátozása.
- Betöltési állapotok és hibaüzenetek.
- Új beszélgetés indítása.
- Reszponzív megjelenés.

Az OpenAI API-kulcs kezelése kizárólag a szerveroldalon történik. A valódi AI-válaszadáshoz működő backend és megfelelő API-konfiguráció szükséges.

---

## Felhasznált technológiák

| Technológia | Felhasználás |
| --- | --- |
| HTML5 | Weboldal és aloldalak szerkezete |
| CSS3 | Arculat, animációk és reszponzív megjelenés |
| JavaScript | Interaktív funkciók, validáció és API-kommunikáció |
| Fetch API | Frontend és Flask backend közötti kommunikáció |
| JSON | Kliens- és szerveroldali adatcsere |
| Python / Flask | Backend rendszerhez történő csatlakozás |
| OpenAI Responses API | Szerveroldali AI chatbot integráció |
| Git / GitHub | Verziókezelés és csapatmunka |
| GitHub Projects | Kanban-alapú feladatkezelés |

---

## Fejlesztési ütemterv

| Időszak | Megvalósított fejlesztések |
| --- | --- |
| 2026. november 29. | Mappaszerkezet, képek, alap CSS és HTML-struktúra. |
| 2026. november 30. | Szolgáltatások, árlista, galéria, kapcsolat és időpontfoglalási felület alapjai. |
| 2026. december 1. | AI chatbot felhasználói felülete és API-integrációs kódja. |
| 2026. december 2. | Foglalási felület befejezése, lemondási oldal és CSS-formázás. |
| 2026. december 3. | ÁSZF, adatkezelési tájékoztató és navigációs hivatkozások. |
| 2026. december 4. | Kliensoldali validáció, akadálymentesítés és CSS-optimalizálás. |
| 2026. december 5–6. | Projektzáró integrációs javítások, chatbot finomhangolása, képek betöltésének optimalizálása és frontend dokumentáció aktualizálása. |

---

## Tesztelés és projektzárás

- JavaScript és CSS szintaktikai ellenőrzése.
- Kliensoldali űrlapvalidáció ellenőrzése.
- Chatbot tesztelése szimulált API-válaszokkal.
- Mobil- és tabletnézet ellenőrzése.
- Képek betöltésének optimalizálása.
- Navigációs és jogi hivatkozások egységesítése.
- Billentyűzetes navigáció és akadálymentesítési fejlesztések.
- Frontend dokumentáció aktualizálása.

A teljes rendszer éles integrációs tesztelése a backend és a tesztelői fejlesztési ág összehangolásával történik. A valódi AI-válaszadás és a teljes foglalási folyamat végleges ellenőrzése az integrált rendszerben szükséges.

---

## Projektállapot

A frontend tervezett fejlesztési feladatai és a kiegészítő AI chatbot funkciók implementálása elkészült. A felület a saját időpontfoglalási rendszerhez és a Flask backendhez kapcsolódik, megjelenése asztali számítógépre, tabletre és mobiltelefonra optimalizált.

**Frontend fejlesztő:** Janka  
**Fejlesztési ág:** `frontend`  
**Projektzárás:** 2026. december 6.  
**Dokumentáció verziója:** 2.1
