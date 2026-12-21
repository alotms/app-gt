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
  if (!fontesOk && !erroFontes) return <Carregando />;
  return (
    <SafeAreaProvider>
      <ProvedorApp>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0b0b0b' } }} />
      </ProvedorApp>
    </SafeAreaProvider>
  );
}
