# BfJ Buchungssystem — Test-Zugänge

## Admin
- E-Mail: `admin@bfj.bund.de`
- Passwort: `Admin123!`
- Rolle: `admin`

## Beschäftigter (Standard-User)
- E-Mail: `user@bfj.bund.de`
- Passwort: `User123!`
- Rolle: `user`

## Auth-Endpoints (alle unter /api)
- POST `/api/auth/register` (name, email, password)
- POST `/api/auth/login` (email, password) → returns `{ token, user }`
- POST `/api/auth/logout`
- GET  `/api/auth/me` (Bearer token oder Cookie)

## Hinweise
- Token wird im Frontend in `localStorage` als `bfj_token` gespeichert.
- Backend akzeptiert Bearer-Token, Cookie `access_token`, oder `?token=` Query Parameter (für QR-Bilder).
- Beim ersten Backend-Start wird ein Admin angelegt und Demo-Daten gesäht (Liegenschaften, Etagen, Arbeitsplätze, Räume, Parkplätze, Labels, Regel).
