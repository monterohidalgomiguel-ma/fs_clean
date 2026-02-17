import React, { useState, useEffect } from 'react';
import { View, StyleSheet, StatusBar } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SplashScreen from 'expo-splash-screen';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// --- IMPORTACIÓN DE COMPONENTES ---
import MenuPrincipal from './src/components/MenuPrincipal';
import Plantilla from './src/components/Plantilla';
import Pizarra from './src/components/Pizarra';
import Partidos from './src/components/Partidos';
import Stats from './src/components/Stats';
import SelectorEquipo from './src/components/SelectorEquipo';
import Entrenamientos from './src/components/Entrenamientos'; 
import ConfigurarPartido from './src/components/ConfigurarPartido';
import CronometroPartido from './src/components/CronometroPartido';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [screen, setScreen] = useState('SELECTOR'); 
  const [isLoaded, setIsLoaded] = useState(false);
  const [players, setPlayers] = useState([]);
  const [partidos, setPartidos] = useState([]);
  const [entrenos, setEntrenos] = useState([]);
  const [editItem, setEditItem] = useState(null);
  
  // ✅ CAMBIO AQUÍ: Valores por defecto solicitados
  const [equipo, setEquipo] = useState('Leganes Amas');
  const [temporada, setTemporada] = useState('2025-26');

  const [activeMatchData, setActiveMatchData] = useState(null);

  // --- PROTECCIÓN ANTI-CRASH ---
  // Si por alguna razón 'equipo' es null al inicio, usamos el valor por defecto
  const nombreSeguro = equipo || 'Leganes_Amas';
  
  // Generamos el prefijo de guardado: @Leganes_Amas_2025-26:
  const prefijo = `@${nombreSeguro.replace(/\s+/g, '_')}_${temporada}:`;

  useEffect(() => {
    async function loadAllData() {
      try {
        const [resP, resPar, resEnt] = await Promise.all([
          AsyncStorage.getItem(`${prefijo}players`),
          AsyncStorage.getItem(`${prefijo}partidos`),
          AsyncStorage.getItem(`${prefijo}entrenos`)
        ]);
        if (resP) setPlayers(JSON.parse(resP));
        if (resPar) setPartidos(JSON.parse(resPar));
        if (resEnt) setEntrenos(JSON.parse(resEnt));
      } catch (e) {
        console.error("Error en carga:", e);
      } finally {
        setIsLoaded(true);
        setTimeout(async () => { 
          await SplashScreen.hideAsync().catch(() => {}); 
        }, 200);
      }
    }
    loadAllData();
  }, [prefijo]);

  const savePlayers = async (d) => { setPlayers(d); await AsyncStorage.setItem(`${prefijo}players`, JSON.stringify(d)); };
  const savePartidos = async (d) => { setPartidos(d); await AsyncStorage.setItem(`${prefijo}partidos`, JSON.stringify(d)); };
  const saveEntrenos = async (d) => { setEntrenos(d); await AsyncStorage.setItem(`${prefijo}entrenos`, JSON.stringify(d)); };

  if (!isLoaded) return null;

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <View style={styles.container}>
          <StatusBar barStyle="light-content" backgroundColor="#001A33" />

          {screen === 'SELECTOR' && (
            <SelectorEquipo onConfirm={(d) => { setEquipo(d.equipo); setTemporada(d.temporada); setScreen('MENU'); }} />
          )}
          
          {screen === 'MENU' && (
            <MenuPrincipal onSelect={setScreen} equipoNombre={equipo} temporadaNombre={temporada} />
          )}

          {screen === 'PLANTILLA' && (
            <Plantilla players={players} setPlayers={savePlayers} onBack={() => setScreen('MENU')} />
          )}

          {screen === 'ENTRENAMIENTOS' && (
            <Entrenamientos 
              players={players} entrenos={entrenos} setEntrenos={saveEntrenos} 
              editItem={editItem} onBack={() => { setEditItem(null); setScreen('MENU'); }} 
            />
          )}

          {screen === 'NUEVO_PARTIDO' && (
            <Partidos 
              players={players} partidos={partidos} setPartidos={savePartidos} 
              editItem={editItem} onBack={() => { setEditItem(null); setScreen('MENU'); }} 
            />
          )}

          {screen === 'PIZARRA' && (
            <Pizarra players={players} setPlayers={savePlayers} onBack={() => setScreen('MENU')} />
          )}

          {screen === 'STATS' && (
            <Stats 
              players={players} entrenos={entrenos} partidos={partidos} onBack={() => setScreen('MENU')} 
              onEditSession={(item, tipo) => { setEditItem(item); setScreen(tipo === 'ENT' ? 'ENTRENAMIENTOS' : 'NUEVO_PARTIDO'); }}
              onDeleteSession={(id, tipo) => {
                if(tipo === 'ENT') saveEntrenos(entrenos.filter(e => e.id !== id));
                else savePartidos(partidos.filter(p => p.id !== id));
              }}
            />
          )}

          {screen === 'CONFIG_PARTIDO' && (
            <ConfigurarPartido 
              players={players} 
              onBack={() => setScreen('MENU')}
              onStartMatch={(config, rotacion) => {
                setActiveMatchData({ config, rotacion });
                setScreen('CRONOMETRO');
              }}
            />
          )}

          {screen === 'CRONOMETRO' && (
            <CronometroPartido 
              config={activeMatchData?.config}
              rotacion={activeMatchData?.rotacion}
              players={players}
              onBack={() => setScreen('MENU')}
            />
          )}
        </View>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#001A33' } });