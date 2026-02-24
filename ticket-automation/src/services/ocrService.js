import OpenAI from 'openai';
import { config } from '../config.js';
import { OCR_SYSTEM_PROMPT } from '../lib/schema.js';

const openai = new OpenAI({ apiKey: config.openai.apiKey });

/**
 * Envía imagen a GPT-4o (vision) y devuelve JSON estructurado del ticket.
 * @param {Buffer|string} imageInput - Buffer de la imagen o base64 string (con o sin prefijo data:...)
 * @returns {Promise<object>} { fecha, comercio, nif, baseImponible, iva, total, confianza?, rawTexto? }
 */
export async function extractTicketFromImage(imageInput) {
  const base64 = Buffer.isBuffer(imageInput)
    ? imageInput.toString('base64')
    : String(imageInput).replace(/^data:image\/\w+;base64,/, '');
  const imageContent = { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64}` } };

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: OCR_SYSTEM_PROMPT },
      { role: 'user', content: [{ type: 'text', text: 'Extrae los datos de este ticket o factura.' }, imageContent] },
    ],
    max_tokens: 500,
  });

  const text = response.choices[0]?.message?.content?.trim();
  if (!text) throw new Error('OpenAI no devolvió contenido');

  // Limpiar posible markdown (```json ... ```)
  const jsonStr = text.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();
  const data = JSON.parse(jsonStr);

  // Normalizar tipos
  return {
    fecha: data.fecha ?? null,
    comercio: String(data.comercio ?? '').trim(),
    nif: String(data.nif ?? '').trim(),
    baseImponible: typeof data.baseImponible === 'number' ? data.baseImponible : parseFloat(data.baseImponible) || null,
    iva: typeof data.iva === 'number' ? data.iva : parseFloat(data.iva) || null,
    total: typeof data.total === 'number' ? data.total : parseFloat(data.total) || null,
    confianza: typeof data.confianza === 'number' ? data.confianza : null,
    rawTexto: data.rawTexto ?? null,
  };
}
