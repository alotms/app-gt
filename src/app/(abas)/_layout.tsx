import { Redirect, Tabs } from 'expo-router';
import { useApp } from '../../lib/contexto.tsx';
import { FONTES } from '../../lib/tema.ts';
import { Carregando, TelaErro } from '../../ui/base.tsx';

export default function Abas() {
  const app = useApp();
  if (app.carregando) return <Carregando />;
  if (app.erro) return <TelaErro mensagem={app.erro} onRetry={() => { void app.recarregar(); }} />;
  if (!app.aluno || !app.consentiu || app.aluno.status !== 'ativa') return <Redirect href="/" />;
  const c = app.cores;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: '#0e0e0e', borderTopColor: c.linha, height: 64, paddingBottom: 8 },
        tabBarActiveTintColor: c.destaqueClaro,
        tabBarInactiveTintColor: c.mudo,
        tabBarLabelStyle: { fontFamily: FONTES.textoForte, fontSize: 12 },
        tabBarIconStyle: { display: 'none' },
        sceneStyle: { backgroundColor: c.fundo },
      }}
    >
      <Tabs.Screen name="inicio" options={{ title: 'Início' }} />
      <Tabs.Screen name="feedback" options={{ title: 'Feedback' }} />
      <Tabs.Screen name="sos" options={{ title: 'SOS', tabBarActiveTintColor: c.destaque, tabBarInactiveTintColor: c.destaque }} />
      <Tabs.Screen name="fatura" options={{ title: 'Fatura' }} />
      <Tabs.Screen name="nivel" options={{ title: 'Nível' }} />
    </Tabs>
  );
}
