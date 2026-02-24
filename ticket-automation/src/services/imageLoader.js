import axios from 'axios';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Obtiene buffer de imagen desde URL (p. ej. Twilio media URL).
 * @param {string} url
 * @returns {Promise<Buffer>}
 */
export async function downloadImageFromUrl(url, authHeader = null) {
  const headers = {};
  if (authHeader) headers.Authorization = authHeader;
  const res = await axios.get(url, { responseType: 'arraybuffer', headers });
  return Buffer.from(res.data);
}

/**
 * Convierte base64 (con o sin prefijo data:image/...;base64,) a Buffer.
 * @param {string} base64
 * @returns {Buffer}
 */
export function base64ToBuffer(base64) {
  const base64Data = base64.replace(/^data:image\/\w+;base64,/, '');
  return Buffer.from(base64Data, 'base64');
}

/**
 * Guarda un buffer en un archivo temporal y devuelve la ruta.
 * Útil para multipart/form-data (multer ya da buffer en req.file).
 * @param {Buffer} buffer
 * @param {string} ext - ej: 'png', 'jpg'
 * @returns {Promise<string>} ruta del archivo
 */
export async function bufferToTempFile(buffer, ext = 'png') {
  const tmpDir = path.join(__dirname, '../../tmp');
  await fs.mkdir(tmpDir, { recursive: true });
  const filePath = path.join(tmpDir, `ticket-${Date.now()}.${ext}`);
  await fs.writeFile(filePath, buffer);
  return filePath;
}
