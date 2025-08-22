# LinguaLive — Ultimate v6 (Enterprise-Ready)

Incluye:
- ✅ **Auth completa** (JWT + OIDC/OAuth2 *scaffold*), organizaciones y roles.
- ✅ **Billing** (Stripe) con `checkout-session` + webhook.
- ✅ **Glosarios y tono** por organización/usuario para mejorar calidad lingüística.
- ✅ **Chat** con traducción, **E2E** opcional y TTS; historial/phrasebook en DB.
- ✅ **Llamadas 1:1 (WebRTC)** + **Subtítulos en vivo mejorados** con buffering corto (~400ms).
- ✅ **Cámara OCR → traducción**.
- ✅ **Panel Admin** con **Chart.js** (métricas y consumo por plan).
- ✅ **TURN** (coturn en `ops/`) y **Caddy** reverse proxy listo para TLS.
- ✅ **Docker Compose** (server + LibreTranslate + Caddy + coturn).
- ✅ **Tests** básicos y **k6** *smoke* para `/translate`.
- ✅ **OpenAPI** de la API.

> Objetivo: una base “todo en uno” lista para producción con mínimos cambios (dominio, claves y branding).

## Arranque rápido
```bash
cd server
cp .env.example .env
npm install
npm start
```
```bash
cd ../app
npm install
EXPO_PUBLIC_API_HOST="http://TU_IP_LOCAL:3000" npm start
```

MIT © 2025
