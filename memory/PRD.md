# PRD — BfJ Raum-, Arbeitsplatz- und Parkplatzbuchungstool

## Original Problem Statement
Vergabeverfahren des Bundesamts für Justiz (BfJ): "Beschaffung eines Raumbuchungs- und Parkplatzbuchungstools".
Drei Hauptmodule (Arbeitsplatz, Besprechungsraum, Parkplatz), inkl. QR-Code-Spontanbuchung,
Wartelisten, Favoriten, Freigaben, Benutzerlabel, Auslastungsanalyse und Administration.
Hosting & Compliance: Deutschland-only, DSGVO/BDSG, ISO 27001, C5-Testat.

## User-Choices (Session 1, 28.05.2026)
- Module: alle drei (Desk, Room, Parking) — voller MVP
- Auth: JWT-basierte Custom Auth
- Raumpläne: beides — Bild-Upload + Grid-Fallback
- QR-Codes: voll (Generierung + Scan-Buchung)
- Design: behördlich-seriös, Apple-Look mit Bundesblau

## Architektur
- **Backend**: FastAPI + Motor (async MongoDB), JWT (PyJWT), bcrypt, qrcode-PIL.
  - /app/backend/server.py — 988 Zeilen, alle Endpoints, Seed-Funktion beim Startup.
- **Frontend**: React 19 + Vite + React-Router 7 + Recharts + Lucide-Icons.
  - Port 3000 via supervisor (`yarn start` → `vite --host 0.0.0.0 --port 3000`).
- **DB**: MongoDB lokal, DB_NAME=bfj_booking, Indexe auf email, bookings(resource_id,date,time_slot), waitlist, favorites.
- **Seed-Daten**: 3 Liegenschaften × 4 Etagen × 30 Arbeitsplätze + 5 Räume + 40 Parkplätze.

## User Personas
- **Administrator**: Verwaltet Benutzer, Labels, Liegenschaften, Buchungsregeln, sieht Compliance-Übersicht und Auslastungsanalyse.
- **Beschäftigter (User)**: Bucht Arbeitsplätze, Räume, Parkplätze; anonym oder namentlich; Favoriten, Wartelisten, Personensuche.

## Was wurde umgesetzt (28.05.2026)
- ✅ JWT-Login/Register/Logout + /auth/me + Role-Based Access
- ✅ Arbeitsplatzbuchung mit Filter (Liegenschaft, Etage, Suche, Datum), Detail-Panel
- ✅ Anonyme Buchung (Name wird für andere ausgeblendet)
- ✅ Freigabefunktion (Delegations) — Buchung im Auftrag Dritter
- ✅ Konferenzraum-Wochenplan (Mo-Fr × 9 Stunden-Slots) mit Slot-Buchung & Cancellation
- ✅ Parkplatzbuchung mit Typfilter (Standard/Elektro/Barrierefrei)
- ✅ Echte QR-Code-Generierung (PNG, Druckbar) + Scan-Endpoint für Spontanbuchung
- ✅ Wartelisten — automatisches Promoten beim Stornieren
- ✅ Favoriten (Desks/Rooms/Parkings)
- ✅ Benutzerlabel (Ersthelfer/in etc.) — Admin verwaltet, sichtbar in Suche/Admin
- ✅ Buchungsregeln — Max Vorlauftage, Max pro Tag, je Ressourcentyp
- ✅ Personensuche (Name/E-Mail/Arbeitsplatz) mit heutiger Buchung
- ✅ Auslastungs-Dashboard: 14-Tage-Linie + Liegenschafts-Balken (Recharts)
- ✅ Lizenznutzung (1400 Lizenzen, anteilig)
- ✅ Compliance-Übersicht (DSGVO, ISO 27001, C5, TLS, bcrypt, 2FA, Token-Widerruf)
- ✅ Etagenplan-Upload (PNG/JPG, Base64 in MongoDB)
- ✅ Design: Bundesblau, Bundeskokarde, Fraunces serif für Headlines, Inter sans, Apple-Karten, Glassmorphism dezent

## Test-Ergebnisse (Iteration 1)
- Backend: 25/25 pytest cases pass (100 %)
- Frontend: alle e2e-Flows pass (100 %)
- Keine kritischen oder Minor-Bugs

## P0/P1/P2 Backlog
### P0 (für Produktivbetrieb)
- LDAP/AD-Anbindung statt Custom-Registration
- 2FA für Endnutzer (TOTP)
- Echtes Floor-Plan-Image-Hosting (statt Base64 in MongoDB)
- Token-Revocation-Liste (für plattformweites Sofort-Sperren bei Sicherheitsvorfall)

### P1 (Nice-to-have)
- Mobile App (PWA-Wrap; bereits responsive)
- iCal/Outlook-Export der Buchungen
- Push-Notifications wenn Warteliste promotet wird
- Verschachtelte Buchungsregeln pro Rolle/Label
- Audit-Log (wer hat wann gebucht/storniert)
- Bulk-Import von Benutzern (CSV) und Ressourcen

### P2 (Polish)
- Drag-and-drop Reorganisation des Etagenplans
- Heatmap-Visualisierung der Belegung
- Mehrsprachigkeit (EN für internationale Beschäftigte)

## Next Tasks
- Optional: Token-Revocation + AD/LDAP Bridge
- Optional: PWA-Manifest für „Mobile App"-Anforderung
- Optional: Echte Datenexport-Funktion (CSV/PDF) für Auslastungsberichte
