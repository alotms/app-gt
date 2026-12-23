import { Redirect, Stack } from 'expo-router';
import { useApp } from '../../lib/contexto.tsx';
import { Carregando, TelaErro } from '../../ui/base.tsx';

// Área do coach: só entra quem está na tabela "coaches".
export default function LayoutCoach() {
  const app = useApp();
  if (app.carregando) return <Carregando />;
  if (app.erro) return <TelaErro mensagem={app.erro} onRetry={() => { void app.recarregar(); }} />;
  if (!app.logado || !app.coach) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0b0b0b' } }} />;
}
