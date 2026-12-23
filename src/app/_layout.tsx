import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue';
import { Montserrat_400Regular, Montserrat_600SemiBold, Montserrat_700Bold } from '@expo-google-fonts/montserrat';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProvedorApp } from '../lib/contexto.tsx';
import { Carregando, ErrorBoundary } from '../ui/base.tsx';
import { aoTocarNotificacao } from '../lib/notificacoes.ts';

export default function Raiz() {
  const [fontesOk, erroFontes] = useFonts({ BebasNeue_400Regular, Montserrat_400Regular, Montserrat_600SemiBold, Montserrat_700Bold });
  // Se a fonte travar (rede lenta), abre com a fonte do sistema em vez de tela branca/preta travada.
  const [esperou, setEsperou] = useState(false);
  useEffect(() => { const t = setTimeout(() => setEsperou(true), 4000); return () => clearTimeout(t); }, []);
  // Toque no lembrete do Feedback Day abre a tela de feedback.
  useEffect(() => aoTocarNotificacao(url => { try { router.navigate(url as '/feedback'); } catch { /* rota inválida: ignora */ } }), []);
  if (!fontesOk && !erroFontes && !esperou) return <Carregando />;
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: '#0b0b0b' }}>
      <ProvedorApp>
        <ErrorBoundary>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0b0b0b' } }} />
        </ErrorBoundary>
      </ProvedorApp>
      </View>
    </SafeAreaProvider>
  );
}
