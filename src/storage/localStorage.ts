/**
 * Persistencia local: AsyncStorage con versionado básico.
 * Carga/guarda players, partidos y entrenos por equipo+temporada.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { keysFor, CONFIG_LISTA_EQUIPOS, CONFIG_FIRST_RUN_DONE, CONFIG_STORAGE_MODE } from './storageKeys';

const LEGACY_LISTA_EQUIPOS = '@config_lista_equipos_v3';

export interface StoredData {
  players: unknown[];
  partidos: unknown[];
  entrenos: unknown[];
  eventosCalendario: unknown[];
}

const CURRENT_DATA_VERSION = 1;

async function getStoredVersion(versionKey: string): Promise<number> {
  try {
    const v = await AsyncStorage.getItem(versionKey);
    return v != null ? parseInt(v, 10) : 0;
  } catch {
    return 0;
  }
}

/**
 * Carga todos los datos del equipo/temporada.
 * Si no hay datos o versión antigua, devuelve vacío (sin migrar por ahora).
 */
export async function loadLocalData(equipo: string, temporada: string): Promise<StoredData> {
  const k = keysFor(equipo, temporada);
  const version = await getStoredVersion(k.version);
  if (version > CURRENT_DATA_VERSION) {
    return { players: [], partidos: [], entrenos: [], eventosCalendario: [] };
  }

  const [playersJson, partidosJson, entrenosJson, eventosJson] = await Promise.all([
    AsyncStorage.getItem(k.players),
    AsyncStorage.getItem(k.partidos),
    AsyncStorage.getItem(k.entrenos),
    AsyncStorage.getItem(k.eventosCalendario),
  ]);

  const parse = (json: string | null): unknown[] => {
    if (json == null) return [];
    try {
      const arr = JSON.parse(json);
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  };

  return {
    players: parse(playersJson),
    partidos: parse(partidosJson),
    entrenos: parse(entrenosJson),
    eventosCalendario: parse(eventosJson),
  };
}

/**
 * Guarda players y escribe versión.
 */
export async function savePlayers(equipo: string, temporada: string, players: unknown[]): Promise<void> {
  const k = keysFor(equipo, temporada);
  await Promise.all([
    AsyncStorage.setItem(k.players, JSON.stringify(players)),
    AsyncStorage.setItem(k.version, String(CURRENT_DATA_VERSION)),
  ]);
}

/**
 * Guarda partidos y actualiza versión.
 */
export async function savePartidos(equipo: string, temporada: string, partidos: unknown[]): Promise<void> {
  const k = keysFor(equipo, temporada);
  await Promise.all([
    AsyncStorage.setItem(k.partidos, JSON.stringify(partidos)),
    AsyncStorage.setItem(k.version, String(CURRENT_DATA_VERSION)),
  ]);
}

/**
 * Guarda entrenos y actualiza versión.
 */
export async function saveEntrenos(equipo: string, temporada: string, entrenos: unknown[]): Promise<void> {
  const k = keysFor(equipo, temporada);
  await Promise.all([
    AsyncStorage.setItem(k.entrenos, JSON.stringify(entrenos)),
    AsyncStorage.setItem(k.version, String(CURRENT_DATA_VERSION)),
  ]);
}

/**
 * Guarda eventos del calendario (creados manualmente al pulsar un día).
 */
export async function saveEventosCalendario(equipo: string, temporada: string, eventos: unknown[]): Promise<void> {
  const k = keysFor(equipo, temporada);
  await Promise.all([
    AsyncStorage.setItem(k.eventosCalendario, JSON.stringify(eventos)),
    AsyncStorage.setItem(k.version, String(CURRENT_DATA_VERSION)),
  ]);
}

/**
 * Comprueba si existe algún dato guardado para este equipo/temporada.
 */
export async function hasLocalData(equipo: string, temporada: string): Promise<boolean> {
  const k = keysFor(equipo, temporada);
  const p = await AsyncStorage.getItem(k.players);
  const pa = await AsyncStorage.getItem(k.partidos);
  const e = await AsyncStorage.getItem(k.entrenos);
  const has = (s: string | null) => s != null && s !== '[]' && s !== 'null';
  return has(p) || has(pa) || has(e);
}

/**
 * Lista de equipos guardada (compatibilidad con SelectorEquipo).
 */
export async function getListaEquipos(): Promise<Array<{ id: number; nombre: string; temporada: string }>> {
  try {
    let json = await AsyncStorage.getItem(CONFIG_LISTA_EQUIPOS);
    if (!json) json = await AsyncStorage.getItem(LEGACY_LISTA_EQUIPOS);
    if (!json) return [{ id: 1, nombre: 'Leganés Amas B', temporada: '2025-26' }];
    const arr = JSON.parse(json);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [{ id: 1, nombre: 'Leganés Amas B', temporada: '2025-26' }];
  }
}

export async function setListaEquipos(lista: Array<{ id: number; nombre: string; temporada: string }>): Promise<void> {
  await AsyncStorage.setItem(CONFIG_LISTA_EQUIPOS, JSON.stringify(lista));
  await AsyncStorage.setItem(LEGACY_LISTA_EQUIPOS, JSON.stringify(lista));
}

export type StorageMode = 'local' | 'cloud' | 'both';

export async function getStorageMode(): Promise<StorageMode> {
  const v = await AsyncStorage.getItem(CONFIG_STORAGE_MODE);
  if (v === 'cloud' || v === 'both') return v;
  return 'local';
}

export async function setStorageMode(mode: StorageMode): Promise<void> {
  await AsyncStorage.setItem(CONFIG_STORAGE_MODE, mode);
}

export async function getFirstRunDone(): Promise<boolean> {
  return (await AsyncStorage.getItem(CONFIG_FIRST_RUN_DONE)) === '1';
}

export async function setFirstRunDone(): Promise<void> {
  await AsyncStorage.setItem(CONFIG_FIRST_RUN_DONE, '1');
}
