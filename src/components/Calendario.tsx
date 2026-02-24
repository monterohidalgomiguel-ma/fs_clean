import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Share,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome } from '@expo/vector-icons';
import * as Calendar from 'expo-calendar';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { importPartidos } from '../services/googleSheetsService';

// -----------------------------------------------------------------------------
// TIPOS
// -----------------------------------------------------------------------------

export type ViewMode = 'calendar' | 'list';

export interface MatchItem {
  id: string;
  rival: string;
  fecha: string;
  hora: string;
  lugar: string;
  tipo: string;
  golesFavor: number;
  golesContra: number;
  estado: 'pendiente' | 'jugado';
  /** true si es un evento creado manualmente en el calendario (pulsando el día) */
  isEvento?: boolean;
  /** Notas del evento (solo para eventos manuales); se incluye al exportar/compartir */
  notas?: string;
}

/** Evento guardado al pulsar un día y grabar en el calendario (persistido en memoria del móvil) */
export interface EventoCalendarioStored {
  id: string;
  title: string;
  dateKey: string;
  horaInicio: string;
  horaFin: string;
  ubicacion: string;
  notas: string;
}

interface PlayerBasic {
  id: string;
  name: string;
  nominal?: string;
  nombreCompleto?: string;
  role?: string;
}

interface PartidoFromApp {
  id?: string;
  rival?: string;
  fecha?: string;
  lugar?: string;
  tipo?: string;
  golesFavor?: number;
  golesContra?: number;
  convocatoria?: unknown[];
}

interface CalendarioProps {
  partidos: PartidoFromApp[];
  setPartidos?: (partidos: PartidoFromApp[]) => void;
  eventosCalendario?: EventoCalendarioStored[];
  setEventosCalendario?: (eventos: EventoCalendarioStored[]) => void;
  players?: PlayerBasic[];
  onBack: () => void;
  onVerPartido?: (id: string) => void;
  onVerEntreno?: (id: string) => void;
}

// -----------------------------------------------------------------------------
// UTILIDADES
// -----------------------------------------------------------------------------

const DATE_SEP = /[/-]/;
const defaultDate = (): string => new Date().toISOString().slice(0, 10);

function parseDateKey(raw: string | undefined): string {
  if (!raw || typeof raw !== 'string') return defaultDate();
  const s = raw.trim();
  if (s.includes('/')) {
    const [d, m, y] = s.split('/');
    if (y && m && d) return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  if (s.includes('-')) return s.split('T')[0] || defaultDate();
  return defaultDate();
}

function formatDateLabel(key: string): string {
  const [y, m, d] = key.split('-');
  if (d && m && y) return `${d}/${m}/${y}`;
  return key;
}

function extractHora(fechaStr: string | undefined): string {
  if (!fechaStr || typeof fechaStr !== 'string') return '--';
  if (fechaStr.includes('T')) {
    const t = fechaStr.split('T')[1];
    if (t) return t.slice(0, 5);
  }
  return '--';
}

function normalizeToMatch(p: PartidoFromApp): MatchItem {
  const fecha = p.fecha || '';
  const golesFavor = Number(p.golesFavor) || 0;
  const golesContra = Number(p.golesContra) || 0;
  const hasResult = fecha && (golesFavor > 0 || golesContra > 0 || fecha.length < 11);
  const estado: 'pendiente' | 'jugado' = hasResult ? 'jugado' : 'pendiente';
  return {
    id: String(p.id ?? ''),
    rival: String(p.rival ?? '—'),
    fecha: fecha,
    hora: extractHora(fecha),
    lugar: String(p.lugar ?? 'LOCAL').toUpperCase(),
    tipo: String(p.tipo ?? 'LIGA'),
    golesFavor,
    golesContra,
    estado,
  };
}

function isValidPartidoRow(x: unknown): x is PartidoFromApp {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return typeof (o.rival ?? o.fecha) === 'string';
}

// -----------------------------------------------------------------------------
// HOOK: PARTIDOS NORMALIZADOS + SYNC
// -----------------------------------------------------------------------------

function eventoToMatch(ev: EventoCalendarioStored): MatchItem {
  return {
    id: ev.id.startsWith('ev_') ? ev.id : `ev_${ev.id}`,
    rival: ev.title || 'Evento',
    fecha: ev.dateKey,
    hora: ev.horaInicio || '--',
    lugar: (ev.ubicacion || '—').toUpperCase(),
    tipo: 'Evento',
    golesFavor: 0,
    golesContra: 0,
    estado: 'pendiente',
    isEvento: true,
    notas: ev.notas || undefined,
  };
}

function useMatches(
  partidos: PartidoFromApp[],
  setPartidos: CalendarioProps['setPartidos'],
  players: PlayerBasic[] = [],
  eventosCalendario: EventoCalendarioStored[] = []
) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matches = useMemo(() => {
    const fromPartidos = !Array.isArray(partidos) ? [] : partidos
      .filter((p) => p && (p.rival != null || p.fecha != null))
      .map(normalizeToMatch);
    const fromEventos = Array.isArray(eventosCalendario)
      ? eventosCalendario.map(eventoToMatch)
      : [];
    return [...fromPartidos, ...fromEventos]
      .sort((a, b) => parseDateKey(b.fecha).localeCompare(parseDateKey(a.fecha)));
  }, [partidos, eventosCalendario]);

  const syncFromSheets = useCallback(async () => {
    if (!setPartidos) {
      setError('No se puede guardar los partidos importados.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const playerList = Array.isArray(players) ? players : [];
      const result = await importPartidos(playerList as Parameters<typeof importPartidos>[0]);
      if (!result.success) {
        setError(result.message || 'Error al importar');
        return;
      }
      const data = result.data;
      if (!Array.isArray(data)) {
        setPartidos([]);
        return;
      }
      const valid = data.filter(isValidPartidoRow);
      setPartidos(valid);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error de conexión';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [setPartidos, players]);

  return { matches, loading, error, syncFromSheets };
}

// -----------------------------------------------------------------------------
// HOOK: COMPARTIR PARTIDO
// -----------------------------------------------------------------------------

function useShareMatch() {
  return useCallback((match: MatchItem) => {
    const title = match.isEvento ? 'Evento' : 'Partido';
    const lines = [
      match.isEvento ? '📅 Evento' : '⚽ Partido',
      match.isEvento ? `📌 ${match.rival}` : `🆚 Rival: ${match.rival}`,
      `📅 Fecha: ${formatDateLabel(parseDateKey(match.fecha))}`,
      `🕒 Hora: ${match.hora}`,
      `📍 Lugar: ${match.lugar}`,
    ];
    if (match.isEvento && match.notas && match.notas.trim()) {
      lines.push(`📝 Notas: ${match.notas.trim()}`);
    }
    Share.share({ message: lines.join('\n'), title }).catch(() => {});
  }, []);
}

// -----------------------------------------------------------------------------
// HOOK: AÑADIR AL CALENDARIO DEL DISPOSITIVO (desde datos del diálogo)
// -----------------------------------------------------------------------------

export interface EventFormData {
  title: string;
  dateKey: string;
  horaInicio: string;
  horaFin: string;
  ubicacion: string;
  notas: string;
}

function parseTimeToMinutes(t: string): number {
  const s = (t || '10:00').trim();
  const [h, m] = s.split(':').map((x) => parseInt(x, 10) || 0);
  return h * 60 + m;
}

function useDeviceCalendar() {
  const createEventFromForm = useCallback(async (form: EventFormData): Promise<boolean> => {
    try {
      const { status } = await Calendar.requestCalendarPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permiso denegado', 'Se necesita acceso al calendario.');
        return false;
      }
      const calendars = await Calendar.getCalendarsAsync();
      const writable = calendars.find((c) => c.allowsModifications);
      const defaultCal = (writable ?? calendars[0])?.id ?? null;
      if (!defaultCal) {
        Alert.alert('Aviso', 'No hay calendario disponible.');
        return false;
      }
      const key = form.dateKey || parseDateKey(form.dateKey);
      if (!key) return false;
      const [y, m, d] = key.split('-').map(Number);
      const startM = parseTimeToMinutes(form.horaInicio);
      const endM = parseTimeToMinutes(form.horaFin);
      const start = new Date(y, (m || 1) - 1, d || 1, Math.floor(startM / 60), startM % 60, 0);
      const endMinutes = endM <= startM ? startM + 90 : endM;
      const end = new Date(y, (m || 1) - 1, d || 1, Math.floor(endMinutes / 60), endMinutes % 60, 0);
      await Calendar.createEventAsync(defaultCal, {
        title: form.title.trim() || 'Partido',
        startDate: start,
        endDate: end,
        location: form.ubicacion.trim() || undefined,
        notes: form.notas.trim() || undefined,
      });
      Alert.alert('Listo', 'Evento guardado en el calendario del dispositivo.');
      return true;
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'No se pudo crear el evento.');
      return false;
    }
  }, []);
  return { createEventFromForm };
}

// -----------------------------------------------------------------------------
// COMPONENTES
// -----------------------------------------------------------------------------

const WEEK_DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function ViewToggle({ mode, onModeChange }: { mode: ViewMode; onModeChange: (m: ViewMode) => void }) {
  return (
    <View style={styles.viewToggle}>
      <TouchableOpacity
        style={[styles.toggleBtn, mode === 'calendar' && styles.toggleBtnActive]}
        onPress={() => onModeChange('calendar')}
      >
        <FontAwesome name="calendar" size={16} color={mode === 'calendar' ? '#001A33' : '#FFF'} />
        <Text style={[styles.toggleTxt, mode === 'calendar' && styles.toggleTxtActive]}> Calendario</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.toggleBtn, mode === 'list' && styles.toggleBtnActive]}
        onPress={() => onModeChange('list')}
      >
        <FontAwesome name="list" size={16} color={mode === 'list' ? '#001A33' : '#FFF'} />
        <Text style={[styles.toggleTxt, mode === 'list' && styles.toggleTxtActive]}> Lista</Text>
      </TouchableOpacity>
    </View>
  );
}

function MatchCard({
  match,
  onShare,
  onAddToCalendar,
  onPress,
  onDeleteEvent,
  onEditEvent,
}: {
  match: MatchItem;
  onShare: (m: MatchItem) => void;
  onAddToCalendar: (m: MatchItem) => void;
  onPress?: (id: string) => void;
  onDeleteEvent?: (id: string) => void;
  onEditEvent?: (m: MatchItem) => void;
}) {
  const resultado =
    match.estado === 'jugado' ? `${match.golesFavor}-${match.golesContra}` : '—';

  const handleDeleteEvent = () => {
    if (!match.isEvento || !onDeleteEvent) return;
    Alert.alert(
      'Eliminar evento',
      `¿Eliminar "${match.rival}" del calendario?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: () => onDeleteEvent(match.id) },
      ]
    );
  };

  return (
    <TouchableOpacity
      style={[styles.matchCard, match.estado === 'jugado' && styles.matchCardJugado]}
      onPress={() => onPress?.(match.id)}
      activeOpacity={0.8}
    >
      <View style={styles.matchCardHeader}>
        <Text style={styles.matchRival}>{match.isEvento ? match.rival : `vs ${match.rival}`}</Text>
        <View style={[styles.badge, match.isEvento ? styles.badgeEvento : match.estado === 'jugado' ? styles.badgeJugado : styles.badgePendiente]}>
          <Text style={styles.badgeTxt}>{match.isEvento ? 'Evento' : match.estado === 'jugado' ? 'Jugado' : 'Pendiente'}</Text>
        </View>
      </View>
      <View style={styles.matchCardRow}>
        <FontAwesome name="calendar-o" size={12} color="#888" />
        <Text style={styles.matchMeta}>{formatDateLabel(parseDateKey(match.fecha))}</Text>
      </View>
      <View style={styles.matchCardRow}>
        <FontAwesome name="clock-o" size={12} color="#888" />
        <Text style={styles.matchMeta}>{match.hora}</Text>
      </View>
      <View style={styles.matchCardRow}>
        <FontAwesome name="map-marker" size={12} color="#888" />
        <Text style={styles.matchMeta}>{match.lugar}</Text>
      </View>
      {match.estado === 'jugado' && !match.isEvento && (
        <View style={styles.matchCardRow}>
          <Text style={styles.matchResultado}>Resultado: {resultado}</Text>
        </View>
      )}
      <View style={styles.matchCardActions}>
        <TouchableOpacity style={styles.matchActionBtn} onPress={() => onShare(match)}>
          <FontAwesome name="share-alt" size={16} color="#00aaff" />
          <Text style={styles.matchActionTxt}>Compartir</Text>
        </TouchableOpacity>
        {!match.isEvento && (
          <TouchableOpacity style={styles.matchActionBtn} onPress={() => onAddToCalendar(match)}>
            <FontAwesome name="calendar-plus-o" size={16} color="#00aaff" />
            <Text style={styles.matchActionTxt}>Añadir al calendario</Text>
          </TouchableOpacity>
        )}
        {match.isEvento && onEditEvent && (
          <TouchableOpacity style={[styles.matchActionBtn, styles.matchActionBtnEdit]} onPress={() => onEditEvent(match)}>
            <FontAwesome name="pencil" size={16} color="#FFF" />
            <Text style={[styles.matchActionTxt, styles.matchActionBtnEditTxt]}>Editar</Text>
          </TouchableOpacity>
        )}
        {match.isEvento && onDeleteEvent && (
          <TouchableOpacity style={[styles.matchActionBtn, styles.matchActionBtnDelete]} onPress={handleDeleteEvent}>
            <FontAwesome name="trash-o" size={16} color="#FFF" />
            <Text style={[styles.matchActionTxt, styles.matchActionBtnDeleteTxt]}>Eliminar</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
}

// -----------------------------------------------------------------------------
// MODAL AGENDAR EVENTO
// -----------------------------------------------------------------------------

const defaultEventForm = (dateKey: string, match: MatchItem | null): EventFormData => ({
  title: match ? `Partido vs ${match.rival}` : 'Partido',
  dateKey,
  horaInicio: match?.hora && match.hora !== '--' ? match.hora : '10:00',
  horaFin: '11:30',
  ubicacion: match?.lugar ?? 'LOCAL',
  notas: '',
});

function EventModal({
  visible,
  form,
  isEditing,
  onClose,
  onSave,
}: {
  visible: boolean;
  form: EventFormData | null;
  isEditing?: boolean;
  onClose: () => void;
  onSave: (form: EventFormData) => void;
}) {
  const [title, setTitle] = useState('');
  const [horaInicio, setHoraInicio] = useState('10:00');
  const [horaFin, setHoraFin] = useState('11:30');
  const [ubicacion, setUbicacion] = useState('');
  const [notas, setNotas] = useState('');

  React.useEffect(() => {
    if (form) {
      setTitle(form.title);
      setHoraInicio(form.horaInicio);
      setHoraFin(form.horaFin);
      setUbicacion(form.ubicacion);
      setNotas(form.notas);
    }
  }, [form]);

  const handleSave = useCallback(() => {
    if (!form) return;
    onSave({
      ...form,
      title: title.trim() || 'Partido',
      horaInicio: horaInicio.trim() || '10:00',
      horaFin: horaFin.trim() || '11:30',
      ubicacion: ubicacion.trim(),
      notas: notas.trim(),
    });
  }, [form, title, horaInicio, horaFin, ubicacion, notas, onSave]);

  if (!form) return null;

  return (
    <Modal visible={visible} transparent animationType="slide">
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>{isEditing ? 'Editar evento' : 'Agendar evento'}</Text>
          <Text style={styles.modalLabel}>Título</Text>
          <TextInput
            style={styles.modalInput}
            value={title}
            onChangeText={setTitle}
            placeholder="Partido vs..."
            placeholderTextColor="#666"
          />
          <Text style={styles.modalLabel}>Fecha</Text>
          <Text style={styles.modalDateReadonly}>{formatDateLabel(form.dateKey)}</Text>
          <Text style={styles.modalLabel}>Hora inicio (HH:MM)</Text>
          <TextInput
            style={styles.modalInput}
            value={horaInicio}
            onChangeText={setHoraInicio}
            placeholder="10:00"
            placeholderTextColor="#666"
            keyboardType="numbers-and-punctuation"
          />
          <Text style={styles.modalLabel}>Hora fin (HH:MM)</Text>
          <TextInput
            style={styles.modalInput}
            value={horaFin}
            onChangeText={setHoraFin}
            placeholder="11:30"
            placeholderTextColor="#666"
            keyboardType="numbers-and-punctuation"
          />
          <Text style={styles.modalLabel}>Ubicación</Text>
          <TextInput
            style={styles.modalInput}
            value={ubicacion}
            onChangeText={setUbicacion}
            placeholder="Pabellón, dirección..."
            placeholderTextColor="#666"
          />
          <Text style={styles.modalLabel}>Notas (opcional)</Text>
          <TextInput
            style={[styles.modalInput, styles.modalInputMultiline]}
            value={notas}
            onChangeText={setNotas}
            placeholder="Detalles adicionales"
            placeholderTextColor="#666"
            multiline
          />
          <View style={styles.modalButtons}>
            <TouchableOpacity style={styles.modalBtnCancel} onPress={onClose}>
              <Text style={styles.modalBtnCancelTxt}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalBtnSave} onPress={handleSave}>
              <Text style={styles.modalBtnSaveTxt}>{isEditing ? 'Guardar cambios' : 'Guardar en calendario'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// -----------------------------------------------------------------------------
// MODAL EXPORTAR (filtro fechas + listado + calendario mes)
// -----------------------------------------------------------------------------

function firstDayOfMonth(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}-01`;
}

function lastDayOfMonth(year: number, month: number): string {
  const d = new Date(year, month, 0).getDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function ExportModal({
  visible,
  onClose,
  filterDesde,
  filterHasta,
  setFilterDesde,
  setFilterHasta,
  onExportList,
  onExportCalendar,
  exporting,
}: {
  visible: boolean;
  onClose: () => void;
  filterDesde: string;
  filterHasta: string;
  setFilterDesde: (s: string) => void;
  setFilterHasta: (s: string) => void;
  onExportList: () => Promise<void>;
  onExportCalendar: () => Promise<void>;
  exporting: boolean;
}) {
  const setCurrentMonth = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    setFilterDesde(firstDayOfMonth(y, m));
    setFilterHasta(lastDayOfMonth(y, m));
  };

  if (!visible) return null;
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>Exportar calendario</Text>
          <Text style={styles.modalLabel}>Fecha desde (YYYY-MM-DD)</Text>
          <TextInput
            style={styles.modalInput}
            value={filterDesde}
            onChangeText={setFilterDesde}
            placeholder="2025-02-01"
            placeholderTextColor="#666"
          />
          <Text style={styles.modalLabel}>Fecha hasta (YYYY-MM-DD)</Text>
          <TextInput
            style={styles.modalInput}
            value={filterHasta}
            onChangeText={setFilterHasta}
            placeholder="2025-02-28"
            placeholderTextColor="#666"
          />
          <TouchableOpacity style={styles.exportModalSecBtn} onPress={setCurrentMonth}>
            <Text style={styles.exportModalSecTxt}>Usar mes actual</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modalBtnSave, { marginTop: 12 }]}
            onPress={onExportList}
            disabled={exporting}
          >
            {exporting ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Text style={styles.modalBtnSaveTxt}>Exportar listado filtrado (PDF)</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modalBtnSave, styles.exportModalCalBtn]}
            onPress={onExportCalendar}
            disabled={exporting}
          >
            <Text style={styles.modalBtnSaveTxt}>Exportar calendario del mes (PDF)</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.modalBtnCancel} onPress={onClose}>
            <Text style={styles.modalBtnCancelTxt}>Cerrar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function CalendarDay({
  day,
  isCurrentMonth,
  isSelected,
  matchesCount,
  onPress,
  onLongPress,
}: {
  day: number | null;
  isCurrentMonth: boolean;
  isSelected: boolean;
  matchesCount: number;
  onPress: () => void;
  onLongPress: () => void;
}) {
  if (day == null) {
    return <View style={styles.calDayEmpty} />;
  }
  return (
    <TouchableOpacity
      style={[
        styles.calDay,
        !isCurrentMonth && styles.calDayOther,
        isSelected && styles.calDaySelected,
      ]}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={400}
    >
      <Text style={[styles.calDayNum, !isCurrentMonth && styles.calDayNumOther]}>{day}</Text>
      {matchesCount > 0 && (
        <View style={styles.calDayDot}>
          <Text style={styles.calDayDotTxt}>{matchesCount}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

// -----------------------------------------------------------------------------
// VISTA CALENDARIO MENSUAL
// -----------------------------------------------------------------------------

function buildMonthGrid(year: number, month: number): (number | null)[][] {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const startDow = first.getDay();
  const daysInMonth = last.getDate();
  const rows: (number | null)[][] = [];
  let row: (number | null)[] = [];
  for (let i = 0; i < startDow; i++) row.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    row.push(d);
    if (row.length === 7) {
      rows.push(row);
      row = [];
    }
  }
  if (row.length) {
    while (row.length < 7) row.push(null);
    rows.push(row);
  }
  return rows;
}

function CalendarMonthView({
  matches,
  selectedDateKey,
  onSelectDate,
  onLongPressDate,
}: {
  matches: MatchItem[];
  selectedDateKey: string | null;
  onSelectDate: (key: string) => void;
  onLongPressDate: (key: string, dayMatches: MatchItem[]) => void;
}) {
  const [current, setCurrent] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const grid = useMemo(
    () => buildMonthGrid(current.year, current.month),
    [current.year, current.month]
  );

  const matchesByDate = useMemo(() => {
    const map: Record<string, MatchItem[]> = {};
    matches.forEach((m) => {
      const key = parseDateKey(m.fecha);
      if (!map[key]) map[key] = [];
      map[key].push(m);
    });
    return map;
  }, [matches]);

  const prevMonth = useCallback(() => {
    setCurrent((c) => (c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }));
  }, []);
  const nextMonth = useCallback(() => {
    setCurrent((c) => (c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }));
  }, []);

  const monthLabel = `${['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'][current.month]} ${current.year}`;

  return (
    <View style={styles.calendarWrap}>
      <View style={styles.calendarNav}>
        <TouchableOpacity onPress={prevMonth} style={styles.calendarNavBtn}>
          <FontAwesome name="chevron-left" size={20} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.calendarNavTitle}>{monthLabel}</Text>
        <TouchableOpacity onPress={nextMonth} style={styles.calendarNavBtn}>
          <FontAwesome name="chevron-right" size={20} color="#FFF" />
        </TouchableOpacity>
      </View>
      <View style={styles.weekRow}>
        {WEEK_DAYS.map((label) => (
          <Text key={label} style={styles.weekDayLabel}>
            {label}
          </Text>
        ))}
      </View>
      {grid.map((row, ri) => (
        <View key={ri} style={styles.calRow}>
          {row.map((day, di) => {
            const dateKey =
              day != null
                ? `${current.year}-${String(current.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                : '';
            const dayMatches = dateKey ? matchesByDate[dateKey] ?? [] : [];
            return (
              <CalendarDay
                key={di}
                day={day}
                isCurrentMonth={true}
                isSelected={dateKey === selectedDateKey}
                matchesCount={dayMatches.length}
                onPress={() => dateKey && onSelectDate(dateKey)}
                onLongPress={() => dateKey && onLongPressDate(dateKey, dayMatches)}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

// -----------------------------------------------------------------------------
// COMPONENTE PRINCIPAL
// -----------------------------------------------------------------------------

export default function Calendario({
  partidos = [],
  setPartidos,
  eventosCalendario = [],
  setEventosCalendario,
  players = [],
  onBack,
  onVerPartido,
}: CalendarioProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  const [eventModalVisible, setEventModalVisible] = useState(false);
  const [eventFormData, setEventFormData] = useState<EventFormData | null>(null);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);

  const now = new Date();
  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [filterDesde, setFilterDesde] = useState(() => firstDayOfMonth(now.getFullYear(), now.getMonth() + 1));
  const [filterHasta, setFilterHasta] = useState(() => lastDayOfMonth(now.getFullYear(), now.getMonth() + 1));
  const [exporting, setExporting] = useState(false);

  const { matches, loading, error, syncFromSheets } = useMatches(partidos, setPartidos, players, eventosCalendario);

  const matchesFiltered = useMemo(() => {
    return matches.filter((m) => {
      const k = parseDateKey(m.fecha);
      return k >= filterDesde && k <= filterHasta;
    });
  }, [matches, filterDesde, filterHasta]);
  const shareMatch = useShareMatch();
  const { createEventFromForm } = useDeviceCalendar();

  const matchesForList = useMemo(() => matches, [matches]);
  const matchesForSelectedDate = useMemo(() => {
    if (!selectedDateKey) return [];
    return matches.filter((m) => parseDateKey(m.fecha) === selectedDateKey);
  }, [matches, selectedDateKey]);

  const openEventModal = useCallback((dateKey: string, match: MatchItem | null) => {
    setEditingEventId(null);
    setEventFormData(defaultEventForm(dateKey, match));
    setEventModalVisible(true);
  }, []);

  const handleEditEvent = useCallback((match: MatchItem) => {
    if (!match.isEvento) return;
    const ev = eventosCalendario.find((e) => e.id === match.id);
    if (!ev) return;
    setEventFormData({
      title: ev.title,
      dateKey: ev.dateKey,
      horaInicio: ev.horaInicio || '10:00',
      horaFin: ev.horaFin || '11:30',
      ubicacion: ev.ubicacion || '',
      notas: ev.notas || '',
    });
    setEditingEventId(ev.id);
    setEventModalVisible(true);
  }, [eventosCalendario]);

  const onLongPressDay = useCallback(
    (dateKey: string, dayMatches: MatchItem[]) => {
      openEventModal(dateKey, dayMatches.length > 0 ? dayMatches[0] : null);
    },
    [openEventModal]
  );

  const handleSaveEvent = useCallback(
    async (form: EventFormData) => {
      const isEditing = editingEventId != null;
      const newEvent: EventoCalendarioStored = {
        id: isEditing ? editingEventId : `ev_${Date.now()}`,
        title: (form.title || 'Evento').trim(),
        dateKey: form.dateKey || defaultDate(),
        horaInicio: (form.horaInicio || '10:00').trim(),
        horaFin: (form.horaFin || '11:30').trim(),
        ubicacion: (form.ubicacion || '').trim(),
        notas: (form.notas || '').trim(),
      };
      if (setEventosCalendario) {
        if (isEditing) {
          setEventosCalendario(eventosCalendario.map((ev) => (ev.id === editingEventId ? newEvent : ev)));
        } else {
          setEventosCalendario([...eventosCalendario, newEvent]);
        }
      }
      setEventModalVisible(false);
      setEventFormData(null);
      setEditingEventId(null);
      if (!isEditing) await createEventFromForm(form);
    },
    [createEventFromForm, setEventosCalendario, eventosCalendario, editingEventId]
  );

  const handleDeleteEvent = useCallback(
    (id: string) => {
      if (!setEventosCalendario || !id.startsWith('ev_')) return;
      setEventosCalendario(eventosCalendario.filter((ev) => ev.id !== id));
    },
    [setEventosCalendario, eventosCalendario]
  );

  const handleExportList = useCallback(async () => {
    setExporting(true);
    try {
      const rows = matchesFiltered.map((m) => {
        const tipo = m.isEvento ? 'Evento' : 'Partido';
        const titulo = m.rival;
        const resultado = m.estado === 'jugado' && !m.isEvento ? `${m.golesFavor}-${m.golesContra}` : '—';
        const notas = m.isEvento && m.notas && m.notas.trim() ? m.notas.trim() : '—';
        return `<tr><td>${tipo}</td><td>${formatDateLabel(parseDateKey(m.fecha))}</td><td>${m.hora}</td><td>${titulo}</td><td>${m.lugar}</td><td>${resultado}</td><td>${notas}</td></tr>`;
      });
      const html = `
        <!DOCTYPE html><html><head><meta charset="utf-8"/><style>
          body{ font-family: sans-serif; padding: 16px; }
          table{ width:100%; border-collapse: collapse; font-size: 11px; }
          th,td{ border:1px solid #ccc; padding: 6px; text-align:left; }
          th{ background:#012E57; color:#fff; }
        </style></head><body>
        <h1>Calendario – Listado (${formatDateLabel(filterDesde)} a ${formatDateLabel(filterHasta)})</h1>
        <table><thead><tr><th>Tipo</th><th>Fecha</th><th>Hora</th><th>Título / Rival</th><th>Lugar</th><th>Resultado</th><th>Notas</th></tr></thead>
        <tbody>${rows.length ? rows.join('') : '<tr><td colspan="7">Sin registros en este rango</td></tr>'}</tbody></table>
        </body></html>`;
      const { uri } = await Print.printToFileAsync({ html });
      const available = await Sharing.isAvailableAsync();
      if (available) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
      else Alert.alert('Listo', 'PDF generado.');
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'No se pudo exportar.');
    } finally {
      setExporting(false);
    }
  }, [matchesFiltered, filterDesde, filterHasta]);

  const handleExportCalendar = useCallback(async () => {
    setExporting(true);
    try {
      const [y, m] = filterDesde.split('-').map(Number);
      const monthLabel = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'][(m || 1) - 1];
      const first = new Date(y, (m || 1) - 1, 1);
      const last = new Date(y, m || 1, 0);
      const startDow = first.getDay();
      const daysInMonth = last.getDate();
      const weekDays = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
      const prefix = `${y}-${String(m).padStart(2, '0')}-`;
      const monthMatches = matches.filter((mm) => parseDateKey(mm.fecha).startsWith(prefix));
      const matchesByDay: Record<number, MatchItem[]> = {};
      for (let d = 1; d <= daysInMonth; d++) {
        const key = `${prefix}${String(d).padStart(2, '0')}`;
        matchesByDay[d] = monthMatches.filter((mm) => parseDateKey(mm.fecha) === key);
      }
      let cells: string[] = [];
      for (let i = 0; i < startDow; i++) cells.push('<td></td>');
      for (let d = 1; d <= daysInMonth; d++) {
        const list = (matchesByDay[d] || []).map((mm) => mm.rival).join(', ');
        cells.push(`<td style="border:1px solid #ccc; padding:4px; vertical-align:top; font-size:10px;"><strong>${d}</strong><br/>${list || '—'}</td>`);
        if ((startDow + d) % 7 === 0) cells.push('</tr><tr>');
      }
      const html = `
        <!DOCTYPE html><html><head><meta charset="utf-8"/><style>
          body{ font-family: sans-serif; padding: 16px; }
          table{ width:100%; border-collapse: collapse; font-size: 11px; }
          th{ background:#012E57; color:#fff; padding: 6px; }
        </style></head><body>
        <h1>Calendario – ${monthLabel} ${y}</h1>
        <table><thead><tr>${weekDays.map((w) => `<th>${w}</th>`).join('')}</tr></thead>
        <tbody><tr>${cells.join('')}</tr></tbody></table>
        </body></html>`;
      const { uri } = await Print.printToFileAsync({ html });
      const available = await Sharing.isAvailableAsync();
      if (available) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
      else Alert.alert('Listo', 'PDF generado.');
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'No se pudo exportar.');
    } finally {
      setExporting(false);
    }
  }, [matches, filterDesde]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <EventModal
        visible={eventModalVisible}
        form={eventFormData}
        isEditing={editingEventId != null}
        onClose={() => {
          setEventModalVisible(false);
          setEventFormData(null);
          setEditingEventId(null);
        }}
        onSave={handleSaveEvent}
      />
      <ExportModal
        visible={exportModalVisible}
        onClose={() => setExportModalVisible(false)}
        filterDesde={filterDesde}
        filterHasta={filterHasta}
        setFilterDesde={setFilterDesde}
        setFilterHasta={setFilterHasta}
        onExportList={handleExportList}
        onExportCalendar={handleExportCalendar}
        exporting={exporting}
      />
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.headerBtn}>
          <Text style={styles.headerBtnTxt}>← Volver</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Calendario</Text>
        <View style={styles.headerBtn} />
      </View>

      <View style={styles.headerActions}>
        <TouchableOpacity style={styles.exportBtn} onPress={() => setExportModalVisible(true)}>
          <FontAwesome name="file-pdf-o" size={16} color="#FFF" />
          <Text style={styles.exportBtnTxt}> Exportar</Text>
        </TouchableOpacity>
      </View>

      <ViewToggle mode={viewMode} onModeChange={setViewMode} />

      {setPartidos && (
        <TouchableOpacity
          style={styles.syncBtn}
          onPress={syncFromSheets}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#FFF" />
          ) : (
            <>
              <FontAwesome name="cloud-download" size={16} color="#FFF" />
              <Text style={styles.syncBtnTxt}> Sincronizar desde Sheets</Text>
            </>
          )}
        </TouchableOpacity>
      )}

      {error ? (
        <View style={styles.errorBox}>
          <FontAwesome name="exclamation-circle" size={18} color="#FF4757" />
          <Text style={styles.errorTxt}>{error}</Text>
        </View>
      ) : null}

      {viewMode === 'calendar' && (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={syncFromSheets} tintColor="#00aaff" />
          }
        >
          <CalendarMonthView
            matches={matches}
            selectedDateKey={selectedDateKey}
            onSelectDate={setSelectedDateKey}
            onLongPressDate={onLongPressDay}
          />
          {selectedDateKey && matchesForSelectedDate.length > 0 && (
            <View style={styles.selectedDaySection}>
              <Text style={styles.selectedDayTitle}>
                {formatDateLabel(selectedDateKey)} — {matchesForSelectedDate.length} partido(s)
              </Text>
              {matchesForSelectedDate.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  onShare={shareMatch}
                  onAddToCalendar={(match) => openEventModal(parseDateKey(match.fecha), match)}
                  onPress={onVerPartido}
                  onDeleteEvent={handleDeleteEvent}
                  onEditEvent={handleEditEvent}
                />
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {viewMode === 'list' && (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={syncFromSheets} tintColor="#00aaff" />
          }
        >
          {matchesForList.length === 0 ? (
            <View style={styles.empty}>
              <FontAwesome name="futbol-o" size={48} color="#333" />
              <Text style={styles.emptyTxt}>No hay partidos</Text>
              <Text style={styles.emptySub}>Sincroniza desde Sheets o añade partidos en la pestaña Partidos.</Text>
            </View>
          ) : (
            matchesForList.map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                onShare={shareMatch}
                onAddToCalendar={(match) => openEventModal(parseDateKey(match.fecha), match)}
                onPress={onVerPartido}
                onDeleteEvent={handleDeleteEvent}
                onEditEvent={handleEditEvent}
              />
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// -----------------------------------------------------------------------------
// ESTILOS
// -----------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#001A33' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#012E57',
  },
  headerBtn: { minWidth: 80 },
  headerBtnTxt: { color: '#00aaff', fontSize: 15, fontWeight: '600' },
  headerTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
  viewToggle: { flexDirection: 'row', padding: 12, gap: 10 },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#012E57',
  },
  toggleBtnActive: { backgroundColor: '#00aaff' },
  toggleTxt: { color: '#FFF', fontSize: 13, fontWeight: '600' },
  toggleTxtActive: { color: '#001A33' },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 12,
    marginBottom: 10,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#1565C0',
  },
  syncBtnTxt: { color: '#FFF', fontSize: 13, fontWeight: '600' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginBottom: 10,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(255,71,87,0.15)',
    gap: 8,
  },
  errorTxt: { color: '#FF4757', fontSize: 13, flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { padding: 12, paddingBottom: 40 },
  calendarWrap: { marginBottom: 20 },
  calendarNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  calendarNavBtn: { padding: 8 },
  calendarNavTitle: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekDayLabel: { flex: 1, textAlign: 'center', color: '#00aaff', fontSize: 11, fontWeight: '600' },
  calRow: { flexDirection: 'row', marginBottom: 2 },
  calDayEmpty: { flex: 1, aspectRatio: 1, margin: 2 },
  calDay: {
    flex: 1,
    aspectRatio: 1,
    margin: 2,
    borderRadius: 8,
    backgroundColor: '#012E57',
    justifyContent: 'center',
    alignItems: 'center',
  },
  calDayOther: { backgroundColor: '#001A33', opacity: 0.6 },
  calDaySelected: { backgroundColor: '#00aaff', borderWidth: 2, borderColor: '#FFF' },
  calDayNum: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  calDayNumOther: { color: '#666' },
  calDayDot: {
    position: 'absolute',
    bottom: 2,
    right: 4,
    backgroundColor: '#00aaff',
    borderRadius: 10,
    minWidth: 16,
    alignItems: 'center',
  },
  calDayDotTxt: { color: '#FFF', fontSize: 9, fontWeight: 'bold' },
  selectedDaySection: { marginTop: 16 },
  selectedDayTitle: { color: '#00aaff', fontSize: 14, fontWeight: 'bold', marginBottom: 10 },
  matchCard: {
    backgroundColor: '#012E57',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#FF9F43',
  },
  matchCardJugado: { borderLeftColor: '#50C878', opacity: 0.95 },
  matchCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  matchRival: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgePendiente: { backgroundColor: '#FF9F4322' },
  badgeJugado: { backgroundColor: '#50C87822' },
  badgeEvento: { backgroundColor: '#9B59B622' },
  badgeTxt: { color: '#FFF', fontSize: 10, fontWeight: '600' },
  matchCardRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  matchMeta: { color: '#AAA', fontSize: 13 },
  matchResultado: { color: '#50C878', fontSize: 13, fontWeight: '600', marginTop: 4 },
  matchCardActions: { flexDirection: 'row', gap: 16, marginTop: 12, flexWrap: 'wrap' },
  matchActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  matchActionBtnDelete: { backgroundColor: '#B71C1C' },
  matchActionBtnDeleteTxt: { color: '#FFF' },
  matchActionBtnEdit: { backgroundColor: '#1565C0' },
  matchActionBtnEditTxt: { color: '#FFF' },
  matchActionTxt: { color: '#00aaff', fontSize: 12, fontWeight: '600' },
  empty: { alignItems: 'center', paddingVertical: 48 },
  emptyTxt: { color: '#888', fontSize: 16, marginTop: 12 },
  emptySub: { color: '#666', fontSize: 12, marginTop: 6, textAlign: 'center', paddingHorizontal: 24 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#012E57',
    borderRadius: 16,
    padding: 20,
    maxHeight: '90%',
  },
  modalTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold', marginBottom: 16, textAlign: 'center' },
  modalLabel: { color: '#00aaff', fontSize: 12, fontWeight: '600', marginTop: 10, marginBottom: 4 },
  modalInput: {
    backgroundColor: '#001A33',
    borderRadius: 8,
    padding: 12,
    color: '#FFF',
    fontSize: 15,
  },
  modalInputMultiline: { minHeight: 60, textAlignVertical: 'top' },
  modalDateReadonly: { color: '#AAA', fontSize: 15, paddingVertical: 8 },
  modalButtons: { flexDirection: 'row', gap: 12, marginTop: 20, justifyContent: 'flex-end' },
  modalBtnCancel: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: '#333',
  },
  modalBtnCancelTxt: { color: '#FFF', fontWeight: '600' },
  modalBtnSave: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: '#00aaff',
  },
  modalBtnSaveTxt: { color: '#001A33', fontWeight: 'bold' },
  exportModalSecBtn: { marginTop: 8, paddingVertical: 8 },
  exportModalSecTxt: { color: '#00aaff', fontSize: 13 },
  exportModalCalBtn: { backgroundColor: '#2E7D32', marginTop: 8 },
  headerActions: { flexDirection: 'row', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 16 },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2E7D32',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  exportBtnTxt: { color: '#FFF', fontWeight: 'bold', fontSize: 14 },
});
