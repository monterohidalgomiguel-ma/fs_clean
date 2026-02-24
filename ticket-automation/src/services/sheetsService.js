import { google } from 'googleapis';
import { config } from '../config.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let sheetsClient = null;

function getSheetsClient() {
  if (sheetsClient) return sheetsClient;
  const credPath = path.resolve(config.google.credentialsPath);
  if (!fs.existsSync(credPath)) {
    throw new Error(`No se encontró credentials.json en ${credPath}. Descárgalo desde Google Cloud Console.`);
  }
  const auth = new google.auth.GoogleAuth({
    keyFile: credPath,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  sheetsClient = google.sheets({ version: 'v4', auth });
  return sheetsClient;
}

/**
 * Añade una fila con los datos del ticket a la hoja configurada.
 * @param {object} ticket - { fecha, comercio, nif, baseImponible, iva, total, confianza?, rawTexto? }
 * @returns {Promise<{ updatedRows: number }>}
 */
export async function appendTicketRow(ticket) {
  const sheets = getSheetsClient();
  const sheetId = config.google.sheetsId;
  const tabName = config.google.tabName;

  const row = [
    ticket.fecha ?? '',
    ticket.comercio ?? '',
    ticket.nif ?? '',
    ticket.baseImponible ?? '',
    ticket.iva ?? '',
    ticket.total ?? '',
    ticket.confianza ?? '',
    ticket.rawTexto ?? '',
    new Date().toISOString(), // columna "Procesado en"
  ];

  await sheets.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range: `'${tabName}'!A:I`,
    valueInputOption: 'USER_ENTERED',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [row] },
  });

  return { updatedRows: 1 };
}

/**
 * Opcional: asegurar que la hoja existe y tiene cabeceras.
 * Ejecutar una vez al desplegar o desde un script de setup.
 */
export async function ensureSheetAndHeaders() {
  const sheets = getSheetsClient();
  const sheetId = config.google.sheetsId;
  const tabName = config.google.tabName;

  const meta = await sheets.spreadsheets.get({ spreadsheetId: sheetId });
  const hasTab = meta.data.sheets?.some((s) => s.properties.title === tabName);
  if (!hasTab) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: sheetId,
      requestBody: {
        requests: [{ addSheet: { properties: { title: tabName } } }],
      },
    });
  }

  const range = `'${tabName}'!A1:I1`;
  const res = await sheets.spreadsheets.values.get({ spreadsheetId: sheetId, range });
  if (!res.data.values || res.data.values.length === 0) {
    await sheets.spreadsheets.values.update({
      spreadsheetId: sheetId,
      range: `'${tabName}'!A1:I1`,
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [['Fecha', 'Comercio', 'NIF', 'Base Imponible', 'IVA', 'Total', 'Confianza', 'Texto crudo', 'Procesado en']],
      },
    });
  }
}
