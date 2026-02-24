# Arquitectura MVP: Automatización de Tickets/Facturas

## Objetivo
Sistema que recibe tickets por **WhatsApp** y **Email**, extrae datos con OCR+IA y los registra en **Google Sheets**.

## Diagrama de flujo

```
┌─────────────────┐     ┌─────────────────┐     ┌──────────────────┐
│   WhatsApp      │     │   Gmail         │     │  Backend Node.js │
│   (Twilio/      │────▶│   (IMAP/API)    │────▶│  Express         │
│   Evolution API)│     │   adjuntos      │     │  :3000           │
└────────┬────────┘     └────────┬────────┘     └────────┬─────────┘
         │                       │                       │
         │    POST /webhook/      │    POST /process-     │
         │    whatsapp            │    email (o cron)    │
         └───────────────────────┴───────────────────────┘
                                          │
                                          ▼
                                 ┌──────────────────┐
                                 │  OCR Service     │
                                 │  OpenAI GPT-4o   │
                                 │  (visión)        │
                                 └────────┬─────────┘
                                          │ JSON
                                          ▼
                                 ┌──────────────────┐
                                 │  Google Sheets   │
                                 │  API             │
                                 └──────────────────┘
```

## Stack elegido

| Capa        | Tecnología        | Motivo                                      |
|-------------|-------------------|---------------------------------------------|
| Backend     | **Node.js + Express** | Simple, mismo ecosistema, fácil despliegue en Vercel/Railway |
| WhatsApp    | **Twilio** o **Evolution API** | Twilio oficial; Evolution API gratis/self-hosted |
| Email       | **Gmail API** (recomendado) o IMAP | API permite webhooks con Pub/Sub; IMAP requiere polling |
| OCR + IA    | **OpenAI GPT-4o** | Mejor visión para tickets arrugados/poca luz |
| Persistencia| **Google Sheets API** | Ya lo usas en el proyecto; cero infra DB |

## ¿Make.com o backend directo?

- **MVP**: Backend directo. Un solo servidor hace webhook → descargar imagen → OCR → Sheets. Menos piezas, menos coste, control total.
- **Futuro**: Make.com (o n8n) para orquestar solo si añades muchas fuentes (Telegram, formularios, etc.) o equipos no técnicos que quieran cambiar flujos sin tocar código.

## Estructura del proyecto

```
ticket-automation/
├── .env.example
├── package.json
├── README.md
├── src/
│   ├── index.js           # Entrada Express
│   ├── config.js          # Carga env
│   ├── routes/
│   │   ├── webhooks.js    # WhatsApp + health
│   │   └── email.js       # (opcional) webhook/cron email
│   ├── services/
│   │   ├── ocrService.js  # OpenAI Vision → JSON
│   │   ├── sheetsService.js
│   │   └── imageLoader.js # Descarga imagen desde URL/base64
│   └── lib/
│       └── schema.js      # Esquema JSON esperado
```

## Esquema JSON de salida (OCR)

```json
{
  "fecha": "2025-02-23",
  "comercio": "Supermercado Ejemplo S.L.",
  "nif": "B12345678",
  "baseImponible": 10.50,
  "iva": 2.21,
  "total": 12.71,
  "confianza": 0.95,
  "rawTexto": "opcional: texto crudo si la IA lo incluye"
}
```

## Seguridad y producción

- Validar firma de webhook de Twilio (evitar llamadas falsas).
- Rate limit en `/webhook/whatsapp` y `/process`.
- Variables sensibles solo en `.env`, nunca en código.
- Opcional: API key en header para el endpoint de proceso (p. ej. desde Make.com).
