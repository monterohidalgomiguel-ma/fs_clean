import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getListaEquipos } from '../storage/localStorage';
import { FontAwesome } from '@expo/vector-icons';
import GestionDatosModal from './GestionDatosModal';

export default function MenuPrincipal({ 
  equipoNombre, 
  temporadaNombre, 
  onSelect, 
  onExit,
  players = [],
  partidos = [],
  entrenos = [],
  savePlayers,
  savePartidos,
  saveEntrenos,
  onCambioEquipo,
}: any) {
  const [gestionVisible, setGestionVisible] = useState(false);
  const [cambioEquipoVisible, setCambioEquipoVisible] = useState(false);
  const [listaEquipos, setListaEquipos] = useState<any[]>([]);

  useEffect(() => {
    getListaEquipos().then(setListaEquipos);
  }, [cambioEquipoVisible]);
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Cabecera Identificativa */}
      <View style={styles.headerMini}>
        <Text style={styles.clubText}>{equipoNombre}</Text>
        <Text style={styles.tempText}>{temporadaNombre}</Text>
      </View>

      <Text style={styles.mainTitle}>GESTIÓN TÁCTICA</Text>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: 100 }]}>
        {/* FILA 1: Plantilla y Entrenos */}
        <View style={styles.row}>
          <MenuBtn 
            title="PLANTILLA" 
            icon="users" 
            color="#4A90E2" 
            onPress={() => onSelect('PLANTILLA')} 
          />
          <MenuBtn 
            title="ENTRENOS" 
            icon="calendar-check-o" 
            color="#50C878" 
            onPress={() => onSelect('ENTRENAMIENTOS')} 
          />
        </View>

        {/* FILA 2: Partidos y Cronómetro */}
        <View style={styles.row}>
          <MenuBtn 
            title="PARTIDOS" 
            icon="vcard-o" 
            color="#FF9F43" 
            onPress={() => onSelect('NUEVO_PARTIDO')} 
          />
          <MenuBtn 
            title="CRONÓMETRO" 
            icon="clock-o" 
            color="#FF4757" 
            onPress={() => onSelect('CONFIG_PARTIDO')} 
          />
        </View>

        {/* FILA 3: Pizarra y Stats */}
        <View style={styles.row}>
          <MenuBtn 
            title="PIZARRA" 
            icon="pencil-square-o" 
            color="#A29BFE" 
            onPress={() => onSelect('PIZARRA')} 
          />
          <MenuBtn 
            title="STATS" 
            icon="line-chart" 
            color="#00D2D3" 
            onPress={() => onSelect('STATS')} 
          />
        </View>

        {/* FILA 4: Calendario */}
        <View style={styles.row}>
          <MenuBtn 
            title="CALENDARIO" 
            icon="calendar" 
            color="#E17055" 
            onPress={() => onSelect('CALENDARIO')} 
          />
        </View>

        {/* FILA 5: Gestión de Datos y Ayuda */}
        <View style={styles.row}>
          <MenuBtn 
            title="GESTIÓN DE DATOS" 
            icon="cloud-upload" 
            color="#9B59B6" 
            onPress={() => setGestionVisible(true)} 
          />
          <MenuBtn 
            title="AYUDA" 
            icon="question-circle" 
            color="#00BFA5" 
            onPress={() => onSelect('AYUDA')} 
          />
        </View>

        {/* Botón para cambiar de equipo - muestra lista de equipos activos */}
        <TouchableOpacity style={styles.btnVolver} onPress={() => setCambioEquipoVisible(true)}>
          <FontAwesome name="exchange" size={14} color="#FF4757" />
          <Text style={styles.btnVolverTxt}>CAMBIAR DE EQUIPO / TEMPORADA</Text>
        </TouchableOpacity>

        {/* Botón para salir de la aplicación */}
        <TouchableOpacity style={styles.btnSalir} onPress={onExit}>
          <FontAwesome name="power-off" size={14} color="#FFFFFF" />
          <Text style={styles.btnSalirTxt}>SALIR DE LA APLICACIÓN</Text>
        </TouchableOpacity>
      </ScrollView>

      <GestionDatosModal
        visible={gestionVisible}
        onClose={() => setGestionVisible(false)}
        players={players}
        partidos={partidos}
        entrenos={entrenos}
        setPlayers={savePlayers}
        setPartidos={savePartidos}
        setEntrenos={saveEntrenos}
      />

      <Modal visible={cambioEquipoVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCambioContent}>
            <Text style={styles.modalCambioTitle}>CAMBIO DE EQUIPO</Text>
            <Text style={styles.modalCambioSub}>Selecciona un equipo activo</Text>
            <ScrollView style={{ maxHeight: 300 }}>
              {listaEquipos.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.equipoCard}
                  onPress={() => {
                    onCambioEquipo?.({ equipo: item.nombre, temporada: item.temporada });
                    setCambioEquipoVisible(false);
                  }}
                >
                  <Text style={styles.equipoCardTitle}>{item.nombre}</Text>
                  <Text style={styles.equipoCardSub}>{item.temporada}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.btnCerrarCambio} onPress={() => setCambioEquipoVisible(false)}>
              <Text style={styles.btnCerrarCambioTxt}>CERRAR</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// Componente interno para los botones tipo "Card"
function MenuBtn({ title, icon, color, onPress }: any) {
  return (
    <TouchableOpacity 
      style={[styles.card, { borderTopColor: color }]} 
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.iconCircle, { backgroundColor: color + '20' }]}>
        <FontAwesome name={icon} size={28} color={color} />
      </View>
      <Text style={styles.cardTitle}>{title}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#001A33', 
    paddingHorizontal: 20 
  },
  headerMini: { 
    marginTop: 10, 
    alignItems: 'flex-end', 
    borderBottomWidth: 0.5, 
    borderBottomColor: '#1565C0', 
    paddingBottom: 5 
  },
  clubText: { 
    color: '#FFF', 
    fontSize: 12, 
    fontWeight: 'bold', 
    opacity: 0.8,
    textTransform: 'uppercase'
  },
  tempText: { 
    color: '#00aaff', 
    fontSize: 10, 
    fontWeight: '600' 
  },
  mainTitle: { 
    color: '#FFF', 
    fontSize: 22, 
    fontWeight: '900', 
    textAlign: 'center', 
    marginVertical: 25, 
    letterSpacing: 1 
  },
  scroll: { 
    paddingBottom: 40 
  },
  row: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    marginBottom: 14, 
    gap: 12 
  },
  card: { 
    flex: 1, 
    backgroundColor: '#012E57', 
    borderRadius: 16, 
    paddingVertical: 16, 
    alignItems: 'center',
    borderTopWidth: 4,
    elevation: 8, // Sombra Android
    shadowColor: '#000', // Sombra iOS
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5
  },
  iconCircle: { 
    width: 48, 
    height: 48, 
    borderRadius: 24, 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginBottom: 10 
  },
  cardTitle: { 
    color: '#FFF', 
    fontSize: 11, 
    fontWeight: 'bold', 
    letterSpacing: 0.5 
  },
  btnVolver: { 
    marginTop: 15, 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center', 
    gap: 10, 
    padding: 15, 
    borderRadius: 15, 
    borderWidth: 1, 
    borderColor: '#FF4757',
    backgroundColor: 'rgba(255, 71, 87, 0.05)'
  },
  btnVolverTxt: { 
    color: '#FF4757', 
    fontSize: 12, 
    fontWeight: 'bold' 
  },
  btnSalir: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 15,
    borderRadius: 15,
    backgroundColor: '#FF4757'
  },
  btnSalirTxt: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold'
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' },
  modalCambioContent: { backgroundColor: '#012E57', width: '90%', borderRadius: 15, padding: 20 },
  modalCambioTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginBottom: 4 },
  modalCambioSub: { color: '#00aaff', fontSize: 11, textAlign: 'center', marginBottom: 15 },
  equipoCard: { backgroundColor: '#001A33', padding: 14, borderRadius: 10, marginBottom: 8 },
  equipoCardTitle: { color: '#FFF', fontSize: 15, fontWeight: 'bold' },
  equipoCardSub: { color: '#00aaff', fontSize: 12, marginTop: 4 },
  btnCerrarCambio: { backgroundColor: '#C62828', padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 15 },
  btnCerrarCambioTxt: { color: '#FFF', fontWeight: 'bold' }
});