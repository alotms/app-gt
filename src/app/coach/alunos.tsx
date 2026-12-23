import { useCallback, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useApp } from '../../lib/contexto.tsx';
import { panorama, valorEfetivo, type Panorama } from '../../lib/dados-coach.ts';
import { FONTES } from '../../lib/tema.ts';
import { Botao, Texto } from '../../ui/base.tsx';
import { Chips, COR_RISCO, Linha, PaginaCoach, Selo, Vazio, brl, resumir } from '../../ui/coach.tsx';

const FILTROS = ['Ativos', 'Em risco', 'Em atraso', 'Renovação', 'Pausados', 'Todos'] as const;
type Filtro = typeof FILTROS[number];

export default function Alunos() {
  const app = useApp();
  const [p, setP] = useState<Panorama | null>(null);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('Ativos');
  const [erro, setErro] = useState<string | null>(null);
  const carregar = useCallback(() => { setErro(null); panorama().then(setP).catch(e => setErro((e as Error).message)); }, []);
  useFocusEffect(carregar);
  const c = app.cores;

  const lista = (p?.alunos ?? []).map(a => resumir(a, p!.checkins)).filter(r => {
    if (busca && !r.aluno.nome.toLowerCase().includes(busca.trim().toLowerCase())) return false;
    const ativo = r.aluno.status === 'ativa';
    switch (filtro) {
      case 'Ativos': return ativo;
      case 'Em risco': return ativo && r.risco.score >= 35;
      case 'Em atraso': return ativo && r.diasAtraso > 0;
      case 'Renovação': return ativo && r.diasFimPlano !== null && r.diasFimPlano <= 15;
      case 'Pausados': return !ativo;
      default: return true;
    }
  }).sort((a, b) => (filtro === 'Em risco' ? b.risco.score - a.risco.score : a.aluno.nome.localeCompare(b.aluno.nome, 'pt-BR')));

  return (
    <PaginaCoach titulo="Alunos">
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <TextInput value={busca} onChangeText={setBusca} placeholder="Buscar por nome" placeholderTextColor={c.mudo} accessibilityLabel="Buscar aluno"
          style={{ flexGrow: 1, flexBasis: 220, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: c.linha, backgroundColor: c.cartao2, paddingHorizontal: 12, color: c.texto, fontFamily: FONTES.texto, fontSize: 16 }} />
        <View style={{ flexBasis: 180, flexGrow: 0 }}><Botao titulo="+ Novo aluno" onPress={() => router.push('/coach/cadastro')} /></View>
      </View>
      <Chips opcoes={FILTROS} valor={filtro} onChange={setFiltro} />
      {erro ? <><Texto>{erro}</Texto><Botao titulo="Tentar de novo" tipo="secundario" onPress={carregar} /></> : null}
      <View style={{ backgroundColor: c.cartao, borderRadius: 16, paddingHorizontal: 14, paddingBottom: 4 }}>
        <Texto mudo tamanho={13} style={{ paddingVertical: 10 }}>{p ? `${lista.length} aluno${lista.length === 1 ? '' : 's'}` : erro ? 'Não carregou' : 'Carregando…'}</Texto>
        {lista.length ? lista.map(r => (
          <Linha key={r.aluno.id} titulo={r.aluno.nome} cor={COR_RISCO[r.risco.faixa]}
            sub={`${r.aluno.plano} · ${brl(valorEfetivo(r.aluno, p!.descontos))} · ${r.ultimo ? `último feedback há ${r.diasSemFeedback} dia${r.diasSemFeedback === 1 ? '' : 's'}` : 'nunca enviou feedback'}${r.diasAtraso ? ` · ${r.diasAtraso} dias em atraso` : ''}${r.aluno.user_id === null ? ' · ainda não ativou o app' : ''}`}
            onPress={() => router.push(`/coach/aluno/${r.aluno.id}`)}
            direita={r.aluno.status !== 'ativa' ? <Selo texto={r.aluno.status} cor={c.mudo} /> : <Selo texto={`risco ${r.risco.score}`} cor={COR_RISCO[r.risco.faixa]} />} />
        )) : p ? <Vazio texto={p.alunos.length ? 'Nenhum aluno neste filtro.' : 'Nenhum aluno cadastrado ainda.'} /> : null}
      </View>
    </PaginaCoach>
  );
}
