# DÓRA MAKEUP – Online időpontfoglaló webalkalmazás

## A projekt bemutatása

A **Dóra Makeup** egy modern, reszponzív webalkalmazás, amely egy sminkes vállalkozás szolgáltatásainak bemutatását, online időpontfoglalását és adminisztrációját támogatja.

A projekt célja egy olyan teljes körű digitális rendszer megvalósítása, amely lehetővé teszi a látogatók számára a szolgáltatások és árak megismerését, az online időpontfoglalást, valamint az AI-alapú virtuális asszisztenssel történő kommunikációt.

Az alkalmazás saját frontend és backend rendszerrel, SQLite adatbázissal, adminisztrációs felülettel és automatizált tesztprogramokkal rendelkezik.

---

## 1. Projektadatok

| Megnevezés | Információ |
| --- | --- |
| Projekt neve | Dóra Makeup |
| Repository | DORA_MUA |
| Projekt típusa | Full-stack webalkalmazás |
| Fejlesztési módszertan | Agilis, Kanban-alapú csapatmunka |
| Verziókezelés | Git / GitHub |
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Python / Flask |
| Adatbázis | SQLite |
| Mesterséges intelligencia | OpenAI Responses API |
| Projektzárás | 2026. december 6. |
| Tervezett leadás | 2026. december 7. |

---

## 2. A projekt célkitűzései

- Modern és egységes vizuális arculat kialakítása.
- A sminkszolgáltatások és árak áttekinthető bemutatása.
- Portfólió és szakmai tapasztalatok megjelenítése.
- Saját online időpontfoglalási rendszer létrehozása.
- Foglalások és lemondások digitális kezelése.
- Automatikus e-mailes visszaigazolások támogatása.
- Adminisztrációs felület kialakítása.
- AI-alapú ügyféltájékoztató chatbot integrálása.
- Mobilbarát és reszponzív felhasználói felület.
- Adatvédelmi és biztonsági megoldások alkalmazása.
- Dokumentált és tesztelhető szoftverrendszer létrehozása.

---

## 3. Megvalósított funkciók

| Funkció | Leírás |
| --- | --- |
| Bemutatkozó főoldal | A vállalkozás, szakmai tapasztalatok és szolgáltatások bemutatása. |
| Portfóliógaléria | Sminkek, referenciafotók és előtte-utána képek megjelenítése. |
| Szolgáltatások és árlista | Sminkszolgáltatatások és sminktanácsadási csomagok bemutatása. |
| Online időpontfoglalás | Saját, négylépéses foglalási rendszer. |
| Időpontkezelés | Elérhető időpontok lekérdezése és foglalások rögzítése. |
| Kiszállási lehetőség | Helyszínválasztás és kiszállási cím megadása. |
| E-mailes visszaigazolás | Foglalási és lemondási értesítések küldésének támogatása. |
| Foglalás lemondása | Egyedi tokenalapú foglalásmegtekintés és lemondás. |
| Naptárexport | Foglalások mentése `.ics` formátumban. |
| Adminisztráció | Foglalások és a rendszerhez tartozó adatok kezelése. |
| AI chatbot | Automatikus ügyféltájékoztatás mesterséges intelligenciával. |
| Űrlapvalidáció | Kliens- és szerveroldali adatellenőrzés. |
| Adatvédelem | Adatkezelési tájékoztató és GDPR-funkciók. |
| ÁSZF | Általános szerződési feltételeket bemutató aloldal. |
| Reszponzív megjelenés | Asztali, tablet- és mobilnézet támogatása. |
| Automatizált tesztelés | Backend és chatbot funkciók ellenőrzésére szolgáló tesztprogramok. |

---

## 4. A rendszer felépítése

Az alkalmazás kliens-szerver architektúrát alkalmaz.

### Frontend

A frontend felel a weboldal vizuális megjelenéséért, a felhasználói interakciókért, az időpontfoglalási felületért és az AI chatbot megjelenítéséért.

A frontend HTML5, CSS3 és JavaScript technológiákkal készült.

### Backend

A backend Python és Flask használatával valósítja meg az üzleti logikát, az API-végpontokat, az időpontkezelést, az adatbázis-műveleteket, az adminisztrációt és az AI chatbot szerveroldali integrációját.

### Adatbázis

Az SQLite adatbázis biztosítja a foglalások és az alkalmazás működéséhez szükséges adatok tárolását.

### AI-integráció

A chatbot a Flask backend közvetítésével kapcsolódik az OpenAI Responses API-hoz. Az AI működését nyilvános üzleti információkat tartalmazó tudásbázis és rendszerprompt támogatja.

### Tesztelés

A rendszerhez automatizált Python-tesztprogramok, manuális teszttervek, funkcionális specifikáció és tesztelési dokumentáció tartozik.

---

## 5. Projektstruktúra

```text
DORA_MUA/
├── Backend/
│   ├── app.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── chatbot_ai.py
│   ├── chatbot_knowledge.py
│   ├── chatbot_routes.py
│   └── Dokumentacio/
│
├── Frontend/
│   ├── weboldal/
│   │   ├── index.html
│   │   ├── foglalas.html
│   │   ├── lemondas.html
│   │   ├── aszf.html
│   │   ├── adatkezeles.html
│   │   ├── css/
│   │   │   ├── style.css
│   │   │   ├── app.css
│   │   │   └── chatbot.css
│   │   ├── js/
│   │   │   ├── script.js
│   │   │   ├── booking.js
│   │   │   ├── booking-validation.js
│   │   │   ├── lemondas.js
│   │   │   └── chatbot.js
│   │   ├── img/
│   │   ├── data/
│   │   └── admin/
│   └── Dokumentacio/
│
├── Tesztelő/
│   ├── teszt.py
│   ├── teszt_chatbot.py
│   ├── chatbot_tesztterv.md
│   └── Dokumentacio/
│
├── .gitignore
└── README.md
```

---

## 6. Felhasznált technológiák

| Technológia | Szerepkör |
| --- | --- |
| HTML5 | A weboldal és az aloldalak szerkezete. |
| CSS3 | Vizuális arculat és reszponzív elrendezés. |
| JavaScript | Interaktív funkciók és kliensoldali logika. |
| Fetch API | Kliens és szerver közötti kommunikáció. |
| JSON | Strukturált adatcsere. |
| Python | Szerveroldali üzleti logika és tesztelés. |
| Flask | Webszerver és REST API-végpontok. |
| SQLite | Relációs adatbázis. |
| SMTP | Automatikus e-mailes értesítések. |
| OpenAI Responses API | AI chatbot válaszgenerálása. |
| unittest | Automatizált tesztelés. |
| unittest.mock | Külső szolgáltatások szimulálása. |
| Git | Verziókezelés. |
| GitHub | Közös fejlesztési környezet. |
| GitHub Projects | Kanban-alapú projektmenedzsment. |
| Markdown | Projekt- és műszaki dokumentáció. |

---

## 7. Online időpontfoglalási rendszer

A projekt eredeti változatában az időpontfoglalás külső szolgáltatáson, a Notino rendszerén keresztül történt. A továbbfejlesztett alkalmazás saját foglalási rendszert tartalmaz.

A foglalási folyamat négy lépésből áll:

1. Szolgáltatás kiválasztása.
2. Helyszín kiválasztása.
3. Dátum és szabad időpont kiválasztása.
4. Ügyféladatok megadása, feltételek elfogadása és foglalás véglegesítése.

A rendszer támogatja a foglalási adatok ellenőrzését, az időpontok kezelését, az e-mailes visszaigazolást és a foglalás egyedi hivatkozáson keresztül történő lemondását.

Az adminisztrációs felület segítségével a vállalkozás kezelheti a foglalásokat és a kapcsolódó adatokat.

---

## 8. AI chatbot

A projekt egyik kiegészítő fejlesztése egy mesterséges intelligencián alapuló virtuális asszisztens.

A chatbot célja a látogatók gyors tájékoztatása az alábbi témákban:

- Elérhető sminkszolgáltatások.
- Szolgáltatások árai.
- Sminktanácsadási csomagok.
- Időpontfoglalás menete.
- Kiszállási lehetőségek.
- Lemondási feltételek.
- Kapcsolatfelvétel.

### Frontend funkciók

- Lebegő chatbot indítógomb.
- Arculathoz illeszkedő beszélgetési felület.
- Gyors kérdésválasztó gombok.
- Üzenetküldés és válaszok megjelenítése.
- Beszélgetési előzmények kezelése.
- Betöltési állapotok és hibaüzenetek.
- Új beszélgetés indítása.
- Mobilbarát megjelenés.

### Backend funkciók

- Nyilvános üzleti tudásbázis.
- AI rendszerprompt.
- OpenAI Responses API-integráció.
- `/api/chatbot` API-végpont.
- Bemeneti adatok ellenőrzése.
- Kérésméret- és kérésgyakoriság-korlátozás.
- Szerveroldali API-kulcskezelés.

A chatbot tájékoztató szerepet tölt be. Nem fér hozzá közvetlenül a vendégek személyes foglalási adataihoz, és nem módosítja önállóan a foglalásokat.

---

## 9. Biztonság és adatvédelem

A fejlesztés során kiemelt figyelmet kapott a felhasználói adatok védelme és a biztonságos rendszerhasználat.

A megvalósított, illetve ellenőrzendő biztonsági megoldások:

- Kliens- és szerveroldali validáció.
- Adminisztrációs hozzáférés védelme.
- Munkamenetek kezelése.
- Tokenalapú foglalásmegtekintés és lemondás.
- CSRF-védelem.
- API-kérések korlátozása.
- Személyes adatok kezelésének szabályozása.
- GDPR-adatexport és adattörlés.
- Környezeti változók használata.
- OpenAI API-kulcs szerveroldali tárolása.
- Bizalmas konfigurációs fájlok kizárása a Git repositoryból.

A `.env` fájl és az API-kulcsok nem kerülhetnek nyilvános verziókezelésbe.

Az ÁSZF és az adatkezelési tájékoztató tantárgyi célra készült, éles üzleti felhasználás előtt szakmai ellenőrzést igényel.

---

## 10. Csapatmunka és feladatmegosztás

A projekt három fő fejlesztési szerepkör együttműködésével valósult meg.

| Szerepkör | Felelősségi terület |
| --- | --- |
| Frontend fejlesztő | Weboldal, vizuális arculat, HTML, CSS, felhasználói felület, validáció és chatbot frontend. |
| Backend fejlesztő | Flask alkalmazás, adatbázis, foglalási logika, API-végpontok, adminisztráció és AI-integráció. |
| Tesztelő és dokumentáló | Funkcionális tesztelés, automatizált tesztek, kompatibilitás, hibakövetés és dokumentáció. |

### Git branchstratégia

| Branch | Funkció |
| --- | --- |
| `main` | A közös, integrált projektverzió. |
| `frontend` | Frontend fejlesztések. |
| `backend` | Backend és szerveroldali fejlesztések. |
| `qa-docs` | Tesztelés és dokumentáció. |

A csapattagok külön fejlesztési ágakon, önálló commitokkal dolgoztak. A közös rendszer összeállítása Pull Requestek és Merge műveletek segítségével történik.

---

## 11. Projektmenedzsment

A fejlesztési feladatok nyomon követése GitHub Projects segítségével, Kanban-módszertannal történt.

A feladatok fő állapotai:

- **To Do:** tervezett feladatok.
- **In Progress:** folyamatban lévő fejlesztések.
- **Done:** elvégzett feladatok.

A Kanban-tábla támogatja a feladatok kiosztását, a fejlesztési előrehaladás követését, a csapattagok együttműködését és a projekt határidőinek betartását.

A commitok a megvalósított változtatások jellegének megfelelő elnevezést kaptak:

| Commit prefix | Jelentés |
| --- | --- |
| `feat` | Új funkció megvalósítása. |
| `fix` | Hibajavítás. |
| `style` | Vizuális és formázási módosítás. |
| `docs` | Dokumentációs változtatás. |
| `test` | Tesztelési fejlesztés. |
| `chore` | Karbantartás és optimalizálás. |

---

## 12. Fejlesztési ütemterv

| Időszak | Főbb fejlesztési mérföldkövek |
| --- | --- |
| 2026. november 29. | Repository, branchek, mappaszerkezet, alapvető fejlesztések. |
| 2026. november 30. | Főoldal, szolgáltatások, reszponzív felület és foglalási rendszer alapjai. |
| 2026. december 1. | AI chatbot frontend, backend és tesztelési komponenseinek kialakítása. |
| 2026. december 2. | Foglalási és lemondási felület továbbfejlesztése. |
| 2026. december 3. | Jogi aloldalak, adatkezelés és navigáció egységesítése. |
| 2026. december 4. | Validáció, akadálymentesítés, CSS-optimalizálás és integráció előkészítése. |
| 2026. december 5–6. | Projektzáró javítások, chatbot finomhangolása, dokumentáció és végső ellenőrzések. |
| 2026. december 7. | Tervezett végleges projektleadás. |

---

## 13. Telepítés és futtatás

### Előfeltételek

- Python 3
- Git
- Modern webböngésző
- OpenAI API-kulcs az éles AI chatbot használatához

### Virtuális környezet létrehozása

```bash
python -m venv .venv
```

Aktiválás Windows rendszeren:

```powershell
.\.venv\Scripts\Activate.ps1
```

Aktiválás macOS vagy Linux rendszeren:

```bash
source .venv/bin/activate
```

### Függőségek telepítése

```bash
python -m pip install -r Backend/requirements.txt
```

### Környezeti változók beállítása

A `Backend/.env.example` fájl alapján létre kell hozni a `Backend/.env` konfigurációs fájlt.

Ebben kell megadni a szükséges adminisztrációs, e-mailes és AI-konfigurációs adatokat.

Az OpenAI API-kulcs nem kerülhet a frontend forráskódjába vagy a nyilvános repositoryba.

### Backend indítása

```bash
python Backend/app.py
```

### Az alkalmazás megnyitása

- Weboldal: http://127.0.0.1:5000/
- Adminisztrációs felület: http://127.0.0.1:5000/admin/

Az alkalmazás teljes működéséhez futó Flask backend szükséges.

---

## 14. Tesztelés

A projekt tesztelési stratégiája funkcionális, automatizált, vizuális, kompatibilitási és biztonsági ellenőrzéseket tartalmaz.

| Tesztelési terület | Ellenőrzési cél |
| --- | --- |
| Funkcionális tesztelés | A fő funkciók megfelelő működése. |
| API-tesztelés | Kliens és szerver közötti kommunikáció. |
| Adatbázis-tesztelés | Adatok tárolása és lekérdezése. |
| Foglalási tesztelés | Időpontok, foglalások és lemondások kezelése. |
| AI chatbot tesztelése | Üzenetkezelés, válaszok és hibakezelés. |
| Kompatibilitási tesztelés | Különböző böngészők támogatása. |
| Reszponzív tesztelés | Mobil-, tablet- és asztali megjelenés. |
| Biztonsági tesztelés | Hozzáférések, validáció és adatvédelem. |
| UI/UX tesztelés | Felhasználói élmény és kezelhetőség. |

### Automatizált tesztek futtatása

Foglalási és backend tesztek:

```bash
python "Tesztelő/teszt.py"
```

AI chatbot tesztek:

```bash
python "Tesztelő/teszt_chatbot.py"
```

A chatbot automatizált tesztjei szimulált AI-válaszokat használhatnak, így a tesztelés valódi API-hívások nélkül is elvégezhető.

A teljes rendszer elfogadási tesztelése az integrált alkalmazásban, megfelelő backend- és API-konfiguráció mellett történik.

---

## 15. Projektdokumentáció

A projekthez az alábbi dokumentációk kapcsolódnak:

- Projektterv és fejlesztési ütemterv.
- Rendszerterv.
- Funkcionális specifikáció.
- Frontend megvalósítási dokumentáció.
- Backend telepítési és fejlesztési dokumentáció.
- AI chatbot műszaki dokumentációja.
- AI chatbot tesztterve.
- Tesztelési jegyzőkönyv.
- Projektzáró README dokumentáció.
- GitHub commitelőzmények.
- GitHub Projects Kanban-tábla.

A dokumentáció célja a fejlesztési folyamat, a technikai megvalósítás és a rendszer ellenőrzésének áttekinthető bemutatása.

---

## 16. Projektállapot

| Projektkomponens | Állapot |
| --- | --- |
| Frontend felület | Implementálva |
| Backend rendszer | Implementálva |
| SQLite adatbázis | Implementálva |
| Online időpontfoglalás | Implementálva |
| Lemondási rendszer | Implementálva |
| Adminisztrációs felület | Implementálva |
| AI chatbot frontend | Implementálva |
| AI chatbot backend | Implementálva |
| Automatizált tesztprogramok | Elkészültek |
| Reszponzív megjelenés | Kialakítva |
| Biztonsági és adatvédelmi funkciók | Implementálva, végső ellenőrzés szükséges |
| Műszaki dokumentáció | Elkészítve, aktualizálva |
| Teljes rendszerintegráció | Végső ellenőrzés szükséges |
| Éles AI API-tesztelés | Megfelelő API-konfigurációval ellenőrizendő |

---

## 17. Továbbfejlesztési lehetőségek

A rendszer a későbbiekben további funkciókkal bővíthető:

- Online fizetési rendszer.
- Felhasználói fiókok.
- Automatikus időpont-emlékeztetők.
- Külső naptárszolgáltatások integrációja.
- Többnyelvű felhasználói felület.
- Statisztikai és üzleti kimutatások.
- AI chatbot tudásbázisának bővítése.
- Felhőalapú üzemeltetés.
- További automatizált integrációs tesztek.

---

## 18. Összegzés

A Dóra Makeup projekt egy komplex full-stack webalkalmazás, amely a hagyományos bemutatkozó weboldal funkcióit saját online időpontfoglalási rendszerrel, adminisztrációs felülettel és mesterséges intelligencián alapuló virtuális asszisztenssel egészíti ki.

A projekt során a csapat gyakorlati tapasztalatot szerzett a frontend és backend fejlesztés, az adatbázis-kezelés, az API-integráció, a mesterséges intelligencia alkalmazása, a szoftvertesztelés, a verziókezelés és az agilis projektmenedzsment területén.

A különálló fejlesztési ágak, a strukturált commitok, a Kanban-alapú feladatkezelés és a műszaki dokumentáció biztosítják a fejlesztési folyamat átláthatóságát és követhetőségét.

A megvalósított alkalmazás megfelelő alapot biztosít egy modern, digitális szolgáltatáskezelő rendszer további fejlesztéséhez.

---

**DÓRA MAKEUP – AFP csapatprojekt**

**2026**
