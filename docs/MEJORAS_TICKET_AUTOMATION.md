# Ideas para implementar o mejorar el MVP de Ticket Automation

## 1. Entrada por Email (Gmail)

- **Gmail API + Pub/Sub**: Suscribirte a notificaciones de nuevos correos; cuando llegue uno, tu backend descarga el adjunto (imagen/PDF) y lo envía al mismo flujo OCR → Sheets.
- **Alternativa con Make.com**: Trigger “Email – Watch emails” de Gmail; cuando haya adjunto, módulo HTTP “Send file” a tu `POST /process` (o enviar URL del adjunto si expones una URL temporal).
- **IMAP polling**: Un cron cada X minutos que conecte por IMAP, busque correos no leídos con adjuntos, descargue y procese. Más simple pero menos escalable.

## 2. Validación de webhook (Twilio)

- Validar la firma de Twilio con `twilio.validateRequest(TWILIO_AUTH_TOKEN, signature, url, params)` para rechazar peticiones falsas.
- Añadir el middleware en la ruta `POST /webhook/whatsapp` antes de procesar.

## 3. PDF como entrada

- Si el ticket llega en PDF: convertir la primera página (o todas) a imagen con `pdf-to-img` o `pdf2pic` y enviar cada imagen al mismo `extractTicketFromImage`.
- En Google (Gmail), muchos adjuntos son PDF; tener este camino evita depender solo de imágenes.

## 4. Reintentos y cola

- Si OpenAI o Sheets fallan, guardar el payload (imagen en base64 o URL) en una cola (Redis, Bull/BullMQ) y reintentar con backoff.
- Evita perder tickets cuando hay picos o caídas puntuales del servicio.

## 5. Respuesta por WhatsApp

- Tras procesar, responder al usuario por WhatsApp: “Ticket de [Comercio] por [Total]€ registrado.” Con Twilio usas el mismo webhook response o una llamada a la API de Twilio para enviar mensaje.
- Con Evolution API, devolver en el webhook el mensaje de respuesta o llamar a su API de envío.

## 6. Moderación de confianza

- Si el campo `confianza` del OCR es bajo (p. ej. < 0.7), escribir la fila en una hoja distinta (“Revisión”) o marcar la fila con un color para revisión manual.
- Opcional: no escribir en Sheets y devolver solo el JSON para que un humano confirme (o un segundo endpoint “confirmar y guardar”).

## 7. Duplicados

- Antes de añadir fila, comprobar si ya existe un ticket con misma fecha + comercio + total (o hash del contenido). Si existe, no insertar o marcar como “posible duplicado”.

## 8. Dashboard o resumen

- Una pestaña “Resumen” en la misma hoja (o otra) con totales por mes, por comercio, etc., usando fórmulas de Sheets o un job que las actualice.
- Opcional: endpoint que devuelva estadísticas (total gastado, número de tickets) leyendo desde la API de Sheets.

## 9. Claude como alternativa

- Sustituir o complementar GPT-4o con Claude 3.5 Sonnet (Anthropic): mismo flujo, cambiar la llamada en `ocrService.js` por la API de Anthropic con el mismo prompt y esquema JSON.
- Útil para comparar coste/calidad o tener fallback si una API falla.

## 10. Despliegue

- **Railway / Render / Fly.io**: Desplegar el Node como servicio; configurar la URL pública en Twilio/Evolution y en Make.com.
- **Vercel**: Usar serverless functions; el webhook sería una función que recibe el POST (limitación: tiempo de ejecución y tamaño de body; para imágenes grandes puede hacer falta almacenar en S3 y procesar en otro job).

## 11. Orquestación con Make.com

- **Escenario**: “Cuando llegue email a Gmail con adjunto” → “HTTP: POST a tu /process con el archivo” → “Tu backend devuelve JSON” → “Make: Añadir fila en Google Sheets” (o dejar que el backend siga escribiendo en Sheets y Make solo dispare el proceso).
- Ventaja: no necesitas implementar Gmail en el backend; desventaja: dependencia de Make y posible duplicado de lógica (quién escribe en Sheets).

## 12. Logs y auditoría

- Registrar en un log (o en una hoja “Log”) cada procesamiento: timestamp, origen (whatsapp/email/api), resultado (éxito/error), id de fila si aplica.
- Facilita depuración y auditoría sin tocar solo la consola del servidor.

Implementar en este orden suele dar buen resultado: (2) validación Twilio, (5) respuesta WhatsApp, (3) PDF, (6) confianza/revisión, (4) cola y reintentos.
