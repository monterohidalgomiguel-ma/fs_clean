/**
 * Esquema esperado del JSON que devuelve el OCR (OpenAI).
 * Usado para validación y documentación.
 */
export const TICKET_JSON_SCHEMA = {
  fecha: 'string (YYYY-MM-DD)',
  comercio: 'string',
  nif: 'string',
  baseImponible: 'number',
  iva: 'number',
  total: 'number',
  confianza: 'number 0-1 (opcional)',
  rawTexto: 'string (opcional)',
};

/**
 * Prompt para que el modelo devuelva siempre este JSON.
 */
export const OCR_SYSTEM_PROMPT = `Eres un extractor de datos de tickets y facturas.
Analiza la imagen y devuelve ÚNICAMENTE un objeto JSON válido, sin markdown ni texto extra, con estas claves exactas:
- fecha: fecha del ticket en formato YYYY-MM-DD. Si no hay año, usa el año actual.
- comercio: nombre del establecimiento o razón social.
- nif: NIF/CIF del comercio si aparece; si no, string vacío "".
- baseImponible: número (solo cifra, ej: 10.50).
- iva: importe del IVA en euros (número).
- total: importe total en euros (número).
- confianza: número entre 0 y 1 indicando tu confianza en la extracción (1 = muy seguro).
Si algún dato no se puede leer, usa null para ese campo y baja la confianza.`;
