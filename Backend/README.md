# Dóra Makeup – Backend (`backend` branch)

Ez a fejlesztési ág a **Dóra Makeup** időpontfoglaló és adminisztrációs webalkalmazás szerveroldali komponenseit (Python / Flask + SQLite) és a hozzá tartozó műszaki dokumentációt tartalmazza.

---

## Jelenlegi állapot (2026. nov. 29. – 6 commit)

| Fájl / Mappa | Commit | Állapot és szerepkör |
| :--- | :---: | :--- |
| `Backend/requirements.txt` | 1. | **Kész:** Szükséges Python függőségek (`Flask>=3.0`, `tzdata`). |
| `Backend/.env.example` | 1. | **Kész:** Környezeti változók (admin jelszó, SMTP, alkalmazás URL) sablonja. |
| `Backend/README.md` | 2. | **Kész:** Backend telepítési és helyi indítási útmutató. |
| `Backend/Dokumentacio/Dora_Makeup_Rendszerterv-v2.docx` | 2. | **Kész:** Naprakész rendszerterv dokumentáció (v2.0). |
| `Backend/app.py` (1–456. sor) | 3–6. | **Folyamatban:** Flask alapalkalmazás, `.env` betöltő, `HttpOnly` session védelem, SQLite adatbázis séma (`init_db`), szabadidőpont-kalkulátor (`day_slots`) és arculati HTML/SMTP e-mail sablon (`_wrap_html`). |

---

## Következő lépések ezen a branch-en

- `Backend/app.py` kiegészítése a publikus REST API végpontokkal (`/api/config`, `/api/availability`, `/api/bookings`, tokenes lemondás, `.ics` export) és a jelszóval védett admin/GDPR végpontokkal.
- A `Frontend/weboldal/` alatti adatfájl (`telepulesek.json`), foglalási/lemondási szkriptek (`booking.js`, `lemondas.js`) és admin felület (`admin/`) feltöltése.
- Pull Request nyitása a `main` ág felé a fejlesztés lezárásakor.

---

## Helyi futtatás (PowerShell)

```powershell
Copy-Item Backend\.env.example Backend\.env
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r Backend\requirements.txt
.\.venv\Scripts\python.exe Backend\app.py
