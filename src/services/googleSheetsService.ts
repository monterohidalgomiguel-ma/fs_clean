/**
 * Servicio de sincronización con Google Sheets
 * Proporciona funciones para exportar e importar datos de Plantilla, Partidos y Entrenamientos.
 *
 * DÓNDE SE GUARDAN LOS EVENTOS EN EL SHEET:
 * - Hoja "Plantilla": jugadores (id, nombreCompleto, nominal, dorsal, posicion, etc.).
 * - Hoja "Partidos": cada fila = un partido (f, fecha, rival, goles_favor, goles_contra, Ubicion,
 *   Tipo_Competicion, autor_gol1..20, quinteto_gol1..20, minuto_Gol1..20, jugador_1..20, asist_1..20).
 * - Hoja "Entrenamientos": filas por asistencia (Fecha, Jugador, Asistencia, FECHA ENTRENAMIENTO).
 * El libro se identifica por SPREADSHEET_ID; las hojas se crean si no existen (Apps Script).
 */

import { formatDateGlobal } from '../utils/dateFormat';

// ⚠️ CONFIGURACIÓN REQUERIDA: Reemplaza con la URL de tu Google Apps Script
const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxqXizmVuoew3kO1-s1CeAlRJbxW5kqw3Hx0Xw5md3Bty1TfOzLu_8lYw-dBc3qfp5QYg/exec';

// ID del libro de Google Sheets del que importar / al que exportar
const SPREADSHEET_ID = '1hgU1f36TE2WYM8IbeHXVti0qP0HjBDEbUX82axnXZog';

// ID de carpeta de Google Drive para fotos de jugadores
const FOLDER_ID_FOTOS = '1VUPNFNggtYoXAVglFwNfWw8TD1BjmXWt';

// ID de carpeta de Google Drive para actas oficiales de partidos
export const FOLDER_ID_ACTAS = '1kYAmF1v4YgMEooXpmUVFgrnL0rV89-yV';

// ============================================================================
// TIPOS E INTERFACES
// ============================================================================

export interface PlantillaRow {
  id: string;
  nombreCompleto: string;
  nominal: string; // Nombre usado en la app
  fechaNacimiento: string;
  numeroLicencia: string;
  dorsal: string;
  posicion: string;
  edad: string;
  foto: string;
}

// Header import/export: f, fecha, rival, goles_favor, goles_contra, Ubicion, Tipo_Competicion, autor_gol[1-20], quinteto_gol[1-20], minuto_Gol[1-20]
export interface PartidoRow {
  f?: string;
  id?: string;
  fecha: string;
  rival: string;
  goles_favor: string;
  goles_contra: string;
  Ubicion?: string;
  Tipo_Competicion?: string;
  [key: string]: string | undefined;
}

export interface EntrenamientoRow {
  Fecha: string;
  Jugador: string;
  Asistencia: 'AS' | 'AV' | 'NA';
  'FECHA ENTRENAMIENTO': string;
}

// Tipos de datos internos de la app
interface Player {
  id: string;
  // nombre visible en la app (equivale a 'nominal' en la hoja)
  name: string;
  // dorsal / número de camiseta
  number: string;
  role: string;
  posicion: string;
  photo: string | null;
  // campos extendidos para sincronizar con Google Sheets (Plantilla)
  nombreCompleto?: string;
  nominal?: string;
  fechaNacimiento?: string;
  numeroLicencia?: string;
  edad?: string;
}

interface Partido {
  id: string;
  rival: string;
  fecha: string;
  lugar: string;
  tipo: string;
  golesFavor: number;
  golesContra: number;
  convocatoria: Array<{
    id: string;
    name: string;
    role: string;
    estado: string;
    goles: number;
    esCapitan: boolean;
    minutos: string;
  }>;
  acta?: any;
  /** Si existe (cronómetro): autor, minuto, segundo, quintetoEnPista por gol */
  eventosGoles?: Array<{ autor?: string; minuto?: number; segundo?: number; tipo?: string; quintetoEnPista?: string }>;
}

interface Entrenamiento {
  id: number | string;
  fecha: string;
  asistencia: Array<{
    id: string;
    name: string;
    role: string;
    estado: 'AS' | 'AV' | 'NA';
  }>;
}

// ============================================================================
// FUNCIONES DE CONVERSIÓN DE DATOS
// ============================================================================

/**
 * Convierte un array de jugadores a formato de filas para Google Sheets (Plantilla)
 */
function convertPlayersToRows(players: Player[]): PlantillaRow[] {
  return players.map(player => ({
    id: player.id || '',
    // si tenemos nombreCompleto almacenado lo usamos, si no, usamos name
    nombreCompleto: player.nombreCompleto || player.name || '',
    // nominal es el nombre visible en la app; usamos 'nominal' o 'name'
    nominal: player.nominal || player.name || '',
    fechaNacimiento: player.fechaNacimiento || '',
    numeroLicencia: player.numeroLicencia || '',
    dorsal: player.number || '',
    posicion: player.posicion || '',
    edad: player.edad || '',
    foto: player.photo || ''
  }));
}

function formatFechaDDMMYYYY(dateStr: string): string {
  return formatDateGlobal(dateStr);
}

/**
 * Formato minuto:segundo para exportar (si existen minuto y segundo del gol)
 */
function formatMinutoGol(ev: { minuto?: number; segundo?: number }): string {
  const m = ev.minuto ?? 0;
  const s = ev.segundo ?? 0;
  if (m === 0 && s === 0) return '';
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/**
 * Convierte un array de partidos a formato de filas para Google Sheets.
 * Si se pasa players (plantilla en orden), desde la col 68 se exporta una columna por jugador (nombre en cabecera, valor AS/AV/NA).
 */
function convertPartidosToRows(partidos: Partido[], players?: Player[]): (PartidoRow & { playerAsist?: string[] })[] {
  return partidos.map(partido => {
    const quintetoBase = partido.convocatoria.filter(c => c.estado === 'AS').map(c => c.name).join(', ');
    let goles: Array<{ autor: string; quinteto: string; minuto: string }>;

    const eventosFavor = (partido.eventosGoles || []).filter((ev: any) => ev.tipo === 'FAVOR').slice(0, 20);
    if (eventosFavor.length > 0) {
      goles = eventosFavor.map((ev: any) => ({
        autor: ev.autor || '',
        quinteto: ev.quintetoEnPista || '',
        minuto: formatMinutoGol(ev),
      }));
    } else {
      goles = partido.convocatoria
        .filter(p => (p.goles || 0) > 0)
        .flatMap(p => Array((p.goles || 0)).fill({ autor: p.name, quinteto: '', minuto: '' }))
        .slice(0, 20);
    }

    const row: PartidoRow & { playerAsist?: string[] } = {
      f: partido.id || '',
      id: partido.id || '',
      fecha: formatFechaDDMMYYYY(partido.fecha || '') || partido.fecha || '',
      rival: partido.rival || '',
      goles_favor: partido.golesFavor?.toString() || '0',
      goles_contra: partido.golesContra?.toString() || '0',
      Ubicion: partido.lugar || 'LOCAL',
      Tipo_Competicion: partido.tipo || 'LIGA',
    };

    for (let i = 1; i <= 20; i++) {
      const g = goles[i - 1];
      (row as any)[`autor_gol${i}`] = g?.autor || '';
      (row as any)[`quinteto_gol${i}`] = g?.quinteto || quintetoBase;
      (row as any)[`minuto_Gol${i}`] = g?.minuto || '';
    }

    if (players && players.length > 0) {
      const conv = partido.convocatoria || [];
      row.playerAsist = players.map(p => {
        const c = conv.find(c => c.id === p.id || (c.name || '').trim() === (p.nominal || p.name || '').trim());
        return (c?.estado && (c.estado === 'AV' || c.estado === 'NA')) ? c.estado : (c ? 'AS' : '');
      });
    } else {
      const conv = partido.convocatoria || [];
      for (let i = 1; i <= 20; i++) {
        const c = conv[i - 1];
        (row as any)[`jugador_${i}`] = c?.name || '';
        (row as any)[`asist_${i}`] = c?.estado || '';
      }
    }

    return row;
  });
}

/**
 * Convierte un array de entrenamientos a formato de filas para Google Sheets
 */
function convertEntrenamientosToRows(entrenamientos: Entrenamiento[]): EntrenamientoRow[] {
  const rows: EntrenamientoRow[] = [];
  
  entrenamientos.forEach(entreno => {
    entreno.asistencia.forEach(asistente => {
      rows.push({
        Fecha: entreno.fecha,
        Jugador: asistente.name,
        Asistencia: asistente.estado,
        'FECHA ENTRENAMIENTO': entreno.fecha
      });
    });
  });

  return rows;
}

/**
 * Convierte filas de Google Sheets a formato de jugadores de la app
 */
function convertRowsToPlayers(rows: PlantillaRow[]): Player[] {
  return rows.map(row => ({
    id: row.id || Date.now().toString() + Math.random().toString(36).substr(2, 9),
    // en la app usamos 'name' como nominal (nombre visible)
    name: row.nominal || row.nombreCompleto || '',
    number: row.dorsal || '',
    role: 'Jugador', // Por defecto, se puede ajustar según necesidad
    posicion: row.posicion || 'Ala',
    photo: row.foto || null,
    nombreCompleto: row.nombreCompleto || '',
    nominal: row.nominal || row.nombreCompleto || '',
    fechaNacimiento: row.fechaNacimiento || '',
    numeroLicencia: row.numeroLicencia || '',
    edad: row.edad || ''
  }));
}

/**
 * Convierte filas de Google Sheets a formato de partidos de la app
 * Header: f, fecha, rival, goles_favor, goles_contra, Ubicion, Tipo_Competicion, autor_gol[1-20], quinteto_gol[1-20], minuto_Gol[1-20]
 * Mapea los 20 slots de goles sin pérdida de datos
 */
function convertRowsToPartidos(rows: PartidoRow[], players: Player[]): Partido[] {
  if (!Array.isArray(rows)) return [];
  return rows.filter((row): row is PartidoRow => row != null && typeof row === 'object').map(row => {
    let convocatoria: Array<{ id: string; name: string; role: string; estado: string; goles: number; esCapitan: boolean; minutos: string }> = [];

    // Si hay columnas jugador_1..asist_1 rellenadas, usarlas para convocatoria (con asistencia AS/AV/NA)
    const hasAsistencia = Array.from({ length: 20 }, (_, i) => (row as any)[`jugador_${i + 1}`]).some((v: string) => (v || '').trim() !== '');
    if (hasAsistencia) {
      for (let i = 1; i <= 20; i++) {
        const nombre = String((row as any)[`jugador_${i}`] || '').trim();
        if (!nombre) continue;
        const estado = String((row as any)[`asist_${i}`] || 'AS').trim().toUpperCase();
        const asistVal = (estado === 'AV' || estado === 'NA') ? estado : 'AS';
        const player = players.find(p => (p.nominal || p.name || p.nombreCompleto || '').trim() === nombre);
        if (player) {
          convocatoria.push({
            id: player.id,
            name: player.nominal || player.name,
            role: player.role,
            estado: asistVal,
            goles: 0,
            esCapitan: false,
            minutos: '0:00'
          });
        } else {
          convocatoria.push({
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            name: nombre,
            role: 'Jugador',
            estado: asistVal,
            goles: 0,
            esCapitan: false,
            minutos: '0:00'
          });
        }
      }
    }

    // Si no había columnas de asistencia, reconstruir convocatoria desde autor_gol y quinteto_gol
    if (convocatoria.length === 0) {
      const nombresUsados = new Set<string>();
      for (let i = 1; i <= 20; i++) {
        const autor = String((row as any)[`autor_gol${i}`] || '').trim();
        if (autor) nombresUsados.add(autor);
        const quinteto = String((row as any)[`quinteto_gol${i}`] || '');
        quinteto.split(',').forEach((n: string) => { const t = n.trim(); if (t) nombresUsados.add(t); });
      }
      nombresUsados.forEach(nombre => {
        const player = players.find(p => (p.nominal || p.name || p.nombreCompleto || '').trim() === nombre);
        if (player) {
          convocatoria.push({ id: player.id, name: player.nominal || player.name, role: player.role, estado: 'AS', goles: 0, esCapitan: false, minutos: '0:00' });
        } else {
          convocatoria.push({ id: Date.now().toString() + Math.random().toString(36).substr(2, 9), name: nombre, role: 'Jugador', estado: 'AS', goles: 0, esCapitan: false, minutos: '0:00' });
        }
      });
      if (convocatoria.length === 0) {
        convocatoria = players.map(p => ({ id: p.id, name: p.nominal || p.name, role: p.role, estado: 'AS', goles: 0, esCapitan: false, minutos: '0:00' }));
      }
    }

    // Normalizar nombre para comparar (trim + minúsculas) y buscar en convocatoria
    const norm = (s: string) => String(s || '').trim().toLowerCase();
    const findConvocadoByName = (autorName: string) =>
      convocatoria.find(c => norm(c.name) === norm(autorName));

    // Asegurar que todo autor que marca gol esté en convocatoria (añadir si falta)
    for (let i = 1; i <= 20; i++) {
      const autor = String((row as any)[`autor_gol${i}`] || '').trim();
      if (!autor) continue;
      if (!findConvocadoByName(autor)) {
        const player = players.find(p => norm(p.nominal || p.name || p.nombreCompleto || '') === norm(autor));
        convocatoria.push({
          id: player?.id ?? (Date.now().toString() + Math.random().toString(36).substr(2, 9)),
          name: player ? (player.nominal || player.name) : autor,
          role: player?.role ?? 'Jugador',
          estado: 'AS',
          goles: 0,
          esCapitan: false,
          minutos: '0:00',
        });
      }
    }

    // Contar goles por autor: autor_gol1..20
    const golesPorId: { [id: string]: number } = {};
    for (let i = 1; i <= 20; i++) {
      const autor = String((row as any)[`autor_gol${i}`] || '').trim();
      if (!autor) continue;
      const conv = findConvocadoByName(autor);
      if (conv) {
        golesPorId[conv.id] = (golesPorId[conv.id] || 0) + 1;
      }
    }

    convocatoria.forEach(conv => {
      if (golesPorId[conv.id]) conv.goles = golesPorId[conv.id];
    });

    const lugar = (row.Ubicion || row.lugar || 'LOCAL').toString().toUpperCase();
    const tipo = (row.Tipo_Competicion || row.tipo || 'LIGA').toString().toUpperCase();

    return {
      id: (row.f || row.id || Date.now().toString()) + Math.random().toString(36).substr(2, 5),
      rival: row.rival || '',
      fecha: row.fecha || '',
      lugar: lugar === 'VISITANTE' ? 'VISITANTE' : 'LOCAL',
      tipo: ['LIGA', 'COPA', 'AMISTOSO', 'OTRO'].includes(tipo) ? tipo : 'LIGA',
      golesFavor: parseInt(row.goles_favor) || 0,
      golesContra: parseInt(row.goles_contra) || 0,
      convocatoria
    };
  });
}

/**
 * Convierte filas de Google Sheets a formato de entrenamientos de la app
 * Mapea correctamente AS, AV, NA al estado de asistencia
 */
function convertRowsToEntrenamientos(rows: any[], players: Player[] = []): Entrenamiento[] {
  const entrenamientosMap: { [fecha: string]: Entrenamiento } = {};

  rows.forEach(row => {
    const fechaKey = row['FECHA ENTRENAMIENTO'] || row.Fecha || row.fecha;
    if (!fechaKey) return;

    const jugadorName = String(row.Jugador || row.nombre || row.name || '').trim();
    if (!jugadorName) return;

    // Columna de asistencia: buscar por nombre flexible
    const colAsistencia = Object.keys(row).find(
      k => k.toLowerCase().includes('asistencia')
    ) || Object.keys(row).find(
      k => k.toLowerCase() === 'as' || k.toLowerCase() === 'av' || k.toLowerCase() === 'na'
    ) || (Object.keys(row).length > 2 ? Object.keys(row)[2] : null);

    let estado: 'AS' | 'AV' | 'NA' = 'NA';
    const rawVal = colAsistencia ? String(row[colAsistencia] || '').trim().toUpperCase() : '';
    if (rawVal === 'AS') estado = 'AS';
    else if (rawVal === 'AV') estado = 'AV';
    else if (rawVal === 'NA') estado = 'NA';

    if (!entrenamientosMap[fechaKey]) {
      entrenamientosMap[fechaKey] = {
        id: fechaKey,
        fecha: fechaKey,
        asistencia: []
      };
    }

    const player = players.find(
      p => (p.nominal || p.name || p.nombreCompleto || '').trim() === jugadorName
    );

    entrenamientosMap[fechaKey].asistencia.push({
      id: player?.id || jugadorName,
      name: jugadorName,
      role: player?.role || 'Jugador',
      estado
    });
  });

  return Object.values(entrenamientosMap);
}

// ============================================================================
// FUNCIONES DE EXPORTACIÓN
// ============================================================================

/**
 * Exporta la plantilla de jugadores a Google Sheets
 */
export async function exportPlantilla(players: Player[]): Promise<{ success: boolean; message: string }> {
  try {
    if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL === 'TU_URL_DE_GOOGLE_APPS_SCRIPT_AQUI') {
      return { success: false, message: 'Por favor configura GOOGLE_SCRIPT_URL en googleSheetsService.ts' };
    }

    const rows = convertPlayersToRows(players);
    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'exportPlantilla',
        spreadsheetId: SPREADSHEET_ID,
        data: rows
      })
    });

    const result = await response.json();
    return result.success 
      ? { success: true, message: 'Plantilla exportada correctamente' }
      : { success: false, message: result.message || 'Error al exportar plantilla' };
  } catch (error) {
    return { success: false, message: `Error de conexión: ${error.message}` };
  }
}

/**
 * Exporta los partidos a Google Sheets.
 * Si se pasa players (plantilla en orden), la columna 68 en adelante será una por jugador (incl. staff) con AS/AV/NA.
 */
export async function exportPartidos(partidos: Partido[], players?: Player[]): Promise<{ success: boolean; message: string }> {
  try {
    if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL === 'TU_URL_DE_GOOGLE_APPS_SCRIPT_AQUI') {
      return { success: false, message: 'Por favor configura GOOGLE_SCRIPT_URL en googleSheetsService.ts' };
    }

    const rows = convertPartidosToRows(partidos, players);
    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'exportPartidos',
        spreadsheetId: SPREADSHEET_ID,
        data: rows,
        players: players ? players.map(p => ({ id: p.id, name: p.name, nominal: p.nominal })) : undefined
      })
    });

    const result = await response.json();
    return result.success 
      ? { success: true, message: result.message || 'Partidos exportados correctamente' }
      : { success: false, message: result.message || 'Error al exportar partidos' };
  } catch (error) {
    return { success: false, message: `Error de conexión: ${(error as Error).message}` };
  }
}

/**
 * Exporta solo los partidos que aún no están en el Sheet (evita duplicados).
 * Compara por id o por combinación fecha + rival. Maneja errores de red.
 */
export async function exportPartidosSoloNuevos(
  partidos: Partido[],
  players: Player[] = []
): Promise<{ success: boolean; message: string; exportedCount?: number }> {
  try {
    const existing = await importPartidos(players);
    if (!existing.success || !existing.data) {
      return { success: false, message: existing.message || 'No se pudo leer el Sheet' };
    }
    const existingKeys = new Set<string>();
    existing.data.forEach((p: Partido) => {
      if (p.id) existingKeys.add(String(p.id));
      const key = `${(p.fecha || '').trim()}_${(p.rival || '').trim()}`;
      if (key !== '_') existingKeys.add(key);
    });
    const nuevos = partidos.filter((p: Partido) => {
      if (p.id && existingKeys.has(String(p.id))) return false;
      const key = `${(p.fecha || '').trim()}_${(p.rival || '').trim()}`;
      return key === '_' || !existingKeys.has(key);
    });
    if (nuevos.length === 0) {
      return { success: true, message: 'No hay partidos nuevos para exportar.', exportedCount: 0 };
    }
    const rows = convertPartidosToRows(nuevos, players);
    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'exportPartidos',
        spreadsheetId: SPREADSHEET_ID,
        data: rows,
        appendOnly: true,
        players: players.length ? players.map(p => ({ id: p.id, name: p.name, nominal: p.nominal })) : undefined
      })
    });
    const result = await response.json();
    if (result.success) {
      return { success: true, message: result.message || `Exportados ${nuevos.length} partido(s) nuevo(s).`, exportedCount: nuevos.length };
    }
    return { success: false, message: result.message || 'Error al exportar' };
  } catch (error) {
    return { success: false, message: `Error de red: ${(error as Error).message}` };
  }
}

/**
 * Exporta los entrenamientos a Google Sheets
 */
export async function exportEntrenamientos(entrenamientos: Entrenamiento[]): Promise<{ success: boolean; message: string }> {
  try {
    if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL === 'TU_URL_DE_GOOGLE_APPS_SCRIPT_AQUI') {
      return { success: false, message: 'Por favor configura GOOGLE_SCRIPT_URL en googleSheetsService.ts' };
    }

    const rows = convertEntrenamientosToRows(entrenamientos);
    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'exportEntrenamientos',
        spreadsheetId: SPREADSHEET_ID,
        data: rows
      })
    });

    const result = await response.json();
    return result.success 
      ? { success: true, message: 'Entrenamientos exportados correctamente' }
      : { success: false, message: result.message || 'Error al exportar entrenamientos' };
  } catch (error) {
    return { success: false, message: `Error de conexión: ${(error as Error).message}` };
  }
}

/**
 * Exporta solo las sesiones de entrenamiento que no están ya en el Sheet (por fecha).
 * Evita duplicados y maneja errores de red.
 */
export async function exportEntrenamientosSoloNuevos(
  entrenamientos: Entrenamiento[],
  players: Player[] = []
): Promise<{ success: boolean; message: string; exportedCount?: number }> {
  try {
    const existing = await importEntrenamientos(players);
    if (!existing.success || !existing.data) {
      return { success: false, message: existing.message || 'No se pudo leer el Sheet' };
    }
    const existingFechas = new Set<string>();
    existing.data.forEach((e: Entrenamiento) => existingFechas.add(String(e.fecha || '').trim()));
    const nuevos = entrenamientos.filter((e: Entrenamiento) => !existingFechas.has(String(e.fecha || '').trim()));
    if (nuevos.length === 0) {
      return { success: true, message: 'No hay entrenamientos nuevos para exportar.', exportedCount: 0 };
    }
    const rows = convertEntrenamientosToRows(nuevos);
    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'exportEntrenamientos',
        spreadsheetId: SPREADSHEET_ID,
        data: rows,
        appendOnly: true
      })
    });
    const result = await response.json();
    if (result.success) {
      return { success: true, message: result.message || `Exportadas ${nuevos.length} sesión(es) nueva(s).`, exportedCount: nuevos.length };
    }
    return { success: false, message: result.message || 'Error al exportar' };
  } catch (error) {
    return { success: false, message: `Error de red: ${(error as Error).message}` };
  }
}

// ============================================================================
// FUNCIONES DE IMPORTACIÓN
// ============================================================================

/**
 * Importa la plantilla desde Google Sheets
 */
export async function importPlantilla(): Promise<{ success: boolean; data?: Player[]; message: string }> {
  try {
    if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL === 'TU_URL_DE_GOOGLE_APPS_SCRIPT_AQUI') {
      return { success: false, message: 'Por favor configura GOOGLE_SCRIPT_URL en googleSheetsService.ts' };
    }

    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'importPlantilla',
        spreadsheetId: SPREADSHEET_ID
      })
    });

    const result = await response.json();
    if (result.success && result.data) {
      const players = convertRowsToPlayers(result.data);
      return { success: true, data: players, message: 'Plantilla importada correctamente' };
    }
    return { success: false, message: result.message || 'Error al importar plantilla' };
  } catch (error) {
    return { success: false, message: `Error de conexión: ${error.message}` };
  }
}

const FETCH_TIMEOUT_MS = 20000;

/**
 * Importa los partidos desde Google Sheets.
 * Acepta plantilla vacía; la convocatoria se rellenará desde la hoja o quedará vacía.
 */
export async function importPartidos(players: Player[] = []): Promise<{ success: boolean; data?: Partido[]; message: string }> {
  try {
    if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL === 'TU_URL_DE_GOOGLE_APPS_SCRIPT_AQUI') {
      return { success: false, message: 'Por favor configura GOOGLE_SCRIPT_URL en googleSheetsService.ts' };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'importPartidos',
        spreadsheetId: SPREADSHEET_ID,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return { success: false, message: `Error de red: ${response.status} ${response.statusText}` };
    }

    let result: { success?: boolean; data?: unknown; message?: string };
    try {
      const text = await response.text();
      result = text ? JSON.parse(text) : {};
    } catch {
      return { success: false, message: 'Respuesta del servidor no es JSON válido' };
    }

    if (result.success) {
      const rawData = result.data;
      if (!Array.isArray(rawData)) {
        return { success: true, data: [], message: 'No hay partidos para importar' };
      }
      try {
        const partidos = convertRowsToPartidos(rawData as PartidoRow[], players);
        return { success: true, data: partidos, message: 'Partidos importados correctamente' };
      } catch (convertError) {
        return { success: false, message: convertError instanceof Error ? convertError.message : 'Error al transformar datos' };
      }
    }
    return { success: false, message: result.message || 'Error al importar partidos' };
  } catch (error) {
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        return { success: false, message: 'Tiempo de espera agotado. Comprueba la conexión.' };
      }
      return { success: false, message: `Error de conexión: ${error.message}` };
    }
    return { success: false, message: 'Error de conexión' };
  }
}

/**
 * Importa los entrenamientos desde Google Sheets
 * @param players Lista de jugadores para mapear nombres a IDs (requerido para AS/AV/NA correcto)
 */
export async function importEntrenamientos(players: Player[] = []): Promise<{ success: boolean; data?: Entrenamiento[]; message: string }> {
  try {
    if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL === 'TU_URL_DE_GOOGLE_APPS_SCRIPT_AQUI') {
      return { success: false, message: 'Por favor configura GOOGLE_SCRIPT_URL en googleSheetsService.ts' };
    }

    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'importEntrenamientos',
        spreadsheetId: SPREADSHEET_ID
      })
    });

    const result = await response.json();
    if (result.success && result.data) {
      const entrenamientos = convertRowsToEntrenamientos(result.data, players);
      return { success: true, data: entrenamientos, message: 'Entrenamientos importados correctamente' };
    }
    return { success: false, message: result.message || 'Error al importar entrenamientos' };
  } catch (error) {
    return { success: false, message: `Error de conexión: ${error.message}` };
  }
}

// ============================================================================
// FUNCIONES DE GENERACIÓN DE INFORMES
// ============================================================================

/**
 * Genera un informe completo de un partido específico
 * Incluye cronómetro, goles, autores y quinteto en pista
 */
export async function getMatchReport(partidoId: string): Promise<{ success: boolean; report?: string; message: string }> {
  try {
    if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL === 'TU_URL_DE_GOOGLE_APPS_SCRIPT_AQUI') {
      return { success: false, message: 'Por favor configura GOOGLE_SCRIPT_URL en googleSheetsService.ts' };
    }

    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'generateMatchReport',
        partidoId: partidoId
      })
    });

    const result = await response.json();
    if (result.success && result.report) {
      return { success: true, report: result.report, message: 'Informe generado correctamente' };
    }
    return { success: false, message: result.message || 'Error al generar informe' };
  } catch (error) {
    return { success: false, message: `Error de conexión: ${error.message}` };
  }
}

/**
 * Exporta un informe de partido a Google Drive
 */
export async function exportReportToDrive(partidoId: string): Promise<{ success: boolean; url?: string; message: string }> {
  try {
    if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL === 'TU_URL_DE_GOOGLE_APPS_SCRIPT_AQUI') {
      return { success: false, message: 'Por favor configura GOOGLE_SCRIPT_URL en googleSheetsService.ts' };
    }

    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'exportReportToDrive',
        partidoId: partidoId
      })
    });

    const result = await response.json();
    if (result.success) {
      return { success: true, url: result.url, message: 'Informe exportado a Drive correctamente' };
    }
    return { success: false, message: result.message || 'Error al exportar informe' };
  } catch (error) {
    return { success: false, message: `Error de conexión: ${error.message}` };
  }
}

/**
 * Sube una foto de jugador a Google Drive
 * Usa carpeta 1VUPNFNggtYoXAVglFwNfWw8TD1BjmXWt
 * Nombra el archivo con el nombre del jugador y sustituye si ya existe
 */
export async function uploadPhotoToDrive(
  base64Data: string,
  playerName: string
): Promise<{ success: boolean; url?: string; message: string }> {
  try {
    if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL === 'TU_URL_DE_GOOGLE_APPS_SCRIPT_AQUI') {
      return { success: false, message: 'Por favor configura GOOGLE_SCRIPT_URL' };
    }

    const fileName = (playerName || 'jugador').replace(/[^a-zA-Z0-9\s-_]/g, '').trim() || 'jugador';

    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'uploadPhotoToDrive',
        folderId: FOLDER_ID_FOTOS,
        fileName: fileName + '.jpg',
        base64Data: base64Data
      })
    });

    const result = await response.json();
    if (result.success && result.url) {
      return { success: true, url: result.url, message: 'Foto subida correctamente' };
    }
    return { success: false, message: result.message || 'Error al subir foto' };
  } catch (error) {
    return { success: false, message: `Error: ${(error as Error).message}` };
  }
}

/**
 * Sube un acta oficial de partido (PDF o imagen) a Google Drive
 * Carpeta: 1kYAmF1v4YgMEooXpmUVFgrnL0rV89-yV
 * Nombre: [Fecha] [Rival] (ej: 20-02-2025 Atletico Madrid)
 * Sustituye archivo si ya existe con el mismo nombre
 */
export async function uploadActaToDrive(
  base64Data: string,
  fileName: string,
  mimeType: 'image/jpeg' | 'image/png' | 'application/pdf'
): Promise<{ success: boolean; url?: string; message: string }> {
  try {
    if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL === 'TU_URL_DE_GOOGLE_APPS_SCRIPT_AQUI') {
      return { success: false, message: 'Por favor configura GOOGLE_SCRIPT_URL' };
    }

    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'uploadActaToDrive',
        folderId: FOLDER_ID_ACTAS,
        fileName,
        base64Data,
        mimeType
      })
    });

    const result = await response.json();
    if (result.success && result.url) {
      return { success: true, url: result.url, message: 'Acta subida a Drive correctamente' };
    }
    return { success: false, message: result.message || 'Error al subir acta' };
  } catch (error) {
    return { success: false, message: `Error: ${(error as Error).message}` };
  }
}
