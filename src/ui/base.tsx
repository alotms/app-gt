import { Component, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../lib/contexto.tsx';
import { MODO_DEMO } from '../lib/supabase.ts';
import { FONTES } from '../lib/tema.ts';

export function BannerDemo() {
  if (!MODO_DEMO) return null;
  return (
    <View accessibilityRole="alert" style={{ backgroundColor: '#f0b90b', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 }}>
      <Text style={{ fontFamily: FONTES.negrito, fontSize: 14, color: '#0b0b0b', textAlign: 'center' }}>
        MODO DEMONSTRAÇÃO — dados de exemplo, nada é salvo
      </Text>
    </View>
  );
}

export function ErroComRetry({ mensagem, onRetry }: { mensagem: string; onRetry: () => void }) {
  return (
    <Cartao style={{ borderWidth: 1, borderColor: '#ff6b6b' }}>
      <Texto forte>Algo não carregou</Texto>
      <Texto tamanho={14}>{mensagem}</Texto>
      <Botao titulo="Tentar de novo" tipo="secundario" onPress={onRetry} />
    </Cartao>
  );
}

/** Tela de erro de carregamento com retry (nunca Carregando eterno nem fingir vazio). */
export function TelaErro({ mensagem, onRetry }: { mensagem: string; onRetry: () => void }) {
  return (
    <Tela>
      <Titulo>Ops.</Titulo>
      <ErroComRetry mensagem={mensagem} onRetry={onRetry} />
    </Tela>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { erro: Error | null }> {
  state = { erro: null as Error | null };
  static getDerivedStateFromError(erro: Error) { return { erro }; }
  render() {
    if (this.state.erro) {
      return (
        <View style={{ flex: 1, backgroundColor: '#0b0b0b', padding: 24, justifyContent: 'center', gap: 14 }}>
          <BannerDemo />
          <Text style={{ fontFamily: FONTES.titulo, fontSize: 40, color: '#f2f0f0' }}>Algo deu errado</Text>
          <Text style={{ fontFamily: FONTES.texto, fontSize: 15, lineHeight: 22, color: '#9d9898' }}>
            A tela travou, mas seus dados estão salvos. Toque para tentar de novo; se repetir, feche e abra o app ou fale com a equipe GT.
          </Text>
          <Pressable accessibilityRole="button" onPress={() => this.setState({ erro: null })}
            style={{ minHeight: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#c25a72', paddingHorizontal: 16 }}>
            <Text style={{ fontFamily: FONTES.textoForte, fontSize: 17, color: '#ffffff' }}>Tentar de novo</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

export function Tela({ children, rolar = true }: { children: ReactNode; rolar?: boolean }) {
  const app = useApp();
  const { cores } = app;
  const conteudo = (
    <View style={{ padding: 18, paddingBottom: 40, gap: 14, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
      <BannerDemo />
      {app.erro ? <ErroComRetry mensagem={app.erro} onRetry={() => { void app.recarregar(); }} /> : null}
      {children}
    </View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      {rolar ? <ScrollView keyboardShouldPersistTaps="handled">{conteudo}</ScrollView> : conteudo}
    </SafeAreaView>
  );
}

export function Titulo({ children, tamanho = 40, cor }: { children: ReactNode; tamanho?: number; cor?: string }) {
  const { cores } = useApp();
  return <Text style={{ fontFamily: FONTES.titulo, fontSize: tamanho, lineHeight: tamanho * 1.05, color: cor ?? cores.texto }}>{children}</Text>;
}

export function Texto({ children, mudo, forte, tamanho = 15, style }: { children: ReactNode; mudo?: boolean; forte?: boolean; tamanho?: number; style?: TextStyle }) {
  const { cores } = useApp();
  return <Text style={[{ fontFamily: forte ? FONTES.textoForte : FONTES.texto, fontSize: tamanho, lineHeight: tamanho * 1.45, color: mudo ? cores.mudo : cores.texto }, style]}>{children}</Text>;
}

export function Cartao({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { cores } = useApp();
  return <View style={[{ backgroundColor: cores.cartao, borderRadius: 18, padding: 16, gap: 8 }, style]}>{children}</View>;
}

export function Botao({ titulo, onPress, tipo = 'principal', ocupado, desativado }: {
  titulo: string; onPress: () => void; tipo?: 'principal' | 'secundario'; ocupado?: boolean; desativado?: boolean;
}) {
  const { cores } = useApp();
  const principal = tipo === 'principal';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={desativado || ocupado}
      style={({ pressed }) => ({
        minHeight: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
        backgroundColor: principal ? cores.destaque : cores.cartao2, borderWidth: principal ? 0 : 1, borderColor: cores.linha,
        opacity: desativado ? 0.5 : pressed ? 0.85 : 1,
      })}
    >
      {ocupado ? <ActivityIndicator color={principal ? cores.sobreDestaque : cores.texto} /> :
        <Text style={{ fontFamily: FONTES.textoForte, fontSize: 17, color: principal ? cores.sobreDestaque : cores.texto }}>{titulo}</Text>}
    </Pressable>
  );
}

export function SeloNivel({ id, nome }: { id: string; nome: string }) {
  const { cores } = useApp();
  const estilo = id === 'fosco'
    ? { bg: '#1a1a1a', fg: cores.destaqueClaro, borda: cores.destaqueClaro }
    : id === 'preto' ? { bg: '#f2f0f0', fg: '#0b0b0b', borda: '#f2f0f0' } : { bg: cores.destaque, fg: cores.sobreDestaque, borda: cores.destaque };
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: estilo.bg, borderColor: estilo.borda, borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 3 }}>
      <Text style={{ fontFamily: FONTES.negrito, fontSize: 13, color: estilo.fg }}>Nível {nome}</Text>
    </View>
  );
}

export function Carregando() {
  return (
    <View style={{ flex: 1, backgroundColor: '#0b0b0b', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 }}>
      <View style={{ width: '100%', maxWidth: 640 }}><BannerDemo /></View>
      <ActivityIndicator color="#c25a72" size="large" />
      <Text style={{ fontFamily: FONTES.texto, fontSize: 15, color: '#9d9898' }}>Carregando…</Text>
    </View>
  );
}

export const n1 = (x: number | null) => (x == null ? '—' : x.toFixed(1).replace('.', ','));
