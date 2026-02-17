import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Alert, Modal } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
// 1. IMPORTACIÓN CRÍTICA (Debe estar aquí, fuera de todo)
import { FontAwesome } from '@expo/vector-icons'; 

export default function Partidos({ players = [], partidos, setPartidos, editItem, onBack }) {
  const [rival, setRival] = useState('');
  const [fecha, setFecha] = useState('');
  const [lugar, setLugar] = useState('LOCAL');
  const [tipo, setTipo] = useState('LIGA');
  const [golesFavor, setGolesFavor] = useState('0');
  const [golesContra, setGolesContra] = useState('0');
  const [convocatoria, setConvocatoria] = useState([]);
  const [acta, setActa] = useState(null); 
  const [modalVisible, setModalVisible] = useState(false);
  const [listaSesiones, setListaSesiones] = useState([]);
  const [compFilter, setCompFilter] = useState('LIGA');

  useEffect(() => {
    cargarHistorialCrono();
    if (editItem) {
      setRival(editItem.rival || '');
      setFecha(editItem.fecha || '');
      setLugar(editItem.lugar || 'LOCAL');
      setTipo(editItem.tipo || 'LIGA');
      setGolesFavor(editItem.golesFavor?.toString() || '0');
      setGolesContra(editItem.golesContra?.toString() || '0');
      setConvocatoria(editItem.convocatoria || []);
      setActa(editItem.acta || null);
    } else {
      setFecha(new Date().toLocaleDateString());
      setConvocatoria(players.map(p => ({
        id: p.id, name: p.name, role: p.role, estado: 'AS', 
        goles: 0, esCapitan: false, minutos: '0:00'
      })));
    }
  }, [editItem, players]);

  const cargarHistorialCrono = async () => {
    try {
      const data = await AsyncStorage.getItem('@Leganes_Amas_B_2025-26:historial_partidos');
      if (data) setListaSesiones(JSON.parse(data));
    } catch (e) { console.log("Error cargando historial"); }
  };

  const aplicarTiemposSesion = (sesion) => {
    setGolesFavor((sesion?.goles?.favor ?? 0).toString());
    setGolesContra((sesion?.goles?.contra ?? 0).toString());
    if (!rival) setRival(sesion.rival || '');

    const nuevaConv = convocatoria.map(p => {
      const s = sesion?.tiempos?.[p.id]?.reduce((a, b) => a + b, 0) || 0;
      const m = Math.floor(s / 60);
      const sc = s % 60;
      const tFormateado = `${m}:${sc < 10 ? '0' : ''}${sc}`;
      const conteoGoles = (sesion?.goles?.eventos || []).filter(ev => 
        ev.tipo === 'FAVOR' && String(ev.autorId) === String(p.id)
      ).length;

      return { ...p, minutos: tFormateado, goles: conteoGoles, estado: s > 0 ? 'AS' : p.estado };
    });
    setConvocatoria(nuevaConv);
    setModalVisible(false);
  };
// Función para tomar foto con la cámara
  const tomarFotoActa = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert("Permiso denegado", "Necesitamos acceso a la cámara para esto.");
      return;
    }

    let result = await ImagePicker.launchCameraAsync({
      mediaTypes: Images,
      quality: 0.7,
    });

    if (!result.canceled) {
      setActa({ uri: result.assets[0].uri, tipo: 'imagen' });
    }
  };

  // Función para seleccionar PDF o archivo
  const seleccionarArchivoActa = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        copyToCacheDirectory: true
      });

      if (!res.canceled) {
        const file = res.assets[0];
        setActa({ 
          uri: file.uri, 
          tipo: file.mimeType?.includes('pdf') ? 'archivo' : 'imagen' 
        });
      }
    } catch (err) {
      Alert.alert("Error", "No se pudo cargar el archivo.");
    }
  };
  const handleSave = async () => {
    if (!rival.trim()) return Alert.alert("Error", "Rival obligatorio");
    const data = {
      id: editItem?.id || Date.now().toString(),
      rival, fecha, lugar, tipo,
      golesFavor: parseInt(golesFavor) || 0,
      golesContra: parseInt(golesContra) || 0,
      convocatoria, acta 
    };
    const nuevos = editItem ? partidos.map(p => p.id === editItem.id ? data : p) : [data, ...partidos];
    await AsyncStorage.setItem('@Leganes_Amas_B_2025-26:partidos', JSON.stringify(nuevos));
    setPartidos(nuevos);
    onBack();
  };

  // 2. FUNCIÓN DE SEGURIDAD PARA ICONOS
  // Si FontAwesome falla, esto evita que la app se cierre
  const Icono = ({ name, size, color }) => {
    try {
      return <FontAwesome name={name} size={size} color={color} />;
    } catch (e) {
      return <Text style={{ color }}>•</Text>; 
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>ACTA DE PARTIDO</Text>
      
      <View style={styles.card}>
        <TextInput style={styles.input} placeholder="Rival" value={rival} onChangeText={setRival} placeholderTextColor="#666" />
        <View style={styles.row}>
          <TextInput style={[styles.input, {flex:1.5}]} value={fecha} onChangeText={setFecha} />
          <TouchableOpacity style={[styles.tab, lugar==='LOCAL' && styles.activeTab]} onPress={()=>setLugar('LOCAL')}><Text style={styles.tabTxt}>LOCAL</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.tab, lugar==='VISITANTE' && styles.activeTab]} onPress={()=>setLugar('VISITANTE')}><Text style={styles.tabTxt}>VISIT.</Text></TouchableOpacity>
        </View>
<Text style={styles.label}>TIPO DE COMPETICIÓN</Text>
<View style={styles.compFilterBar}>
  {['LIGA', 'COPA', 'AMISTOSO', 'OTRO'].map((t) => (
    <TouchableOpacity 
      key={t} 
      style={[
        styles.compFilterBtn, 
        tipo === t && styles.compFilterBtnActive,
        { borderColor: t === 'LIGA' ? '#00D4FF' : t === 'COPA' ? '#FFD700' : t === 'AMISTOSO' ? '#FF4444' : '#AAA' }
      ]} 
      onPress={() => setTipo(t)}
    >
      <Text style={styles.compFilterBtnTxt}>
        {t}
      </Text>
    </TouchableOpacity>
  ))}
</View>
        <View style={styles.row}>
          <View style={{flex:1}}><Text style={styles.label}>GOLES +</Text><TextInput style={styles.input} keyboardType="numeric" value={golesFavor} onChangeText={setGolesFavor}/></View>
          <View style={{flex:1}}><Text style={styles.label}>GOLES -</Text><TextInput style={styles.input} keyboardType="numeric" value={golesContra} onChangeText={setGolesContra}/></View>
          <TouchableOpacity style={styles.btnImport} onPress={() => setModalVisible(true)}>
            <Text style={styles.btnImportTxt}>🕒 IMPORTAR</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.labelComp}>DOCUMENTACIÓN:</Text>
      <View style={styles.actaRow}>
          {/* Botón de Cámara */}
          <TouchableOpacity 
            style={[styles.btnActa, acta?.tipo === 'imagen' && { borderColor: '#00FF00', borderWidth: 1 }]} 
            onPress={tomarFotoActa}
          >
            <Icono 
              name="camera" 
              size={16} 
              color={acta?.tipo === 'imagen' ? "#00FF00" : "#FFF"} 
            />
            <Text style={[styles.btnActaTxt, acta?.tipo === 'imagen' && { color: '#00FF00' }]}>
              {acta?.tipo === 'imagen' ? ' FOTO OK' : ' CÁMARA'}
            </Text>
          </TouchableOpacity>

          {/* Botón de Archivo/Galería */}
          <TouchableOpacity 
            style={[styles.btnActa, acta?.tipo === 'archivo' && { borderColor: '#00FF00', borderWidth: 1 }]} 
            onPress={seleccionarArchivoActa}
          >
            <Icono 
              name="file-pdf-o" 
              size={16} 
              color={acta?.tipo === 'archivo' ? "#00FF00" : "#FFF"} 
            />
            <Text style={[styles.btnActaTxt, acta?.tipo === 'archivo' && { color: '#00FF00' }]}>
              {acta?.tipo === 'archivo' ? ' DOC OK' : ' ARCHIVO'}
            </Text>
          </TouchableOpacity>
      </View>

      {/* Opción para borrar el acta si te equivocas */}
      {acta && (
        <TouchableOpacity onPress={() => setActa(null)}>
          <Text style={{ color: '#C62828', fontSize: 10, textAlign: 'center', marginTop: 8, fontWeight: 'bold' }}>
            🗑️ ELIMINAR ARCHIVO SELECCIONADO
          </Text>
        </TouchableOpacity>
      )}
    </View>

      {/* TABLA DE JUGADORES */}
      <View style={styles.headerTable}>
        <Text style={[styles.hLab, {flex: 2}]}>JUGADOR</Text>
        <Text style={[styles.hLab, {flex: 2.5}]}>ASISTENCIA (AS-AV-NA)</Text>
      </View>

      {convocatoria.map((p, idx) => (
        <View key={p.id} style={styles.pRow}>
          <Text style={styles.pName} numberOfLines={1}>{p.name}</Text>
          <View style={styles.asistContainer}>
            {['AS','AV','NA'].map(e => (
              <TouchableOpacity key={e} onPress={()=>{
                const nc = [...convocatoria]; nc[idx].estado = e; setConvocatoria(nc);
              }} style={[styles.miniBtn, p.estado===e && styles[`btn${e}`]]}><Text style={styles.miniBtnTxt}>{e}</Text></TouchableOpacity>
            ))}
          </View>
          <TextInput 
            style={styles.gInput} 
            keyboardType="numeric" 
            value={p.goles.toString()} 
            onChangeText={(v)=>{
              const nc = [...convocatoria]; nc[idx].goles = parseInt(v) || 0; setConvocatoria(nc);
            }} 
          />
          <Text style={styles.pMin}>{p.minutos}</Text>
        </View>
      ))}

      <TouchableOpacity style={styles.btnSave} onPress={handleSave}><Text style={styles.btnSaveTxt}>GUARDAR TODO</Text></TouchableOpacity>
      <TouchableOpacity style={[styles.btnCancel, {marginBottom: 50}]} onPress={onBack}><Text style={styles.btnCancelTxt}>CANCELAR</Text></TouchableOpacity>

      {/* MODAL IMPORTACIÓN */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>SELECCIONAR ACTA DEL CRONO</Text>
            <ScrollView style={{maxHeight: 300, marginVertical: 10}}>
              {listaSesiones.map((s, i) => (
                <TouchableOpacity key={i} style={styles.sesionItem} onPress={() => aplicarTiemposSesion(s)}>
                  <Text style={{color:'#FFF'}}>{s.rival} - {s.fecha}</Text>
                  <Icono name="chevron-right" size={14} color="#00aaff" />
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.btnCerrarModal} onPress={() => setModalVisible(false)}><Text style={{color:'#FFF'}}>CERRAR</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#001A33', padding: 15 },
  title: { color: '#FFF', fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginTop: 30, marginBottom: 15 },
  card: { backgroundColor: '#012E57', padding: 15, borderRadius: 12, marginBottom: 15 },
  input: { backgroundColor: '#001A33', color: '#FFF', padding: 10, borderRadius: 8, marginBottom: 8, fontSize: 13 },
  row: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  tab: { padding: 10, borderRadius: 8, backgroundColor: '#001A33', borderWidth: 1, borderColor: '#1565C0' },
  activeTab: { backgroundColor: '#1565C0' },
  tabTxt: { color: '#FFF', fontSize: 9, fontWeight: 'bold' },
  label: { color: '#00aaff', fontSize: 8, fontWeight: 'bold', marginBottom: 2 },
  labelComp: { color: '#00aaff', fontSize: 8, fontWeight: 'bold', marginBottom: 5, marginTop: 10 },
  
  // ESTILOS DE COMPETICIÓN (NUEVOS)
  compFilterBar: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    gap: 8, 
    marginTop: 5, 
    marginBottom: 15, 
    width: '100%' 
  },
  compFilterBtn: { 
    flex: 1, 
    paddingVertical: 10, 
    borderRadius: 8, 
    borderWidth: 1.5, 
    backgroundColor: '#001A33', 
    alignItems: 'center',
    justifyContent: 'center'
  },
  compFilterBtnActive: { 
    backgroundColor: '#1565C0', 
    borderColor: '#FFF' 
  },
  compFilterBtnTxt: { 
    color: '#FFF', 
    fontSize: 9, 
    fontWeight: 'bold' 
  },

  btnImport: { backgroundColor: '#2E7D32', padding: 12, borderRadius: 8, flex: 1, alignItems: 'center' },
  btnImportTxt: { color: '#FFF', fontWeight: 'bold', fontSize: 10 },
  actaRow: { flexDirection: 'row', gap: 10 },
  btnActa: { flex: 1, flexDirection: 'row', backgroundColor: '#34495E', padding: 10, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  btnActaTxt: { color: '#FFF', fontSize: 10, fontWeight: 'bold' },
  headerTable: { flexDirection: 'row', marginBottom: 5 },
  hLab: { color: '#1565C0', fontSize: 9, fontWeight: 'bold' },
  pRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#012E57', padding: 8, borderRadius: 8, marginBottom: 4 },
  pName: { color: '#FFF', fontSize: 11, flex: 2 },
  asistContainer: { flexDirection: 'row', gap: 2, flex: 2.5 },
  miniBtn: { padding: 5, backgroundColor: '#001A33', borderRadius: 4, width: 28, alignItems: 'center' },
  miniBtnTxt: { color: '#FFF', fontSize: 8, fontWeight: 'bold' },
  btnAS: { backgroundColor: '#2E7D32' }, 
  btnAV: { backgroundColor: '#E65100' }, 
  btnNA: { backgroundColor: '#C62828' },
  gInput: { backgroundColor: '#001A33', color: '#FFF', width: 30, textAlign: 'center', borderRadius: 4, fontSize: 11, marginLeft: 5 },
  pMin: { color: '#00aaff', fontSize: 10, flex: 1, textAlign: 'right' },
  btnSave: { backgroundColor: '#2E7D32', padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 15 },
  btnSaveTxt: { color: '#FFF', fontWeight: 'bold' },
  btnCancel: { backgroundColor: '#C62828', padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 10 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#012E57', width: '90%', borderRadius: 15, padding: 20 },
  modalTitle: { color: '#FFF', fontWeight: 'bold', textAlign: 'center' },
  sesionItem: { flexDirection: 'row', justifyContent: 'space-between', padding: 15, borderBottomWidth: 1, borderBottomColor: '#001A33' },
  btnCerrarModal: { backgroundColor: '#C62828', padding: 10, borderRadius: 8, marginTop: 10, alignItems: 'center' }
});