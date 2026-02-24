import express from 'express';
import { config } from './config.js';
import webhooksRouter from './routes/webhooks.js';

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(webhooksRouter);

app.get('/', (req, res) => {
  res.json({
    name: 'ticket-automation-mvp',
    endpoints: {
      'POST /webhook/whatsapp': 'Webhook para Twilio/Evolution API (imagen en el mensaje)',
      'POST /process': 'Procesar imagen: multipart file, body.imageBase64 o body.imageUrl',
      'POST /setup': 'Crear pestaña Tickets y cabeceras en Google Sheets',
      'GET /health': 'Estado del servicio',
    },
  });
});

app.listen(config.port, () => {
  console.log(`Servidor escuchando en http://localhost:${config.port}`);
});
