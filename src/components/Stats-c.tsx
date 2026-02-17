import React, { useState, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, Modal, Image, Linking } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { FontAwesome } from '@expo/vector-icons';

// --- CONFIGURACIÓN DE MEDIDAS ---
const ROW_HEIGHT = 50;
const FIX_NAME_W = 110;
const ENT_COL_W = 90;
const MATCH_COL_W = 210;
const SUB_COL_W = 52.5;
const GLOB_COL_W = 85;

export default function Stats({ players = [], entrenos = [], partidos = [], onBack, onEditSession, onDeleteSession }) {
  const [activeTab, setActiveTab] = useState('RESUMEN');
  const [viewingActa, setViewingActa] = useState(null);

  const leftRef = useRef(null);
  const rightRef = useRef(null);
  const activeScroll = useRef(null);

  const abrirActa = async (acta) => {
    if (!acta || !acta.uri) {
      Alert.alert("Error", "No hay archivo.");
      return;
    }
    try {
      if (acta.tipo === 'archivo') await Linking.openURL(acta.uri);
      else setViewingActa(acta);
    } catch (e) {
      Alert.alert("Error", "No se pudo abrir el acta.");
    }
  };

  const listaJugadores = useMemo(() => players.filter(p => p.role === 'Jugador'), [players]);
  const listaStaff = useMemo(() => players.filter(p => p.role === 'Monitor'), [players]);

  const todasLasComps = useMemo(() => {
    const existentes = [...new Set(partidos.map(p => p.tipo?.toUpperCase() || 'LIGA'))];
    const base = ['LIGA', 'COPA', 'AMISTOSO'];
    return [...new Set([...base, ...existentes])];
  }, [partidos]);

  const statsCalculadas = useMemo(() => {
    const ordenarPorFecha = (a, b) => {
      const [diaA, mesA, anioA] = (a.fecha || '01/01/1970').split('/').map(Number);
const [diaB, mesB, anioB] = (b.fecha || '01/01/1970').split('/').map(Number);
      return new Date(anioA, mesA - 1, diaA) - new Date(anioB, mesB - 1, diaB);
    };

    const entrenosOrdenados = [...entrenos].sort(ordenarPorFecha);
    const partidosOrdenados = [...partidos].sort(ordenarPorFecha);

    const procesarLista = (lista) => lista.map(jug => {
      let global = { ent: 0, par: 0, gol: 0, cap: 0, minSegundos: 0, minStr: "0:00" };
      global.ent = entrenosOrdenados.filter(e => e.asistencia?.find(a => a.id === jug.id && a.estado === 'AS')).length;

      const porComp = todasLasComps.map(c => {
        let s = { nombre: c, par: 0, gol: 0, cap: 0, minSeg: 0 };
        partidosOrdenados.filter(p => (p.tipo?.toUpperCase() || 'LIGA') === c).forEach(p => {
          const reg = p.convocatoria?.find(conv => conv.id === jug.id);
          if (reg && reg.estado === 'AS') {
            s.par++; global.par++;
            s.gol += parseInt(reg.goles) || 0; global.gol += parseInt(reg.goles) || 0;
            if (reg.esCapitan) { s.cap++; global.cap++; }
            const [m, seg] = (reg.minutos || "0:00").split(':').map(Number);
            const totalSeg = (m * 60) + (seg || 0);
            s.minSeg += totalSeg; global.minSegundos += totalSeg;
          }
        });
        return s;
      });

      const mins = Math.floor(global.minSegundos / 60);
      const secs = global.minSegundos % 60;
      global.minStr = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
      return { id: jug.id, name: jug.name, global, porComp };
    });

    return {
      jugadores: procesarLista(listaJugadores),
      staff: procesarLista(listaStaff),
      resComp: todasLasComps.map(c => {
        let res = { nombre: c, j: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0 };
        partidos.filter(p => (p.tipo?.toUpperCase() || 'LIGA') === c).forEach(part => {
          res.j++;
          const gf = parseInt(part.golesFavor) || 0;
          const gc = parseInt(part.golesContra) || 0;
          res.gf += gf; res.gc += gc;
          if (gf > gc) res.g++; else if (gf === gc) res.e++; else res.p++;
        });
        return res;
      }),
      local: partidos.filter(p => p.lugar === 'LOCAL').reduce((acc, p) => {
        acc.j++; const gf=parseInt(p.golesFavor)||0, gc=parseInt(p.golesContra)||0;
        acc.gf+=gf; acc.gc+=gc; if(gf>gc)acc.g++; else if(gf===gc)acc.e++; else acc.p++;
        return acc;
      }, {nombre:'LOCAL', j:0, g:0, e:0, p:0, gf:0, gc:0}),
      visita: partidos.filter(p => p.lugar === 'VISITANTE').reduce((acc, p) => {
        acc.j++; const gf=parseInt(p.golesFavor)||0, gc=parseInt(p.golesContra)||0;
        acc.gf+=gf; acc.gc+=gc; if(gf>gc)acc.g++; else if(gf===gc)acc.e++; else acc.p++;
        return acc;
      }, {nombre:'VISITANTE', j:0, g:0, e:0, p:0, gf:0, gc:0})
    };
  }, [listaJugadores, listaStaff, entrenos, partidos, todasLasComps]);

  const handleExport = async () => {
    try {
      let html = `<html><head><style>
        body{font-family:sans-serif;} h2{color:#012E57;} table{width:100%; border-collapse:collapse;} th,td{border:1px solid #ccc; padding:4px; font-size:10px;}
        th{background:#012E57;color:#fff;} .name-col{text-align:left; background:#F2F2F2;}
      </style></head><body>`;
      html += `<h2>Estadísticas del equipo</h2>`;
      html += `<table><tr><th>Jugador</th><th>Entren.</th><th>Partidos</th><th>Goles</th></tr>`;
      statsCalculadas.jugadores.forEach(j => {
        html += `<tr><td>${j.name}</td><td>${j.global.ent}</td><td>${j.global.par}</td><td>${j.global.gol}</td></tr>`;
      });
      html += `</table></body></html>`;

      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri);
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "No se pudo exportar el PDF.");
    }
  };

  const renderFilaDatos = (p, idx, isStaff) => {
    const listaBusqueda = isStaff ? statsCalculadas.staff : statsCalculadas.jugadores;
    const s = listaBusqueda.find(item => item.id === p.id);
    if (!s) return null;
    const totalE = entrenos.length; const totalP = partidos.length;

    if (activeTab === 'RESUMEN') {
      const pEnt = totalE>0?Math.round((s.global.ent/totalE)*100):0;
      const pPar = totalP>0?Math.round((s.global.par/totalP)*100):0;
      const pGlob=(totalE+totalP)>0?Math.round(((s.global.ent+s.global.par)/(totalE+totalP))*100):0;
      const cols=[`${s.global.ent}/${totalE}`, `${pEnt}%`, `${s.global.par}/${totalP}`, `${pPar}%`, `${pGlob}%`, s.global.gol, s.global.cap, s.global.minStr];
      return <View key={p.id} style={[styles.dataRow,{height:ROW_HEIGHT}]}>
        {cols.map((v,i)=><View key={i} style={[styles.cell,{width:GLOB_COL_W}]}><Text style={[styles.globC]}>{v}</Text></View>)}
      </View>;
    }

    return <View key={p.id} style={[styles.dataRow,{height:ROW_HEIGHT}]}>
      {(activeTab==='ENTRENOS'?entrenos:partidos).map(item=>{
        const st = activeTab==='ENTRENOS'? (item.asistencia||[]).find(a=>a.id===p.id) : (item.convocatoria||[]).find(a=>a.id===p.id);
        return <View key={item.id} style={[styles.cell,{width:activeTab==='ENTRENOS'?ENT_COL_W:MATCH_COL_W}]}><Text style={styles.globC}>{st?.estado||'-'}</Text></View>;
      })}
    </View>;
  };

  const renderTabAsistencia = () => {
    return (
      <View style={{flex:1, flexDirection:'row'}}>
        <View style={{width:FIX_NAME_W, backgroundColor:'#001A33', borderRightWidth:1, borderColor:'#1565C0'}}>
          <ScrollView ref={leftRef} bounces={false} showsVerticalScrollIndicator={false}>
            <View style={styles.sectHeader}><Text style={styles.sectTitle}>JUGADORES</Text></View>
            {listaJugadores.map(p=><View key={p.id} style={[styles.nameRow,{height:ROW_HEIGHT}]}><Text style={styles.nameTxt}>{p.name}</Text></View>)}
            <View style={styles.sectHeader}><Text style={styles.sectTitle}>STAFF</Text></View>
            {listaStaff.map(p=><View key={p.id} style={[styles.nameRow,{height:ROW_HEIGHT}]}><Text style={styles.nameTxt}>{p.name}</Text></View>)}
          </ScrollView>
        </View>
        <ScrollView horizontal bounces={false}>
          <ScrollView ref={rightRef} bounces={false} showsVerticalScrollIndicator={false}>
            {listaJugadores.map(p=>renderFilaDatos(p,0,false))}
            {listaStaff.map(p=>renderFilaDatos(p,0,true))}
          </ScrollView>
        </ScrollView>
      </View>
    );
  };

  const renderTabFinal = () => <View style={{padding:10}}><Text style={{color:'#FFF'}}>FINAL TAB CONTENT (Competición y resumen)</Text></View>;

  return (
    <View style={styles.container}>
      <View style={styles.headerNav}>
        <TouchableOpacity onPress={onBack}><Text style={styles.backBtnTxt}>← VOLVER</Text></TouchableOpacity>
        <Text style={styles.title}>ESTADÍSTICAS</Text>
        <TouchableOpacity onPress={handleExport}><Text style={styles.backBtnTxt}>EXPORTAR PDF</Text></TouchableOpacity>
      </View>

      <View style={styles.tabBar}>
        {['RESUMEN','ENTRENOS','PARTIDOS','FINAL'].map(t=>(
          <TouchableOpacity key={t} onPress={()=>setActiveTab(t)} style={[styles.tabBtn, activeTab===t && styles.tabActive]}>
            <Text style={styles.tabTxt}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {activeTab==='FINAL'?renderTabFinal():renderTabAsistencia()}

      <Modal visible={!!viewingActa} transparent animationType="slide">
        <View style={styles.modalBack}>
          <View style={styles.modalContent}>
            <TouchableOpacity onPress={()=>setViewingActa(null)} style={styles.closeModal}><Text style={{color:'#FFF'}}>X</Text></TouchableOpacity>
            {viewingActa?.uri ? (
  <Image 
    source={{ uri: viewingActa.uri || '' }} 
    style={{ width: '100%', height: '70%', borderRadius: 10 }} 
    resizeMode="contain" 
  />
) : null}

          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container:{flex:1, backgroundColor:'#001A33'},
  headerNav:{flexDirection:'row', justifyContent:'space-between', alignItems:'center', padding:10, backgroundColor:'#012E57'},
  backBtnTxt:{color:'#FFF', fontWeight:'bold'},
  title:{color:'#FFF', fontSize:16, fontWeight:'bold'},
  tabBar:{flexDirection:'row', backgroundColor:'#012E57'},
  tabBtn:{flex:1, padding:10, alignItems:'center'},
  tabActive:{borderBottomWidth:2, borderBottomColor:'#00FF00'},
  tabTxt:{color:'#FFF', fontWeight:'bold'},
  dataRow:{flexDirection:'row'},
  cell:{justifyContent:'center', alignItems:'center', borderRightWidth:1, borderColor:'#1565C0'},
  globC:{color:'#FFF', fontSize:10},
  sectHeader:{backgroundColor:'#E3F2FD', padding:5},
  sectTitle:{fontSize:12, fontWeight:'bold', color:'#012E57'},
  nameRow:{justifyContent:'center', paddingLeft:5},
  nameTxt:{color:'#FFF', fontSize:10},
  modalBack:{flex:1, backgroundColor:'rgba(0,0,0,0.7)', justifyContent:'center', alignItems:'center'},
  modalContent:{backgroundColor:'#001A33', width:'90%', padding:10, borderRadius:8},
  closeModal:{position:'absolute', top:5, right:5, padding:5, zIndex:10},
});
