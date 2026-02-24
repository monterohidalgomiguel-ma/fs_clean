# Ticket Automation MVP

Backend que recibe tickets por **WhatsApp** (webhook) o por **POST** (imagen/base64/URL), extrae datos con **OpenAI GPT-4o** y los escribe en **Google Sheets**.

## Requisitos

- Node.js 18+
- Cuenta OpenAI (API key)
- Google Cloud: proyecto con Sheets API y cuenta de servicio (JSON)

## Instalación

```bash
cd ticket-automation
npm install
cp .env.example .env
# Editar .env y añadir OPENAI_API_KEY, GOOGLE_SHEETS_ID, etc.
```

### Google Sheets

1. Crear un proyecto en [Google Cloud Console](https://console.cloud.google.com).
2. Activar **Google Sheets API**.
3. Crear una **Cuenta de servicio** (Credentials → Create credentials → Service account).
4. Descargar el JSON y guardarlo como `credentials.json` en la raíz de `ticket-automation`.
5. Compartir la hoja de Google con el email de la cuenta de servicio (ej: `xxx@xxx.iam.gserviceaccount.com`) con permiso **Editor**.
6. En `.env`: `GOOGLE_SHEETS_ID` = ID de la hoja (de la URL: `https://docs.google.com/spreadsheets/d/SHEET_ID/edit`).

### Crear pestaña y cabeceras (opcional)

Puedes crear manualmente una pestaña llamada `Tickets` con las columnas:  
**Fecha | Comercio | NIF | Base Imponible | IVA | Total | Confianza | Texto crudo | Procesado en**

O ejecutar una vez un script que lo haga (puedes añadir un endpoint `POST /setup` que llame a `ensureSheetAndHeaders()`).

## Uso

```bash
npm run dev   # desarrollo con --watch
npm start     # producción
```

### Endpoints

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/webhook/whatsapp` | Webhook para Twilio o Evolution API |
| POST | `/process` | Procesar imagen: `file` (multipart), `imageBase64` o `imageUrl` en body |
| GET | `/health` | Estado del servicio |

### Probar con curl

```bash
# Con archivo
curl -X POST http://localhost:3000/process -F "file=@ticket.jpg"

# Con API key (si API_KEY_PROCESS está definida)
curl -X POST http://localhost:3000/process -H "X-Api-Key: tu_clave" -F "file=@ticket.jpg"
```

### Twilio (WhatsApp)

1. En Twilio Console → Messaging → Try it out → Send a WhatsApp message.
2. Configurar el webhook de “When a message comes in” a:  
   `https://tu-dominio.com/webhook/whatsapp`
3. Método: POST.

### Evolution API

Configurar el webhook de envío de mensajes a `https://tu-dominio.com/webhook/whatsapp`. El payload puede incluir `image.url` o `image.base64` según la documentación de tu versión.

## Variables de entorno (.env)

Ver `.env.example`. Imprescindibles: `OPENAI_API_KEY`, `GOOGLE_SHEETS_ID`, `GOOGLE_APPLICATION_CREDENTIALS` (ruta al JSON de la cuenta de servicio).
