import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, TextInput, ScrollView, Alert, Modal } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FontAwesome } from '@expo/vector-icons'; // Asegúrate de tener esto o usa Ionicons

export default function SelectorEquipo({ onConfirm }) {
  const [listaEquipos, setListaEquipos] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  
  // Estados para el formulario de nuevo equipo
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevaTemporada, setNuevaTemporada] = useState('2025-26');

  // 1. Cargar la lista de equipos guardada al iniciar
  useEffect(() => {
    cargarListaEquipos();
  }, []);

  const cargarListaEquipos = async () => {
    try {
      const json = await AsyncStorage.getItem('@config_lista_equipos_v3');
      if (json) {
        setListaEquipos(JSON.parse(json));
      } else {
        // Si no hay nada, creamos el Leganés por defecto
        const defaultTeam = [{ id: 1, nombre: 'Leganés Amas B', temporada: '2025-26' }];
        setListaEquipos(defaultTeam);
        await AsyncStorage.setItem('@config_lista_equipos_v3', JSON.stringify(defaultTeam));
      }
    } catch (e) {
      console.error("Error cargando equipos", e);
    }
  };

  // 2. Función para guardar un nuevo equipo
  const handleCrearEquipo = async () => {
    if (!nuevoNombre.trim()) {
      Alert.alert("Error", "Debes poner un nombre al equipo");
      return;
    }

    const nuevoItem = {
      id: Date.now(), // ID único basado en la fecha
      nombre: nuevoNombre.trim(),
      temporada: nuevaTemporada.trim()
    };

    const nuevaLista = [...listaEquipos, nuevoItem];
    setListaEquipos(nuevaLista);
    await AsyncStorage.setItem('@config_lista_equipos_v3', JSON.stringify(nuevaLista));
    
    setNuevoNombre('');
    setModalVisible(false); // Cerramos el formulario
  };

  // 3. Función para borrar un equipo de la lista (opcional)
  const handleBorrar = (id) => {
    Alert.alert("Borrar", "¿Eliminar este acceso directo? (Los datos de jugadores no se borran, solo el acceso)", [
      { text: "Cancelar" },
      { text: "Borrar", onPress: async () => {
          const nuevaLista = listaEquipos.filter(e => e.id !== id);
          setListaEquipos(nuevaLista);
          await AsyncStorage.setItem('@config_lista_equipos_v3', JSON.stringify(nuevaLista));
        }, style: 'destructive'
      }
    ]);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>MIS EQUIPOS</Text>
      <Text style={styles.subTitle}>Selecciona para cargar datos</Text>

      <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 100 }}>
        {listaEquipos.map((item) => (
          <TouchableOpacity 
            key={item.id} 
            style={styles.card} 
            onPress={() => onConfirm(item.nombre, item.temporada)} // AQUÍ CONECTAMOS CON APP.TSX
          >
            <View>
              <Text style={styles.cardTitle}>{item.nombre}</Text>
              <Text style={styles.cardSub}>{item.temporada}</Text>
            </View>
            <TouchableOpacity onPress={() => handleBorrar(item.id)} style={{padding:10}}>
              <FontAwesome name="trash" size={20} color="#FF4757" />
            </TouchableOpacity>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Botón Flotante para añadir */}
      <TouchableOpacity style={styles.fab} onPress={() => setModalVisible(true)}>
        <FontAwesome name="plus" size={24} color="#FFF" />
      </TouchableOpacity>

      {/* MODAL PARA CREAR EQUIPO */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>AÑADIR NUEVO EQUIPO</Text>
            
            <Text style={styles.label}>Nombre del Club:</Text>
            <TextInput 
              style={styles.input} 
              placeholder="Ej: Juvenil A" 
              placeholderTextColor="#888"
              value={nuevoNombre}
              onChangeText={setNuevoNombre}
            />

            <Text style={styles.label}>Temporada:</Text>
            <TextInput 
              style={styles.input} 
              placeholder="Ej: 2026-27" 
              placeholderTextColor="#888"
              value={nuevaTemporada}
              onChangeText={setNuevaTemporada}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity style={[styles.btnModal, styles.btnCancel]} onPress={() => setModalVisible(false)}>
                <Text style={styles.btnText}>CANCELAR</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnModal, styles.btnSave]} onPress={handleCrearEquipo}>
                <Text style={styles.btnText}>GUARDAR</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#001A33', padding: 20, paddingTop: 50 },
  title: { color: '#FFF', fontSize: 28, fontWeight: 'bold', textAlign: 'center', marginBottom: 5 },
  subTitle: { color: '#4CC9F0', fontSize: 14, textAlign: 'center', marginBottom: 30 },
  scroll: { flex: 1 },
  
  card: {
    backgroundColor: '#012E57',
    padding: 20,
    borderRadius: 15,
    marginBottom: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderLeftWidth: 5,
    borderLeftColor: '#4CC9F0',
    elevation: 3
  },
  cardTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
  cardSub: { color: '#AAA', fontSize: 14, marginTop: 4 },

  fab: {
    position: 'absolute',
    bottom: 30,
    right: 30,
    backgroundColor: '#2E7D32',
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5
  },

  // Estilos del Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#001A33', padding: 25, borderRadius: 20, borderWidth: 1, borderColor: '#4CC9F0' },
  modalTitle: { color: '#FFF', fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
  label: { color: '#4CC9F0', marginBottom: 8, fontWeight: 'bold' },
  input: { backgroundColor: '#FFF', borderRadius: 8, padding: 12, marginBottom: 20, color: '#000' },
  modalButtons: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  btnModal: { flex: 1, padding: 15, borderRadius: 10, alignItems: 'center' },
  btnCancel: { backgroundColor: '#C62828' },
  btnSave: { backgroundColor: '#2E7D32' },
  btnText: { color: '#FFF', fontWeight: 'bold' }
});