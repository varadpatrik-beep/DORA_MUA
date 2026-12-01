# Dóra Makeup – Backend (`backend` branch)

Ez a fejlesztési ág a **Dóra Makeup** időpontfoglaló és adminisztrációs webalkalmazás teljes szerveroldali rendszerét (Python / Flask + SQLite), az AI chatbot modult, a kliensoldali adat- és adminisztrációs logikát, valamint a műszaki dokumentációt tartalmazza.

---

## Implementált komponensek (2026. dec. 1. – Kész)

| Fájl / Mappa | Állapot | Szerepkör és funkciók |
| :--- | :---: | :--- |
| `Backend/requirements.txt`, `Backend/.env.example` | **Kész** | Szükséges Python függőségek (`Flask>=3.0`, `tzdata`) és környezeti változók sablonja. |
| `Backend/README.md`, `Backend/Dokumentacio/Dora_Makeup_Rendszerterv-v2.docx` | **Kész** | Backend telepítési útmutató és naprakész rendszerterv dokumentáció (v2.0). |
| `Backend/app.py` | **Kész** | Flask alkalmazás, `.env` betöltő, `HttpOnly` session védelem, SQLite adatbázis séma (`init_db`), szabadidőpont-kalkulátor (`day_slots`), arculati HTML/SMTP e-mail sablon (`_wrap_html`), rate limiting, publikus foglalási/lemondási/ICS végpontok, teljes admin/GDPR API és az AI chatbot bekötése. |
| `Backend/chatbot_routes.py`, `chatbot_knowledge.py`, `chatbot_ai.py` | **Kész** | Nyilvános üzleti tudásbázis, rendszerprompt, OpenAI Responses API válaszgeneráló kliens és `/api/chatbot` végpont. |
| `Frontend/weboldal/data/telepulesek.json` | **Kész** | Magyar település- és irányítószám-adatbázis a kiszállási díj számításához. |
| `Frontend/weboldal/js/script.js`, `booking.js`, `lemondas.js`, `chatbot.js` | **Kész** | Főoldali interakciók, foglalási varázsló (településkereső, naptár, idősávok), token alapú online lemondás és az AI chatbot kliensoldali chatpanelje. |
| `Frontend/weboldal/admin/` (`index.html`, `admin.css`, `admin.js`) | **Kész** | Teljes körű adminisztrációs felület (belépés, foglaláskezelés, CSV export, szolgáltatások, nyitvatartás, szabadnapok és GDPR műveletek). |

---

## Helyi futtatás Windows alatt (PowerShell)

1. **Környezeti változók beállítása:**
   ```powershell
   Copy-Item Backend\.env.example Backend\.env
