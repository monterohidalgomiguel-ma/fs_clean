import { Router } from 'express';
import axios from 'axios';
import multer from 'multer';
import { config } from '../config.js';
import { downloadImageFromUrl, base64ToBuffer } from '../services/imageLoader.js';
import { extractTicketFromImage } from '../services/ocrService.js';
import { appendTicketRow, ensureSheetAndHeaders } from '../services/sheetsService.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }); // 10 MB

/**
 * Middleware opcional: validar API key para /process (p. ej. desde Make.com).
 */
function maybeApiKey(req, res, next) {
  if (!config.apiKeyProcess) return next();
  const key = req.headers['x-api-key'] || req.query.api_key;
  if (key !== config.apiKeyProcess) {
    return res.status(401).json({ error: 'API key inválida o faltante' });
  }
  next();
}

/**
 * POST /webhook/whatsapp
 * Ruta completa: /webhook/whatsapp
 * Recibe webhook de Twilio o Evolution API.
 * - Twilio: body con NumMedia, MediaUrl0, etc.
 * - Evolution: body con message.image o similar (depende de la API).
 */
router.post('/webhook/whatsapp', async (req, res) => {
  res.set('Content-Type', 'text/plain');
  try {
    let imageBuffer = null;

    // ----- Twilio -----
    const numMedia = parseInt(req.body?.NumMedia, 10) || 0;
    if (numMedia > 0 && req.body.MediaUrl0) {
      const auth = config.twilio.accountSid && config.twilio.authToken
        ? 'Basic ' + Buffer.from(`${config.twilio.accountSid}:${config.twilio.authToken}`).toString('base64')
        : null;
      imageBuffer = await downloadImageFromUrl(req.body.MediaUrl0, auth);
    }

    // ----- Evolution API (formato típico: body con base64 o url) -----
    if (!imageBuffer && req.body?.image?.url) {
      imageBuffer = await downloadImageFromUrl(req.body.image.url);
    }
    if (!imageBuffer && req.body?.image?.base64) {
      imageBuffer = base64ToBuffer(req.body.image.base64);
    }

    if (!imageBuffer) {
      return res.status(400).send('No se encontró imagen en el mensaje.');
    }

    const ticket = await extractTicketFromImage(imageBuffer);
    await appendTicketRow(ticket);
    res.status(200).send(`Ticket registrado: ${ticket.comercio} - ${ticket.total}€`);
  } catch (err) {
    console.error('Webhook WhatsApp error:', err);
    res.status(500).send(err.message || 'Error procesando ticket');
  }
});

/**
 * POST /process
 * Procesar una imagen enviada por multipart (file) o JSON con base64/imageUrl.
 * Útil para Make.com, Zapier o pruebas con Postman.
 */
router.post('/process', maybeApiKey, upload.single('file'), async (req, res) => {
  try {
    let imageBuffer = null;

    if (req.file?.buffer) {
      imageBuffer = req.file.buffer;
    } else if (req.body?.imageBase64) {
      imageBuffer = base64ToBuffer(req.body.imageBase64);
    } else if (req.body?.imageUrl) {
      imageBuffer = await downloadImageFromUrl(req.body.imageUrl);
    }

    if (!imageBuffer) {
      return res.status(400).json({
        error: 'Envía un archivo (multipart "file"), imageBase64 o imageUrl en el body.',
      });
    }

    const ticket = await extractTicketFromImage(imageBuffer);
    await appendTicketRow(ticket);
    res.json({ success: true, ticket });
  } catch (err) {
    console.error('Process error:', err);
    res.status(500).json({ error: err.message || 'Error en OCR o Sheets' });
  }
});

/**
 * GET /health
 */
router.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'ticket-automation-mvp' });
});

/**
 * POST /setup
 * Crea la pestaña "Tickets" y la fila de cabeceras si no existen.
 */
router.post('/setup', async (req, res) => {
  try {
    await ensureSheetAndHeaders();
    res.json({ success: true, message: 'Hoja y cabeceras listas' });
  } catch (err) {
    console.error('Setup error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
