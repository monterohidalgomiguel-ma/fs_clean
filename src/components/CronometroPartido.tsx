import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, Modal, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FontAwesome } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export default function CronometroPartido({ config, rotacion, players, onBack }: any) {
  const duracionParte = parseInt(config?.duracionParte || '20') * 60;
  const totalPeriodos = parseInt(config?.numPartes || '2');

  const [seconds, setSeconds] = useState(duracionParte);
  const [isActive, setIsActive] = useState(false);
  const [periodoActual, setPeriodoActual] = useState(1);
  const [showResumen, setShowResumen] = useState(false);
  const [periodoTerminado, setPeriodoTerminado] = useState(false);

  const [enPista, setEnPista] = useState(rotacion?.enPista || []);
  const [enBanquillo, setEnBanquillo] = useState(
    rotacion?.convocados?.filter((id: string) => !rotacion.enPista.includes(id)) || []
  );
  const [jugadorSaliendo, setJugadorSaliendo] = useState<string | null>(null);

  const [golesFavor, setGolesFavor] = useState(0);
  const [golesContra, setGolesContra] = useState(0);
  const [eventosGoles, setEventosGoles] = useState<any[]>([]);

  const [tiemposPorPeriodo, setTiemposPorPeriodo] = useState(() => {
    const inicial: any = {};
    rotacion?.convocados?.forEach((id: string) => {
      inicial[id] = Array(totalPeriodos).fill(0);
    });
    return inicial;
  });

  useEffect(() => {
    let interval: any;
    if (isActive && seconds > 0) {
      interval = setInterval(() => {
        setSeconds(s => s - 1);
        setTiemposPorPeriodo((prev: any) => {
          const nuevo = { ...prev };
          enPista.forEach((id: string) => {
            if (nuevo[id]) {
              const copia = [...nuevo[id]];
              copia[periodoActual - 1] += 1;
              nuevo[id] = copia;
            }
          });
          return nuevo;
        });
      }, 1000);
    } else if (seconds === 0 && isActive) {
      setIsActive(false);
      if (periodoActual < totalPeriodos) setPeriodoTerminado(true);
      else setShowResumen(true);
    }
    return () => clearInterval(interval);
  }, [isActive, seconds, enPista, periodoActual]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec < 10 ? '0' : ''}${sec}`;
  };

  const getPlayerData = (id: string) => 
    players.find((p: any) => p.id === id) || { name: '?', number: '0', photo: null };

  const registrarGol = (idAutor: string | null, esContra = false) => {
    const minRelativo = Math.ceil((duracionParte - seconds) / 60);
    const minutoTotal = ((periodoActual - 1) * (duracionParte / 60)) + minRelativo;

    const nuevoEvento = {
      minuto: minutoTotal,
      periodo: periodoActual,
      tipo: esContra ? 'CONTRA' : 'FAVOR',
      autorId: idAutor,
      autor: esContra ? 'RIVAL' : getPlayerData(idAutor!).name,
      quinteto: enPista.map(id => getPlayerData(id).name).join(', ')
    };

    setEventosGoles([...eventosGoles, nuevoEvento]);
    if (esContra) setGolesContra(prev => prev + 1);
    else setGolesFavor(prev => prev + 1);
  };

  const exportarYCompartir = async () => {
    const filasTiempos = rotacion.convocados.map((id: string) => {
      const p = getPlayerData(id);
      const tiempos = tiemposPorPeriodo[id] || [];
      const total = tiempos.reduce((a: number, b: number) => a + b, 0);
      return `<tr>
        <td style="text-align:left">${p.number} - ${p.name}</td>
        ${tiempos.map((t: number) => `<td>${formatTime(t)}</td>`).join('')}
        <td style="font-weight:bold">${formatTime(total)}</td>
      </tr>`;
    }).join('');

    const html = `<html><head><style>
      body{font-family:sans-serif;padding:20px;font-size:12px}
      h1,h2{color:#012E57;text-align:center;margin:2px}
      table{width:100%;border-collapse:collapse;margin:15px 0}
      th,td{border:1px solid #CCC;padding:6px;text-align:center}
      th{background:#F2F2F2}
      .gol-item{border-bottom:1px solid #EEE;padding:5px 0}
    </style></head>
    <body>
      <h1>ACTA LEGANÉS AMAS B</h1>
      <h2>vs ${config.rival} | Resultado: ${golesFavor} - ${golesContra}</h2>
      <hr/>
      <h3>TIEMPOS POR PERIODO</h3>
      <table>
        <thead><tr><th>Jugador</th>${Array.from({ length: totalPeriodos }).map((_, i) => `<th>P${i + 1}</th>`).join('')}<th>TOTAL</th></tr></thead>
        <tbody>${filasTiempos}</tbody>
      </table>
      <h3>CRONOLOGÍA DE GOLES</h3>
      ${eventosGoles.map(g => `<div class="gol-item"><b>Min ${g.minuto}' [${g.tipo}]</b> - Autor: ${g.autor}<br/><i>Equipo en pista: ${g.quinteto}</i></div>`).join('')}
    </body></html>`;

    try {
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
    } catch (e) { Alert.alert("Error", "No se pudo exportar"); }
  };

  const finalizarYGuardar = async (soloSalir = false) => {
    if (!soloSalir) {
      const storageKey = `@V3_${config.rival.replace(/\s+/g, '_')}_historial`;
      const data = await AsyncStorage.getItem(storageKey);
      const historial = data ? JSON.parse(data) : [];

      await AsyncStorage.setItem(storageKey, JSON.stringify([...historial, {
        id: Date.now().toString(),
        rival: config.rival,
        fecha: config.fecha || new Date().toLocaleDateString(),
        tiempos: tiemposPorPeriodo,
        numPartes: totalPeriodos,
        goles: {
          favor: golesFavor,
          contra: golesContra,
          eventos: eventosGoles
        }
      }]));
      Alert.alert("Éxito", "Partido guardado en el historial");
    }
    onBack();
  };

  function renderJugadorCircular(id: string, onPress: () => void, borderCol: string) {
    const p = getPlayerData(id);
    const isSelected = jugadorSaliendo === id;
    const tiempo = tiemposPorPeriodo[id] ? tiemposPorPeriodo[id][periodoActual - 1] : 0;

    return (
      <TouchableOpacity key={id} style={styles.pItem} onPress={onPress}>
        <View style={[
          styles.pPhoto,
          { borderColor: isSelected ? '#FFD700' : borderCol, borderWidth: isSelected ? 3 : 2 }
        ]}>
          {p.photo ? (
            <Image source={{ uri: p.photo }} style={styles.img} resizeMode="cover" />
          ) : (
            <Text style={styles.pNum}>{p.number}</Text>
          )}
        </View>
        <Text style={styles.pName} numberOfLines={1}>{p.name}</Text>
        <Text style={styles.pTime}>{formatTime(tiempo)}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        {/* BOTÓN CANCELAR Y SALIR */}
        <TouchableOpacity 
            style={styles.btnExit} 
            onPress={() => Alert.alert("Salir", "¿Deseas cancelar el partido y volver?", [
                { text: "No" },
                { text: "Sí, salir", onPress: onBack }
            ])}
        >
          <FontAwesome name="times-circle" size={26} color="#FF4757" />
        </TouchableOpacity>

        <Text style={styles.headerPeriodo}>PERIODO {periodoActual}/{totalPeriodos}</Text>
        <View style={styles.scoreRow}>
          <View style={styles.scoreBox}><Text style={styles.scoreVal}>{golesFavor}</Text><Text style={styles.scoreTeam}>LEGA</Text></View>
          <Text style={styles.timer}>{formatTime(seconds)}</Text>
          <View style={styles.scoreBox}><Text style={[styles.scoreVal, { color: '#FF4757' }]}>{golesContra}</Text><Text style={styles.scoreTeam}>RIVAL</Text></View>
        </View>
        <View style={styles.headerControls}>
          <TouchableOpacity onPress={() => setIsActive(!isActive)} style={[styles.btnH, isActive ? styles.bgRed : styles.bgGreen]}><Text style={styles.btnText}>{isActive ? 'PAUSA' : 'INICIAR'}</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => registrarGol(null, true)} style={[styles.btnH, { backgroundColor: '#555' }]}><Text style={styles.btnText}>GOL RIVAL</Text></TouchableOpacity>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>GOL A FAVOR (TOCA JUGADOR)</Text>
        <View style={styles.grid}>{enPista.map(id => renderJugadorCircular(id, () => registrarGol(id), '#2E7D32'))}</View>
      </View>

      <ScrollView style={styles.scroll}>
        <Text style={styles.sectionTitle}>ROTACIÓN (SALE / ENTRA)</Text>
        <View style={styles.grid}>{enPista.map(id => renderJugadorCircular(id, () => setJugadorSaliendo(id), '#2E7D32'))}</View>
        <View style={styles.divider} />
        <View style={styles.grid}>{enBanquillo.map(id => renderJugadorCircular(id, () => {
          if (!jugadorSaliendo) return Alert.alert("Aviso", "Selecciona primero quién sale");
          setEnPista(enPista.map(pId => pId === jugadorSaliendo ? id : pId));
          setEnBanquillo(enBanquillo.map(bId => bId === id ? jugadorSaliendo : bId));
          setJugadorSaliendo(null);
        }, '#1565C0'))}</View>
      </ScrollView>

      <Modal visible={showResumen} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCont}>
            <Text style={styles.modalTitle}>INFORME FINAL</Text>
            <ScrollView style={{ width: '100%' }}>
              <Text style={styles.sub}>TIEMPOS POR JUGADOR Y PERIODO</Text>
              <ScrollView horizontal>
                <View style={styles.table}>
                  <View style={[styles.row, styles.tableHeader]}>
                    <Text style={[styles.cell, { width: 100, fontWeight: 'bold' }]}>JUGADOR</Text>
                    {Array.from({ length: totalPeriodos }).map((_, i) => (
                      <Text key={i} style={[styles.cell, { width: 45, fontWeight: 'bold' }]}>P{i + 1}</Text>
                    ))}
                    <Text style={[styles.cell, { width: 55, fontWeight: 'bold' }]}>TOTAL</Text>
                  </View>
                  {rotacion.convocados.map((id: string) => {
                    const total = tiemposPorPeriodo[id]?.reduce((a: number, b: number) => a + b, 0) || 0;
                    return (
                      <View key={id} style={styles.row}>
                        <Text style={[styles.cell, { width: 100, textAlign: 'left' }]}>{getPlayerData(id).name}</Text>
                        {tiemposPorPeriodo[id]?.map((t: number, idx: number) => (
                          <Text key={idx} style={[styles.cell, { width: 45 }]}>{formatTime(t)}</Text>
                        ))}
                        <Text style={[styles.cell, { width: 55, fontWeight: 'bold', color: '#1565C0' }]}>{formatTime(total)}</Text>
                      </View>
                    );
                  })}
                </View>
              </ScrollView>

              <Text style={[styles.sub, { marginTop: 20 }]}>DETALLE DE GOLES</Text>
              {eventosGoles.map((g, i) => (
                <View key={i} style={{ marginBottom: 8, padding: 5, backgroundColor: '#F9F9F9', borderRadius: 5 }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: g.tipo === 'FAVOR' ? '#2E7D32' : '#C62828' }}>
                    Min {g.minuto}' - {g.tipo === 'FAVOR' ? 'GOL PRO' : 'GOL CONTRA'} ({g.autor})
                  </Text>
                  <Text style={{ fontSize: 9, color: '#666' }}>Pista: {g.quinteto}</Text>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity style={styles.btnPdf} onPress={exportarYCompartir}>
              <FontAwesome name="share-alt" size={18} color="white" />
              <Text style={styles.btnTextPdf}> COMPARTIR / EXPORTAR</Text>
            </TouchableOpacity>

            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.btnM, { backgroundColor: '#2E7D32' }]} onPress={() => finalizarYGuardar(false)}><Text style={styles.btnText}>GUARDAR</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.btnM, { backgroundColor: '#C62828' }]} onPress={() => finalizarYGuardar(true)}><Text style={styles.btnText}>SALIR</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={periodoTerminado} transparent animationType="slide">
        <View style={styles.modalBg}><View style={styles.modalCont}>
          <Text style={styles.modalTitle}>FIN PERIODO {periodoActual}</Text>
          <TouchableOpacity style={[styles.btnM, { backgroundColor: '#1565C0', width: '100%', marginTop: 20 }]} onPress={() => { setSeconds(duracionParte); setPeriodoActual(p => p + 1); setPeriodoTerminado(false); }}>
            <Text style={styles.btnText}>INICIAR PERIODO {periodoActual + 1}</Text>
          </TouchableOpacity>
        </View></View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#001A33' },
  header: { backgroundColor: '#012E57', padding: 12, borderBottomWidth: 1, borderColor: '#1565C0' },
  btnExit: { position: 'absolute', left: 10, top: 10, zIndex: 10, padding: 5 },
  headerPeriodo: { color: '#00aaff', textAlign: 'center', fontSize: 10, fontWeight: 'bold' },
  scoreRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 5 },
  scoreBox: { alignItems: 'center', width: 60 },
  scoreVal: { color: '#FFD700', fontSize: 28, fontWeight: 'bold' },
  scoreTeam: { color: '#FFF', fontSize: 9 },
  timer: { color: '#FFF', fontSize: 38, fontWeight: 'bold', fontFamily: 'monospace' },
  headerControls: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  btnH: { paddingHorizontal: 20, paddingVertical: 8, borderRadius: 12 },
  bgGreen: { backgroundColor: '#2E7D32' },
  bgRed: { backgroundColor: '#D32F2F' },
  btnText: { color: '#FFF', fontWeight: 'bold', fontSize: 11 },
  section: { padding: 10, backgroundColor: '#00264d' },
  sectionTitle: { color: '#00aaff', fontSize: 9, fontWeight: 'bold', textAlign: 'center', marginVertical: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly' },
  pItem: { width: '19%', alignItems: 'center', marginBottom: 10 },
  pPhoto: { 
    width: 60, 
    height: 70, 
    borderRadius: 22, 
    backgroundColor: '#012E57', 
    justifyContent: 'center', 
    alignItems: 'center', 
    overflow: 'hidden' 
  },
  img: { width: '100%', height: '100%' },
  pNum: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
  pName: { color: '#FFF', fontSize: 8, marginTop: 4, textAlign: 'center' },
  pTime: { color: '#FFD700', fontSize: 10, fontWeight: 'bold' },
  divider: { height: 1, backgroundColor: '#1565C0', marginVertical: 10, opacity: 0.3, width: '100%' },
  scroll: { flex: 1, padding: 10 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center' },
  modalCont: { backgroundColor: '#FFF', width: '98%', padding: 15, borderRadius: 20, maxHeight: '90%', alignItems: 'center' },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#012E57', marginBottom: 15 },
  sub: { fontSize: 10, fontWeight: 'bold', color: '#1565C0', marginBottom: 5, alignSelf: 'flex-start' },
  table: { borderWidth: 1, borderColor: '#EEE' },
  row: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#EEE', padding: 5 },
  tableHeader: { backgroundColor: '#F5F5F5' },
  cell: { fontSize: 9, textAlign: 'center', color: '#333' },
  btnPdf: { backgroundColor: '#1565C0', padding: 12, borderRadius: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 15, width: '100%' },
  btnTextPdf: { color: '#FFF', fontWeight: 'bold', fontSize: 12 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 15, width: '100%' },
  btnM: { flex: 1, padding: 12, borderRadius: 10, alignItems: 'center' }
});