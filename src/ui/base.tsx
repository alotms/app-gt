import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../lib/contexto.tsx';
import { FONTES } from '../lib/tema.ts';

export function Tela({ children, rolar = true }: { children: ReactNode; rolar?: boolean }) {
  const { cores } = useApp();
  const conteudo = <View style={{ padding: 18, paddingBottom: 40, gap: 14, width: '100%', maxWidth: 640, alignSelf: 'center' }}>{children}</View>;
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
      <ActivityIndicator color="#c25a72" size="large" />
      <Text style={{ fontFamily: FONTES.texto, fontSize: 15, color: '#9d9898' }}>Carregando…</Text>
    </View>
  );
}

export const n1 = (x: number | null) => (x == null ? '—' : x.toFixed(1).replace('.', ','));
