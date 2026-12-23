import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useApp } from '../../lib/contexto.tsx';
import {
  panorama, salvarDesconto, removerDesconto, descontoAtivo, valorEfetivo, NOME_PLANO,
  type Panorama,
} from '../../lib/dados-coach.ts';
import type { DescontoAluno } from '../../lib/dados.ts';
import { hojeLocal } from '../../regras/regras.ts';
import { Botao, Carregando, Texto } from '../../ui/base.tsx';
import { Bloco, Campo, Chips, Grade, Linha, Numero, PaginaCoach, Selo, Vazio, brl, dataBR, lerDataBR, paraDataBR } from '../../ui/coach.tsx';

const MOTIVOS = ['Fidelidade', 'Indicação', 'Renovação antecipada', 'Outro'] as const;

// Desconto por aluno (% ou R$, motivo, validade): vale na receita, cobrança e renovação.
export default function Descontos() {
  const app = useApp();
  const c = app.cores;
  const [p, setP] = useState<Panorama | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [form, setForm] = useState({ tipo: 'pct' as 'pct' | 'rs', valor: '', motivo: 'Fidelidade', obs: '', validade: '' });
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(() => { setErro(null); panorama().then(setP).catch(e => setErro((e as Error).message)); }, []);
  useFocusEffect(carregar);

  if (!p) return <PaginaCoach titulo="Descontos">{erro ? <><Texto>{erro}</Texto><Botao titulo="Tentar de novo" tipo="secundario" onPress={carregar} /></> : <Carregando />}</PaginaCoach>;
  const hoje = hojeLocal();
  const ativos = p.alunos.filter(a => a.status === 'ativa');
  const descDe = (id: string) => p.descontos.find(d => d.aluno_id === id);
  const comDesconto = ativos.filter(a => descontoAtivo(descDe(a.id), hoje));
  const receitaSem = ativos.reduce((s, a) => s + a.valor_mensal, 0);
  const receitaCom = ativos.reduce((s, a) => s + valorEfetivo(a, p.descontos, hoje), 0);

  const abrir = (alunoId: string) => {
    const d = descDe(alunoId);
    setForm({
      tipo: d?.tipo ?? 'pct',
      valor: d ? String(d.valor).replace('.', ',') : '',
      motivo: d?.motivo && (MOTIVOS as readonly string[]).includes(d.motivo) ? d.motivo : 'Outro',
      obs: d?.obs ?? '',
      validade: paraDataBR(d?.validade),
    });
    setEditando(alunoId); setErro(null);
  };

  const salvar = async (alunoId: string) => {
    const valor = Number(form.valor.replace(/\./g, '').replace(',', '.'));
    const validade = form.validade.trim() ? lerDataBR(form.validade) : null;
    if (form.validade.trim() && !validade) { setErro('Validade inválida. Use dd/mm/aaaa ou deixe vazio.'); return; }
    setOcupado(true); setErro(null);
    try {
      await salvarDesconto({ aluno_id: alunoId, tipo: form.tipo, valor, motivo: form.motivo, obs: form.obs.trim() || null, validade });
      setEditando(null); carregar();
    } catch (e) { setErro((e as Error).message); }
    finally { setOcupado(false); }
  };

  return (
    <PaginaCoach titulo="Descontos">
      <Texto mudo tamanho={14}>Desconto por aluno, em % ou R$ por mês. Já entra na receita, na cobrança e na renovação.</Texto>
      <Grade base={160}>
        <Numero rotulo="Alunos com desconto" valor={String(comDesconto.length)} />
        <Numero rotulo="Desconto concedido/mês" valor={brl(receitaSem - receitaCom)} destaque={receitaSem > receitaCom} />
        <Numero rotulo="Receita sem descontos" valor={brl(receitaSem)} />
        <Numero rotulo="Receita com descontos" valor={brl(receitaCom)} />
      </Grade>
      {erro ? <Texto>{erro}</Texto> : null}
      <Bloco titulo="Alunos ativos" contagem={ativos.length}>
        {ativos.length ? ativos.map(a => {
          const d: DescontoAluno | undefined = descDe(a.id);
          const ativo = descontoAtivo(d, hoje);
          const vencido = !!d && !ativo;
          return (
            <View key={a.id}>
              <Linha titulo={a.nome}
                sub={ativo
                  ? `${NOME_PLANO[a.plano]} · ${brl(a.valor_mensal)} → ${brl(valorEfetivo(a, p.descontos, hoje))}/mês · ${d.tipo === 'pct' ? `${String(d.valor).replace('.', ',')}%` : `${brl(d.valor)}/mês`}${d.motivo ? ` · ${d.motivo}` : ''}${d.validade ? ` · até ${dataBR(d.validade)}` : ' · sem prazo'}${d.obs ? ` · ${d.obs}` : ''}`
                  : vencido
                    ? `${NOME_PLANO[a.plano]} · desconto vencido em ${dataBR((d as DescontoAluno).validade)} · ${brl(a.valor_mensal)}/mês`
                    : `${NOME_PLANO[a.plano]} · ${brl(a.valor_mensal)}/mês · sem desconto`}
                direita={ativo ? <Selo texto="com desconto" cor={c.destaqueClaro} /> : undefined}
                onPress={() => (editando === a.id ? setEditando(null) : abrir(a.id))} />
              {editando === a.id && (
                <View style={{ gap: 10, paddingVertical: 10 }}>
                  <Chips opcoes={['pct', 'rs'] as const} valor={form.tipo} rotulos={{ pct: 'Porcentagem (%)', rs: 'Reais por mês (R$)' }}
                    onChange={tipo => setForm(f => ({ ...f, tipo }))} />
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                    <Campo rotulo={form.tipo === 'pct' ? 'Desconto (%)' : 'Desconto (R$/mês)'} value={form.valor}
                      placeholder={form.tipo === 'pct' ? 'ex.: 10' : 'ex.: 50'} keyboardType="decimal-pad"
                      onChangeText={valor => setForm(f => ({ ...f, valor }))} />
                    <Campo rotulo="Validade (dd/mm/aaaa, vazio = sem prazo)" value={form.validade} placeholder="sem prazo"
                      onChangeText={validade => setForm(f => ({ ...f, validade }))} />
                  </View>
                  <Texto forte tamanho={14}>Motivo</Texto>
                  <Chips opcoes={MOTIVOS} valor={form.motivo as typeof MOTIVOS[number]} onChange={motivo => setForm(f => ({ ...f, motivo }))} />
                  <Campo rotulo="Observação (opcional)" value={form.obs} placeholder="ex.: indicou 2 amigas"
                    onChangeText={obs => setForm(f => ({ ...f, obs }))} />
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    <View style={{ flexGrow: 1, flexBasis: 160 }}><Botao titulo="Salvar desconto" ocupado={ocupado} onPress={() => salvar(a.id)} /></View>
                    {d ? <View style={{ flexGrow: 1, flexBasis: 160 }}><Botao titulo="Remover desconto" tipo="secundario" onPress={async () => { try { await removerDesconto(a.id); setEditando(null); carregar(); } catch (e) { setErro((e as Error).message); } }} /></View> : null}
                    <View style={{ flexGrow: 1, flexBasis: 120 }}><Botao titulo="Cancelar" tipo="secundario" onPress={() => setEditando(null)} /></View>
                  </View>
                </View>
              )}
            </View>
          );
        }) : <Vazio texto="Nenhum aluno ativo." />}
      </Bloco>
    </PaginaCoach>
  );
}
