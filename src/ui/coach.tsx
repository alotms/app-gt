import { Children, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, usePathname } from 'expo-router';
import { useApp } from '../lib/contexto.tsx';
import { sair } from '../lib/dados.ts';
import { FONTES } from '../lib/tema.ts';
import { BannerDemo, ErroComRetry, Texto, Titulo } from './base.tsx';
import { scoreDeRisco, etapaDaRegua, diasEntre, hojeLocal, type FaixaRisco, type Risco } from '../regras/regras.ts';
import type { AlunoCoach, CheckinCoach } from '../lib/dados-coach.ts';

export const COR_RISCO: Record<FaixaRisco, string> = { verde: '#6fd39a', amarelo: '#f2b24a', vermelho: '#ff6b6b' };
export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const dataBR = (d: string | null | undefined) => (d ? d.split('-').reverse().slice(0, 2).join('/') : '—');
export const kg = (v: number | null) => (v === null ? '—' : `${v > 0 ? '+' : ''}${String(v).replace('.', ',')} kg`);

export interface ResumoAluno { aluno: AlunoCoach; risco: Risco; ultimo: CheckinCoach | null; diasSemFeedback: number; diasAtraso: number; diasFimPlano: number | null }

/** Junta o que o coach precisa ver de cada aluno: risco, último feedback, atraso e fim do plano. */
export function resumir(aluno: AlunoCoach, checkins: CheckinCoach[]): ResumoAluno {
  const hoje = hojeLocal();
  const cs = checkins.filter(c => c.aluno_id === aluno.id).sort((a, b) => b.data.localeCompare(a.data));
  const ultimo = cs[0] ?? null;
  const risco = scoreDeRisco({ hoje, inicio: aluno.inicio, ultimoCheckin: ultimo?.data, pagoAte: aluno.pago_ate, ultimos2: cs.slice(0, 2), fimPlano: aluno.fim_plano });
  return {
    aluno, risco, ultimo,
    diasSemFeedback: diasEntre(ultimo?.data ?? aluno.inicio, hoje),
    diasAtraso: aluno.pago_ate ? Math.max(0, diasEntre(aluno.pago_ate, hoje)) : 0,
    diasFimPlano: aluno.fim_plano ? diasEntre(hoje, aluno.fim_plano) : null,
  };
}
export { etapaDaRegua };

export function PaginaCoach({ children, titulo }: { children: ReactNode; titulo: string }) {
  const app = useApp();
  const caminho = usePathname();
  const c = app.cores;
  const abas: Array<[string, string]> = [['/coach', 'Hoje'], ['/coach/alunos', 'Alunos'], ['/coach/planos', 'Planos'], ['/coach/descontos', 'Descontos'], ['/coach/configuracoes', 'Configurações']];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.fundo }} edges={['top']}>
      <View style={{ borderBottomWidth: 1, borderBottomColor: c.linha, backgroundColor: '#0e0e0e' }}>
        <View style={{ width: '100%', maxWidth: 1000, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <Pressable onPress={() => router.navigate('/coach')} accessibilityRole="link" accessibilityLabel="Voltar para a página inicial do painel" style={{ minHeight: 44, justifyContent: 'center' }}>
            <Titulo tamanho={30}>Painel <Titulo tamanho={30} cor={c.destaque}>GT</Titulo></Titulo>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {abas.map(([rota, nome]) => {
              const ativo = rota === '/coach' ? caminho === '/coach' : caminho.startsWith(rota);
              return (
                <Pressable key={rota} onPress={() => router.navigate(rota as '/coach')} accessibilityRole="tab" accessibilityState={{ selected: ativo }}
                  style={{ minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: ativo ? c.destaque : 'transparent' }}>
                  <Text style={{ fontFamily: FONTES.textoForte, color: ativo ? c.texto : c.mudo, fontSize: 15 }}>{nome}</Text>
                </Pressable>
              );
            })}
            <Pressable onPress={async () => { await sair(); await app.recarregar(); router.replace('/'); }} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}>
              <Text style={{ fontFamily: FONTES.texto, color: c.mudo, fontSize: 14 }}>Sair</Text>
            </Pressable>
          </View>
        </View>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 1000, alignSelf: 'center', padding: 16, paddingBottom: 48, gap: 14 }}>
          <BannerDemo />
          {app.erro ? <ErroComRetry mensagem={app.erro} onRetry={() => { void app.recarregar(); }} /> : null}
          <Titulo tamanho={36}>{titulo}</Titulo>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function Bloco({ titulo, contagem, children, dica }: { titulo: string; contagem?: number; children: ReactNode; dica?: string }) {
  const { cores } = useApp();
  return (
    <View style={{ backgroundColor: cores.cartao, borderRadius: 16, padding: 14, gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Titulo tamanho={24}>{titulo}</Titulo>
        {contagem !== undefined ? <Texto mudo tamanho={13}>{String(contagem)}</Texto> : null}
      </View>
      {dica ? <Texto mudo tamanho={13}>{dica}</Texto> : null}
      {children}
    </View>
  );
}

/** Grade que quebra em colunas: cada item ocupa no mínimo `base` px de largura. */
export function Grade({ children, base = 300 }: { children: ReactNode; base?: number }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'flex-start' }}>
      {Children.map(children, ch => (ch ? <View style={{ flexGrow: 1, flexBasis: base, minWidth: 0 }}>{ch}</View> : null))}
    </View>
  );
}

export function Linha({ titulo, sub, direita, onPress, cor }: { titulo: string; sub?: string; direita?: ReactNode; onPress?: () => void; cor?: string }) {
  const { cores } = useApp();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: cores.linha, opacity: pressed ? 0.7 : 1, minHeight: 44 })}>
      {cor ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: cor }} /> : null}
      <View style={{ flex: 1 }}>
        <Texto forte>{titulo}</Texto>
        {sub ? <Texto mudo tamanho={13}>{sub}</Texto> : null}
      </View>
      {direita}
    </Pressable>
  );
}

export function Vazio({ texto }: { texto: string }) {
  const { cores } = useApp();
  return <View style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: cores.linha }}><Texto mudo tamanho={14}>{texto}</Texto></View>;
}

export function Numero({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  const { cores } = useApp();
  return (
    <View style={{ backgroundColor: cores.cartao, borderRadius: 14, padding: 12 }}>
      <Texto mudo tamanho={12}>{rotulo}</Texto>
      <Text style={{ fontFamily: FONTES.titulo, fontSize: 34, color: destaque ? cores.destaqueClaro : cores.texto }}>{valor}</Text>
    </View>
  );
}

export function Selo({ texto, cor }: { texto: string; cor: string }) {
  return (
    <View style={{ borderWidth: 1, borderColor: cor, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
      <Text style={{ color: cor, fontSize: 12, fontFamily: FONTES.textoForte }}>{texto}</Text>
    </View>
  );
}

export function Chips<T extends string>({ opcoes, valor, onChange, rotulos }: { opcoes: readonly T[]; valor: T | null; onChange: (v: T) => void; rotulos?: Partial<Record<T, string>> }) {
  const { cores } = useApp();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {opcoes.map(o => (
        <Pressable key={o} onPress={() => onChange(o)} accessibilityRole="radio" accessibilityState={{ selected: valor === o }}
          style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center', borderWidth: 1, borderColor: valor === o ? cores.destaque : cores.linha, backgroundColor: valor === o ? cores.destaque : cores.cartao2 }}>
          <Text style={{ fontFamily: FONTES.textoForte, fontSize: 14, color: valor === o ? cores.sobreDestaque : cores.texto }}>{rotulos?.[o] ?? o}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Campo({ rotulo, style, ...props }: TextInputProps & { rotulo: string; style?: ViewStyle }) {
  const { cores } = useApp();
  return (
    <View style={[{ gap: 6, flexGrow: 1, flexBasis: 200, minWidth: 0, maxWidth: '100%' }, style]}>
      <Texto forte tamanho={14}>{rotulo}</Texto>
      <TextInput placeholderTextColor={cores.mudo} accessibilityLabel={rotulo} {...props}
        style={{ width: '100%', maxWidth: '100%', backgroundColor: cores.cartao2, borderColor: cores.linha, borderWidth: 1, borderRadius: 12, minHeight: props.multiline ? 96 : 48, maxHeight: props.multiline ? 160 : undefined, paddingHorizontal: 12, paddingTop: props.multiline ? 12 : 0, color: cores.texto, fontFamily: FONTES.texto, fontSize: 16, textAlignVertical: props.multiline ? 'top' : 'center' }} />
    </View>
  );
}

/** dd/mm/aaaa -> aaaa-mm-dd (ou null se inválida). */
export function lerDataBR(t: string): string | null {
  const m = t.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [, d, mo, a] = m;
  const iso = `${a}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const x = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(x.getTime()) || x.getUTCDate() !== Number(d) ? null : iso;
}
export const paraDataBR = (iso: string | null | undefined) => (iso ? iso.split('-').reverse().join('/') : '');
