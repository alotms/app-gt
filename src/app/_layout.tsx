import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue';
import { Montserrat_400Regular, Montserrat_600SemiBold, Montserrat_700Bold } from '@expo-google-fonts/montserrat';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProvedorApp } from '../lib/contexto.tsx';
import { Carregando } from '../ui/base.tsx';

export default function Raiz() {
  const [fontesOk, erroFontes] = useFonts({ BebasNeue_400Regular, Montserrat_400Regular, Montserrat_600SemiBold, Montserrat_700Bold });
  // Se a fonte travar (rede lenta), abre com a fonte do sistema em vez de tela branca/preta travada.
  const [esperou, setEsperou] = useState(false);
  useEffect(() => { const t = setTimeout(() => setEsperou(true), 4000); return () => clearTimeout(t); }, []);
  if (!fontesOk && !erroFontes && !esperou) return <Carregando />;
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: '#0b0b0b' }}>
      <ProvedorApp>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0b0b0b' } }} />
      </ProvedorApp>
      </View>
    </SafeAreaProvider>
  );
}
