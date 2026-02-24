import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome } from '@expo/vector-icons';

export default function Ayuda({ onBack }: { onBack: () => void }) {
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backTxt}>← VOLVER</Text>
        </TouchableOpacity>
        <Text style={styles.title}>INSTRUCCIONES DE USO</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={true}>
        <MainTitle>Instrucciones de uso – Gestión Táctica</MainTitle>
        <Subtitle>Manual general y por secciones</Subtitle>

        {/* 1. Instrucciones generales */}
        <Section title="1. Instrucciones generales" />
        <SubSection title="1.1 Qué es la aplicación" />
        <Paragraph>• App de gestión táctica y seguimiento para equipos de fútbol sala: plantilla, entrenamientos, partidos, cronómetro en vivo, pizarra táctica, estadísticas y calendario.</Paragraph>
        <Paragraph>• Los datos se guardan en el teléfono y, si se configura, se pueden exportar e importar desde Google Sheets (Gestión de datos).</Paragraph>

        <SubSection title="1.2 Primer uso" />
        <Paragraph>1. Al abrir la app por primera vez puede aparecer «¿Dónde desea guardar los datos?»:</Paragraph>
        <Paragraph>   • Solo en el teléfono: todo queda en el dispositivo.</Paragraph>
        <Paragraph>   • Solo en la nube: tendrá que exportar/importar desde Menú → Gestión de datos con su cuenta de Google Sheets.</Paragraph>
        <Paragraph>   • Ambos: datos en el teléfono y posibilidad de sincronizar con Google Sheets desde Gestión de datos.</Paragraph>
        <Paragraph>2. En la pantalla «MIS EQUIPOS» puede:</Paragraph>
        <Paragraph>   • Tocar un equipo (nombre + temporada) para entrar al menú principal con sus datos.</Paragraph>
        <Paragraph>   • Crear un nuevo equipo: botón correspondiente, indicar nombre y temporada (ej. 2025-26). Al crearlo se vuelve a preguntar dónde guardar los datos.</Paragraph>
        <Paragraph>   • Borrar un acceso directo: icono de papelera en la tarjeta del equipo (solo quita el acceso; los datos del equipo no se borran automáticamente).</Paragraph>

        <SubSection title="1.3 Menú principal" />
        <Paragraph>• Arriba se muestran equipo y temporada activos.</Paragraph>
        <Paragraph>• Botones: PLANTILLA, ENTRENOS, PARTIDOS, CRONÓMETRO, PIZARRA, STATS, CALENDARIO, GESTIÓN DE DATOS.</Paragraph>
        <Paragraph>• Abajo: CAMBIAR DE EQUIPO/TEMPORADA y SALIR DE LA APLICACIÓN (en Android cierra la app; en iOS se indica que cierre desde el gestor de apps).</Paragraph>

        {/* 2. Instrucciones particulares */}
        <Section title="2. Instrucciones particulares por sección" />
        <SubSection title="2.1 PLANTILLA" />
        <Paragraph>• Ver listado: jugadores y staff con foto (o inicial), nombre, posición/dorsal o «Monitor/Staff».</Paragraph>
        <Paragraph>• Añadir: «+ AÑADIR JUGADOR / MONITOR». Subir foto (tocar «SUBIR FOTO»; se guarda en el móvil y, si hay conexión, se sube a Google Drive). Nombre completo, nombre nominal, fecha de nacimiento, número de licencia, edad. Jugador o Monitor; si jugador: dorsal y posición (Portero, Cierre, Ala, Pívot).</Paragraph>
        <Paragraph>• Editar: tocar «EDITAR» en la fila. Eliminar: tocar «X»; se pide confirmación.</Paragraph>

        <SubSection title="2.2 ENTRENOS" />
        <Paragraph>• Listado de sesiones al entrar desde el menú.</Paragraph>
        <Paragraph>• Nueva sesión: elegir fecha y marcar por persona AS (asistió), AV (aviso), NA (no asistió). Guardar.</Paragraph>
        <Paragraph>• Editar o eliminar sesión: desde Estadísticas (pestaña ENTRENOS), botón «E» o «X» (hay confirmación).</Paragraph>

        <SubSection title="2.3 PARTIDOS" />
        <Paragraph>• Listado con filtro por competición (LIGA, COPA, etc.).</Paragraph>
        <Paragraph>• Nuevo partido: rival, fecha, lugar (LOCAL/VISITANTE), tipo, goles. Convocatoria: AS/AV/NA, goles, capitán, minutos. Opcional: acta oficial (imagen o PDF).</Paragraph>
        <Paragraph>• Importar desde cronómetro: botón «🕒 IMPORTAR» para cargar datos de una sesión guardada del cronómetro.</Paragraph>
        <Paragraph>• Editar/eliminar: desde listado, Calendario o Stats (pestaña PARTIDOS); eliminar pide confirmación.</Paragraph>
        <Paragraph>• Informe / Exportar a Drive: desde el detalle del partido, si está configurado.</Paragraph>

        <SubSection title="2.4 CRONÓMETRO" />
        <Paragraph>• Configuración: rival, fecha, número de partes, duración de cada parte, jugadores en pista (p. ej. 5). Convocados y los 5 que inician; debe haber exactamente ese número para «INICIAR PARTIDO».</Paragraph>
        <Paragraph>• Durante el partido: Play/Pausa, sustituciones (jugador que sale/entra), goles (a favor o en contra, autor y quinteto opcionales). Al terminar cada parte se confirma; al finalizar el último periodo se muestra el resumen.</Paragraph>
        <Paragraph>• Al terminar: exportar/compartir resumen; luego en Partidos puede «🕒 IMPORTAR» para tener todo en una sola ficha.</Paragraph>

        <SubSection title="2.5 PIZARRA" />
        <Paragraph>• Esquemas tácticos predefinidos (1-3-1, 1-4-0, defensas, etc.) con jugadores de la plantilla. Seleccionar sistema, ver dibujo y descripción. Asignar jugadores a las posiciones. Modo reproducción si está disponible.</Paragraph>

        <SubSection title="2.6 STATS (Estadísticas)" />
        <Paragraph>• Pestañas: ENTRENOS, PARTIDOS, RESUMEN, FINAL (competición).</Paragraph>
        <Paragraph>• ENTRENOS/PARTIDOS: «E» editar, «X» eliminar (confirmación).</Paragraph>
        <Paragraph>• RESUMEN: asistencia, goles, capitanías, minutos por jugador. FINAL: rendimiento por competición, local/visitante, máximos goleadores.</Paragraph>
        <Paragraph>• EXPORTAR: genera PDF de la pestaña actual y permite compartirlo.</Paragraph>

        <SubSection title="2.7 CALENDARIO" />
        <Paragraph>• Vista mensual y/o listado. Partidos guardados aparecen; tocar para ver o editar. Eventos manuales (título, hora, ubicación, notas). Exportar listado o mes en PDF.</Paragraph>

        <SubSection title="2.8 GESTIÓN DE DATOS" />
        <Paragraph>• Requiere Google Sheets (script y libro) configurado.</Paragraph>
        <Paragraph>• Plantilla: Exportar (envía a Sheets) / Importar (reemplaza la actual).</Paragraph>
        <Paragraph>• Partidos: Exportar (solo nuevos) / Importar (reemplaza).</Paragraph>
        <Paragraph>• Entrenamientos: Exportar (solo nuevos) / Importar (reemplaza).</Paragraph>
        <Paragraph>• Importar siempre reemplaza los datos actuales; asegurarse de tener copia o que el origen en Sheets sea el deseado.</Paragraph>

        {/* 3. Resumen rápido */}
        <Section title="3. Resumen rápido" />
        <Paragraph>• Inicio: elegir equipo/temporada o crear nuevo equipo.</Paragraph>
        <Paragraph>• Plantilla: añadir/editar jugadores y monitores; foto en el móvil (+ Drive si hay conexión).</Paragraph>
        <Paragraph>• Entrenos: crear sesiones y marcar AS/AV/NA.</Paragraph>
        <Paragraph>• Partidos: crear/editar fichas, actas, importar desde cronómetro.</Paragraph>
        <Paragraph>• Cronómetro: configurar partido, iniciar, sustituciones, goles, exportar.</Paragraph>
        <Paragraph>• Pizarra: ver y asignar jugadores a esquemas tácticos.</Paragraph>
        <Paragraph>• Stats: ver estadísticas, editar/eliminar sesiones o partidos (con confirmación), exportar PDF.</Paragraph>
        <Paragraph>• Calendario: ver partidos y eventos, exportar.</Paragraph>
        <Paragraph>• Gestión de datos: exportar/importar Plantilla, Partidos y Entrenamientos con Google Sheets.</Paragraph>
        <Paragraph>• Menú: cambiar de equipo/temporada o salir de la aplicación.</Paragraph>

        <View style={styles.footer}>
          <FontAwesome name="info-circle" size={14} color="#1565C0" />
          <Text style={styles.footerTxt}> Gestión Táctica – Manual de uso</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function MainTitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.mainTitle}>{children}</Text>;
}

function Subtitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.subtitle}>{children}</Text>;
}

function Section({ title }: { title: string }) {
  return <Text style={styles.sectionTitle}>{title}</Text>;
}

function SubSection({ title }: { title: string }) {
  return <Text style={styles.subSectionTitle}>{title}</Text>;
}

function Paragraph({ children }: { children: React.ReactNode }) {
  return <Text style={styles.paragraph}>{children}</Text>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#001A33' },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, paddingHorizontal: 4 },
  backBtn: { padding: 8 },
  backTxt: { color: '#1565C0', fontWeight: 'bold' },
  title: { flex: 1, color: '#FFF', fontSize: 16, fontWeight: 'bold', textAlign: 'center' },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 40, paddingHorizontal: 16 },
  mainTitle: { color: '#FFD700', fontSize: 15, fontWeight: 'bold', marginBottom: 4, textAlign: 'center' },
  subtitle: { color: '#90A4AE', fontSize: 12, marginBottom: 16, textAlign: 'center' },
  sectionTitle: { color: '#FFD700', fontSize: 14, fontWeight: 'bold', marginTop: 8, marginBottom: 6 },
  subSectionTitle: { color: '#00BFA5', fontSize: 13, fontWeight: '600', marginTop: 10, marginBottom: 4 },
  paragraph: { color: '#E0E0E0', fontSize: 12, lineHeight: 20, marginBottom: 4 },
  footer: { flexDirection: 'row', alignItems: 'center', marginTop: 24, paddingVertical: 12 },
  footerTxt: { color: '#1565C0', fontSize: 11 },
});
