import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, StatusBar, Text, TouchableOpacity, Alert, BackHandler, Platform } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { loadLocalData, savePlayers as persistPlayers, savePartidos as persistPartidos, saveEntrenos as persistEntrenos, saveEventosCalendario as persistEventosCalendario, getFirstRunDone, setFirstRunDone, setStorageMode } from './src/storage/localStorage';
import { buildStorageKey } from './src/storage/storageKeys';

import MenuPrincipal from './src/components/MenuPrincipal';
import Plantilla from './src/components/Plantilla';
import Pizarra from './src/components/Pizarra';
import Partidos from './src/components/Partidos';
import Stats from './src/components/Stats';
import SelectorEquipo from './src/components/SelectorEquipo';
import Entrenamientos from './src/components/Entrenamientos';
import ConfigurarPartido from './src/components/ConfigurarPartido';
import CronometroPartido from './src/components/CronometroPartido';
import Calendario from './src/components/Calendario';
import Ayuda from './src/components/Ayuda';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [screen, setScreen] = useState('SELECTOR');
  const [isLoaded, setIsLoaded] = useState(false);
  const [players, setPlayers] = useState<unknown[]>([]);
  const [partidos, setPartidos] = useState<unknown[]>([]);
  const [entrenos, setEntrenos] = useState<unknown[]>([]);
  const [eventosCalendario, setEventosCalendario] = useState<unknown[]>([]);
  const [editItem, setEditItem] = useState<unknown>(null);
  const [equipo, setEquipo] = useState('');
  const [temporada, setTemporada] = useState('');
  const [activeMatchData, setActiveMatchData] = useState<{ config: unknown; rotacion: unknown } | null>(null);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    getFirstRunDone().then((done) => {
      if (cancelled || done) return;
      Alert.alert(
        '¿Dónde desea guardar los datos?',
        'Elija cómo quiere usar la aplicación.',
        [
          { text: 'Solo en el teléfono', onPress: () => { setStorageMode('local'); setFirstRunDone(); } },
          { text: 'Solo en la nube', onPress: () => { setStorageMode('cloud'); setFirstRunDone(); Alert.alert('Información', 'Exporte e importe desde Menú → Gestión de datos con su cuenta de Google Sheets.'); } },
          { text: 'Ambos', onPress: () => { setStorageMode('both'); setFirstRunDone(); Alert.alert('Información', 'Los datos se guardan en el teléfono y puede sincronizar con Google Sheets desde Gestión de datos.'); } },
        ]
      );
    });
    return () => { cancelled = true; };
  }, [isLoaded]);

  useEffect(() => {
    if (!equipo || !temporada) return;
    let cancelled = false;
    loadLocalData(equipo, temporada).then((data) => {
      if (cancelled) return;
      setPlayers(data.players);
      setPartidos(data.partidos);
      setEntrenos(data.entrenos);
      setEventosCalendario(data.eventosCalendario ?? []);
    }).catch((e) => {
      if (!cancelled) console.warn('Error loading local data', e);
    });
    return () => { cancelled = true; };
  }, [equipo, temporada]);

  const savePlayers = useCallback(async (newPlayers: unknown[]) => {
    setPlayers(newPlayers);
    await persistPlayers(equipo, temporada, newPlayers);
  }, [equipo, temporada]);

  const savePartidos = useCallback(async (newPartidos: unknown[]) => {
    setPartidos(newPartidos);
    await persistPartidos(equipo, temporada, newPartidos);
  }, [equipo, temporada]);

  const saveEntrenos = useCallback(async (newEntrenos: unknown[]) => {
    setEntrenos(newEntrenos);
    await persistEntrenos(equipo, temporada, newEntrenos);
  }, [equipo, temporada]);

  const saveEventosCalendario = useCallback(async (newEventos: unknown[]) => {
    setEventosCalendario(newEventos);
    await persistEventosCalendario(equipo, temporada, newEventos);
  }, [equipo, temporada]);

  if (!isLoaded) return null;

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <View style={styles.container}>
          <StatusBar barStyle="light-content" backgroundColor="#012E57" />
          
          {screen === 'SELECTOR' && (
            <SelectorEquipo onConfirm={({ equipo: eq, temporada: temp }) => { setEquipo(eq); setTemporada(temp); setScreen('MENU'); }} />
          )}

          {screen === 'MENU' && (
            <MenuPrincipal
              equipoNombre={equipo}
              temporadaNombre={temporada}
              onSelect={setScreen}
              onExit={() => {
                if (Platform.OS === 'android') {
                  BackHandler.exitApp();
                } else {
                  Alert.alert('Salir', 'En iOS, desliza hacia arriba desde la parte inferior para cerrar la app.', [{ text: 'Entendido' }]);
                }
              }}
              players={players}
              partidos={partidos}
              entrenos={entrenos}
              savePlayers={savePlayers}
              savePartidos={savePartidos}
              saveEntrenos={saveEntrenos}
              onCambioEquipo={({ equipo: eq, temporada: temp }) => { setEquipo(eq); setTemporada(temp); setScreen('MENU'); }}
            />
          )}

          {screen === 'PLANTILLA' && (
            <Plantilla players={players} setPlayers={savePlayers} onBack={() => setScreen('MENU')} />
          )}

          {screen === 'ENTRENAMIENTOS' && (
            <Entrenamientos
              players={players}
              entrenos={entrenos}
              setEntrenos={saveEntrenos}
              editItem={editItem}
              onBack={() => { setEditItem(null); setScreen('MENU'); }}
            />
          )}

          {(screen === 'PARTIDOS' || screen === 'NUEVO_PARTIDO') && (
            <Partidos
              players={players}
              partidos={partidos}
              setPartidos={savePartidos}
              editItem={editItem}
              storageKeyBase={buildStorageKey(equipo, temporada)}
              onBack={() => { setEditItem(null); setScreen('MENU'); }}
            />
          )}

          {screen === 'PIZARRA' && (
            <Pizarra players={players} setPlayers={savePlayers} onBack={() => setScreen('MENU')} />
          )}

          {screen === 'STATS' && (
            <Stats
              players={players}
              partidos={partidos}
              entrenos={entrenos}
              onBack={() => setScreen('MENU')}
              onEditSession={(item, tipo) => {
                setEditItem(item);
                setScreen(tipo === 'ENT' ? 'ENTRENAMIENTOS' : 'NUEVO_PARTIDO');
              }}
              onDeleteSession={(id, tipo) => {
                if (tipo === 'ENT') saveEntrenos(entrenos.filter((e) => e.id !== id));
                else savePartidos(partidos.filter((p) => p.id !== id));
              }}
            />
          )}

          {screen === 'AYUDA' && (
            <Ayuda onBack={() => setScreen('MENU')} />
          )}

          {screen === 'CALENDARIO' && (
            <Calendario
              partidos={partidos}
              setPartidos={savePartidos}
              eventosCalendario={eventosCalendario}
              setEventosCalendario={saveEventosCalendario}
              players={players}
              onBack={() => setScreen('MENU')}
              onVerPartido={(id) => {
                if (String(id).startsWith('ev_')) return;
                const p = partidos.find((x) => String(x?.id) === id);
                setEditItem(p ?? null);
                setScreen('NUEVO_PARTIDO');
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

          {/* CRONÓMETRO CON PROTECCIÓN TOTAL */}
          {screen === 'CRONOMETRO' && (
            activeMatchData ? (
              <CronometroPartido 
                config={activeMatchData.config}
                rotacion={activeMatchData.rotacion}
                players={players}
                storageKeyBase={buildStorageKey(equipo, temporada)}
                onBack={() => {
                  setActiveMatchData(null);
                  setScreen('MENU');
                }}
              />
            ) : (
              <View style={styles.center}>
                <Text style={{color: 'white'}}>Error de datos. Reiniciando...</Text>
                <TouchableOpacity onPress={() => setScreen('MENU')} style={styles.btn}>
                  <Text style={{color: 'white'}}>VOLVER</Text>
                </TouchableOpacity>
              </View>
            )
          )}
        </View>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#001A33' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  btn: { marginTop: 20, padding: 10, backgroundColor: '#D32F2F', borderRadius: 5 }
});