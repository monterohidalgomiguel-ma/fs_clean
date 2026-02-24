import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Modal, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { uploadPhotoToDrive } from '../services/googleSheetsService';

export default function Plantilla({ players, setPlayers, onBack }: { players: unknown[]; setPlayers: (p: unknown[]) => Promise<void>; onBack: () => void }) {
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  
  // Estados del formulario
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [nominal, setNominal] = useState('');           // nombre visible en la app
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [numeroLicencia, setNumeroLicencia] = useState('');
  const [edad, setEdad] = useState('');
  const [dorsal, setDorsal] = useState('');             // número de camiseta
  const [role, setRole] = useState('Jugador'); 
  const [posicion, setPosicion] = useState('Ala'); 
  const [photo, setPhoto] = useState(null);

  const posiciones = ['Portero', 'Cierre', 'Ala', 'Pívot'];

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert("Permiso denegado", "Se requiere acceso a la galería para subir fotos.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        setPhoto(result.assets[0].uri);
      }
    } catch (e) {
      Alert.alert("Error", "No se pudo abrir la galería. " + (e instanceof Error ? e.message : String(e)));
    }
  };

  const handleSave = async () => {
    if (!nombreCompleto.trim()) return Alert.alert("Error", "El nombre completo es obligatorio");
    if (!nominal.trim()) return Alert.alert("Error", "El nombre nominal es obligatorio");

    const playerId = editingId || Date.now().toString();
    let photoUrl = photo;
    if (photo && (String(photo).startsWith('file://') || String(photo).startsWith('content://'))) {
      setUploadingPhoto(true);
      try {
        let base64: string;
        try {
          base64 = await FileSystem.readAsStringAsync(photo, { encoding: FileSystem.EncodingType.Base64 });
        } catch (readErr) {
          // En Android, content:// a veces no es legible directamente; copiar a caché y leer
          const tempUri = `${FileSystem.cacheDirectory}plantilla_photo_${Date.now()}.jpg`;
          await FileSystem.copyAsync({ from: photo, to: tempUri });
          base64 = await FileSystem.readAsStringAsync(tempUri, { encoding: FileSystem.EncodingType.Base64 });
          await FileSystem.deleteAsync(tempUri, { idempotent: true });
        }
        if (!base64 || base64.length === 0) {
          Alert.alert("Error", "No se pudo leer la imagen. Prueba con otra foto.");
          setUploadingPhoto(false);
          return;
        }
        // Guardar copia en la memoria del móvil (persiste al cerrar la app)
        const dir = `${FileSystem.documentDirectory}player_photos`;
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
        const localPath = `${dir}/${playerId}.jpg`;
        await FileSystem.writeAsStringAsync(localPath, base64, { encoding: FileSystem.EncodingType.Base64 });
        photoUrl = localPath;

        // Subir también a Drive (respaldo)
        try {
          const res = await uploadPhotoToDrive(base64, nominal.trim());
          if (!res.success) {
            Alert.alert("Aviso", res.message || "La foto se guardó en el móvil pero no se pudo subir a Drive.");
          }
        } catch (_) {
          // La foto ya está guardada localmente; solo avisamos si falla Drive
          Alert.alert("Aviso", "La foto se guardó en el móvil pero no se pudo subir a Drive. Comprueba la conexión.");
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        Alert.alert("Error al guardar foto", msg || "Comprueba la conexión y vuelve a intentarlo.");
      } finally {
        setUploadingPhoto(false);
      }
    }

    const playerData = { 
      id: playerId, 
      name: nominal,
      number: role === 'Jugador' ? dorsal : '', 
      role,
      posicion: role === 'Jugador' ? posicion : 'Staff',
      photo: photoUrl,
      nombreCompleto,
      nominal,
      fechaNacimiento,
      numeroLicencia,
      edad
    };

    if (editingId) {
      await setPlayers(players.map(p => p.id === editingId ? playerData : p));
    } else {
      await setPlayers([...players, playerData]);
    }
    resetForm();
  };

  const resetForm = () => {
    setNombreCompleto(''); 
    setNominal(''); 
    setFechaNacimiento('');
    setNumeroLicencia('');
    setEdad('');
    setDorsal(''); 
    setRole('Jugador'); 
    setPosicion('Ala'); 
    setPhoto(null);
    setEditingId(null); 
    setModalVisible(false);
  };

  const startEdit = (p) => {
    setEditingId(p.id);
    // Recuperamos datos extendidos si existen; si no, usamos el shape antiguo
    setNombreCompleto(p.nombreCompleto || p.name || '');
    setNominal(p.nominal || p.name || '');
    setFechaNacimiento(p.fechaNacimiento || '');
    setNumeroLicencia(p.numeroLicencia || '');
    setEdad(p.edad || '');
    setDorsal(p.number || '');
    setRole(p.role);
    setPosicion(p.posicion || 'Ala');
    setPhoto(p.photo || null);
    setModalVisible(true);
  };

  const deletePlayer = (id) => {
    Alert.alert("Eliminar", "¿Borrar a este miembro de la plantilla?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Eliminar", style: "destructive", onPress: () => setPlayers(players.filter(p => p.id !== id)) }
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backTxt}>← VOLVER</Text>
      </TouchableOpacity>
      
      <Text style={styles.title}>MI PLANTILLA</Text>

      <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
        <Text style={styles.addBtnTxt}>+ AÑADIR JUGADOR / MONITOR</Text>
      </TouchableOpacity>

      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {players.map(p => {
          const visibleName = p.nominal || p.name || '';
          const inicial = visibleName ? visibleName[0].toUpperCase() : '?';
          return (
            <View key={p.id} style={[styles.card, p.role === 'Monitor' && styles.cardMonitor]}>
              <View style={styles.cardInfo}>
                <View style={styles.miniPhotoContainer}>
                  {p.photo ? (
                    <Image source={{ uri: p.photo }} style={styles.miniPhoto} />
                  ) : (
                    <Text style={styles.photoPlaceholderTxt}>{inicial}</Text>
                  )}
                </View>
                <View>
                  <Text style={styles.pName}>{visibleName}</Text>
                  <Text style={styles.pRole}>
                    {p.role === 'Jugador' ? `${p.posicion} | Nº ${p.number}` : 'Monitor / Staff'}
                  </Text>
                </View>
              </View>
              <View style={styles.actions}>
                <TouchableOpacity onPress={() => startEdit(p)} style={styles.editBtn}>
                  <Text style={styles.btnTxt}>EDITAR</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => deletePlayer(p.id)} style={styles.delBtn}>
                  <Text style={styles.btnTxt}>X</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalBg}>
          <ScrollView contentContainerStyle={styles.modalScroll}>
            <View style={styles.modalCont}>
              <Text style={styles.modalTitle}>{editingId ? "EDITAR PERFIL" : "NUEVA FICHA"}</Text>
              
              <TouchableOpacity style={styles.photoCircle} onPress={pickImage}>
                {photo ? (
                  <Image source={{ uri: photo }} style={styles.fullPhoto} />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Text style={styles.upTxt}>SUBIR</Text>
                    <Text style={styles.upTxt}>FOTO</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* nombreCompleto */}
              <TextInput
                style={styles.input}
                placeholder="Nombre completo (DNI / ficha)"
                value={nombreCompleto}
                onChangeText={setNombreCompleto}
                placeholderTextColor="#999"
              />

              {/* nominal */}
              <TextInput
                style={styles.input}
                placeholder="Nombre nominal visible en la app"
                value={nominal}
                onChangeText={setNominal}
                placeholderTextColor="#999"
              />

              {/* fechaNacimiento */}
              <TextInput
                style={styles.input}
                placeholder="Fecha de nacimiento (ej: 01/01/2010)"
                value={fechaNacimiento}
                onChangeText={setFechaNacimiento}
                placeholderTextColor="#999"
              />

              {/* numeroLicencia */}
              <TextInput
                style={styles.input}
                placeholder="Número de licencia federativa"
                value={numeroLicencia}
                onChangeText={setNumeroLicencia}
                placeholderTextColor="#999"
              />

              {/* edad */}
              <TextInput
                style={styles.input}
                placeholder="Edad (años)"
                value={edad}
                onChangeText={setEdad}
                keyboardType="numeric"
                placeholderTextColor="#999"
              />

              <View style={styles.roleRow}>
                {['Jugador', 'Monitor'].map(r => (
                  <TouchableOpacity key={r} style={[styles.roleBtn, role === r && styles.roleActive]} onPress={() => setRole(r)}>
                    <Text style={[styles.roleTxt, role === r && {color:'#FFF'}]}>{r}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {role === 'Jugador' && (
                <View style={{width: '100%'}}>
                  {/* dorsal */}
                  <TextInput
                    style={styles.input}
                    placeholder="Dorsal / Número"
                    value={dorsal}
                    onChangeText={setDorsal}
                    keyboardType="numeric"
                    placeholderTextColor="#999"
                  />
                  <Text style={styles.label}>POSICIÓN EN EL CAMPO:</Text>
                  <View style={styles.posRow}>
                    {posiciones.map(pos => (
                      <TouchableOpacity key={pos} style={[styles.posBtn, posicion === pos && styles.posActive]} onPress={() => setPosicion(pos)}>
                        <Text style={[styles.posTxt, posicion === pos && {color:'#FFF'}]}>{pos}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={uploadingPhoto}>
                <Text style={styles.saveBtnTxt}>{uploadingPhoto ? 'SUBIENDO FOTO...' : 'GUARDAR EN PLANTILLA'}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity onPress={resetForm}>
                <Text style={styles.cancelTxt}>CANCELAR</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#001A33', padding: 20 },
  backBtn: { marginBottom: 15 }, 
  backTxt: { color: '#1565C0', fontWeight: 'bold' },
  title: { color: '#FFF', fontSize: 26, fontWeight: '900', marginBottom: 20 },
  addBtn: { backgroundColor: '#1565C0', padding: 16, borderRadius: 12, alignItems: 'center' },
  addBtnTxt: { color: '#FFF', fontWeight: 'bold' },
  list: { marginTop: 15 },
  card: { backgroundColor: '#012E57', padding: 12, borderRadius: 15, marginBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardMonitor: { borderLeftWidth: 5, borderLeftColor: '#FF6D00' },
  cardInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  miniPhotoContainer: { width: 45, height: 45, borderRadius: 22.5, backgroundColor: '#001A33', justifyContent: 'center', alignItems: 'center', marginRight: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#1565C0' },
  miniPhoto: { width: 45, height: 45 },
  photoPlaceholderTxt: { color: '#1565C0', fontWeight: 'bold', fontSize: 18 },
  pName: { color: '#FFF', fontWeight: 'bold', fontSize: 16 },
  pRole: { color: '#1565C0', fontSize: 11, fontWeight: '600' },
  actions: { flexDirection: 'row' },
  editBtn: { backgroundColor: '#2E7D32', padding: 10, borderRadius: 8, marginRight: 5 },
  delBtn: { backgroundColor: '#B71C1C', padding: 10, borderRadius: 8 },
  btnTxt: { color: '#FFF', fontSize: 10, fontWeight: 'bold' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)' },
  modalScroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 40 },
  modalCont: { backgroundColor: '#FFF', width: '90%', padding: 25, borderRadius: 25, alignItems: 'center' },
  modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 20, color: '#001A33' },
  photoCircle: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#F0F0F0', justifyContent: 'center', alignItems: 'center', marginBottom: 20, overflow: 'hidden', borderWidth: 2, borderColor: '#1565C0' },
  fullPhoto: { width: 100, height: 100 },
  photoPlaceholder: { alignItems: 'center' },
  upTxt: { fontSize: 10, color: '#1565C0', fontWeight: 'bold' },
  input: { borderBottomWidth: 1, borderColor: '#CCC', padding: 10, marginBottom: 20, color: '#000', width: '100%', fontSize: 16 },
  label: { alignSelf: 'flex-start', fontSize: 11, color: '#666', fontWeight: 'bold', marginBottom: 10 },
  roleRow: { flexDirection: 'row', marginBottom: 20 },
  roleBtn: { flex: 1, padding: 12, alignItems: 'center', backgroundColor: '#F0F0F0', marginHorizontal: 5, borderRadius: 10 },
  roleActive: { backgroundColor: '#1565C0' },
  roleTxt: { fontWeight: 'bold', fontSize: 12, color: '#666' },
  posRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 25 },
  posBtn: { width: '48%', padding: 12, backgroundColor: '#F0F0F0', marginBottom: 10, borderRadius: 10, alignItems: 'center' },
  posActive: { backgroundColor: '#2E7D32' },
  posTxt: { fontSize: 11, fontWeight: 'bold', color: '#666' },
  saveBtn: { backgroundColor: '#1565C0', padding: 18, borderRadius: 15, alignItems: 'center', width: '100%', elevation: 5 },
  saveBtnTxt: { color: '#FFF', fontWeight: 'bold', fontSize: 16 },
  cancelTxt: { color: '#B71C1C', marginTop: 20, fontWeight: 'bold' }
});
