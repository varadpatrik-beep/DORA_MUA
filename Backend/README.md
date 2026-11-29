# AFP projekt – Dóra Makeup

## Mappák és felelősségek
- `Frontend/weboldal/`: HTML, CSS, JavaScript, admin felület, képek és a böngésző által használt településadatok. Ez a Flask nyilvános statikus gyökere.
- `Frontend/Dokumentacio/`: frontend megvalósítás. `Frontend/Forrasadatok/`: eredeti HU.txt településlista. `Frontend/Archivum/`: az eredetileg mellékelt korábbi weboldal-RAR (változatlan mentés).
- `Frontend/.git/`: eredeti Git-előzmények, a nyilvános webgyökéren kívül; a munkakönyvtár a `weboldal/`. A dokumentumok áthelyezése miatt a Git státuszban törlések jelenhetnek meg. A csomag nem tartalmaz új commitot.
- `Backend/`: Flask alkalmazás, függőségek, környezeti konfiguráció, SQLite adatbázis, kulcs, levél-outbox. A rendszerterv a `Dokumentacio/` mappában található.
- `Tesztelő/`: tesztprogram, tesztelési jegyzőkönyv és funkcionális specifikáció (közös követelménydokumentum, innen használható a fejlesztők számára is).

## Indítás Windows alatt (PowerShell)
Az AFP projekt gyökérmappájából:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r Backend\requirements.txt
.\.venv\Scripts\python.exe Backend\app.py
```

Ha a Windows nem találja az Europe/Budapest időzónát, telepítsd a `tzdata` csomagot is: `.\.venv\Scripts\python.exe -m pip install tzdata`.

Weboldal: http://127.0.0.1:5000/  |  Admin: http://127.0.0.1:5000/admin/

## Teszt
A gyökérből: `.\.venv\Scripts\python.exe "Tesztelő\teszt.py"`.
A meglévő tesztprogram ideiglenes adatbázissal fut, az SMTP küldést letiltja és lokális outboxot használ. A teszt kimenete manuális ellenőrzésre szolgál.

## Fontos
A `.env`, `data/secret.key`, `data/dora.db` és `data/outbox/` eredeti, potenciálisan bizalmas adatokat tartalmaz. Ezek változatlanul megmaradtak a Backendben; a teljes ZIP-et ne publikáld és ne oszd meg jogosulatlanokkal. Megosztáshoz használj tisztított konfigurációt és tesztadatokat. Az eredeti Word-dokumentumok változatlanok, ezért előfordulhat bennük régi útvonal vagy korábbi megvalósítási állapot.

Két bájtra azonos dokumentummásolatot összevontunk: rendszerterv és funkcionális specifikáció. A forrásfájlok megmaradtak; a mappaváltás miatt szükséges hivatkozások és a teszt SMTP beállítása módosultak. A fájlok teljes áthelyezési listája: `Fajl_athelyezes.tsv`.
