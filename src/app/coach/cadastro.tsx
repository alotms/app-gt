import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ficha, salvarAluno, type NovoAluno } from '../../lib/dados-coach.ts';
import { Botao, Texto } from '../../ui/base.tsx';
import { Campo, Chips, PaginaCoach, lerDataBR, paraDataBR } from '../../ui/coach.tsx';
import { hojeLocal, type Plano, type Tema } from '../../regras/regras.ts';

const PLANOS = ['mensal', 'trimestral', 'semestral', 'anual', 'presencial'] as const;
const DIAS = ['5', '10', '15', '25'] as const;
const STATUS = ['ativa', 'pausada', 'cancelada'] as const;

// Cadastro e edição de aluno (/coach/cadastro ou /coach/cadastro?id=...).
export default function Cadastro() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [f, setF] = useState({ nome: '', whatsapp: '', email: '', tema: 'ela' as Tema, plano: 'mensal' as Plano, dia: '10' as typeof DIAS[number], valor: '', pagoAte: '', inicio: paraDataBR(hojeLocal()), fim: '', status: 'ativa' as typeof STATUS[number] });
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(x => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!id) return;
    ficha(String(id)).then(({ aluno: a }) => setF({
      nome: a.nome, whatsapp: a.whatsapp ?? '', email: a.email ?? '', tema: a.tema, plano: a.plano, dia: String(a.dia_vencimento) as typeof DIAS[number],
      valor: String(a.valor_mensal), pagoAte: paraDataBR(a.pago_ate), inicio: paraDataBR(a.inicio), fim: paraDataBR(a.fim_plano), status: a.status,
    })).catch(e => setErro((e as Error).message));
  }, [id]);

  async function salvar() {
    setErro(null);
    const inicio = lerDataBR(f.inicio);
    const pago = f.pagoAte ? lerDataBR(f.pagoAte) : null;
    const fim = f.fim ? lerDataBR(f.fim) : null;
    if (!inicio || (f.pagoAte && !pago) || (f.fim && !fim)) { setErro('Confira as datas: use dd/mm/aaaa.'); return; }
    const valor = Number(f.valor.replace(/\./g, '').replace(',', '.'));
    if (!valor || valor < 0) { setErro('Informe o valor por mês.'); return; }
    const dados: NovoAluno = { nome: f.nome, whatsapp: f.whatsapp, email: f.email, tema: f.tema, plano: f.plano, dia_vencimento: Number(f.dia), valor_mensal: valor, pago_ate: pago, inicio, fim_plano: fim, status: f.status };
    setOcupado(true);
    try {
      const novoId = await salvarAluno(dados, id ? String(id) : undefined);
      router.replace(`/coach/aluno/${novoId}`);
    } catch (e) { setErro((e as Error).message); setOcupado(false); }
  }

  return (
    <PaginaCoach titulo={id ? 'Editar aluno' : 'Novo aluno'}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Campo rotulo="Nome completo" value={f.nome} onChangeText={v => set('nome', v)} autoCapitalize="words" />
        <Campo rotulo="WhatsApp com DDD" value={f.whatsapp} onChangeText={v => set('whatsapp', v)} keyboardType="phone-pad" placeholder="67 99999-9999" />
        <Campo rotulo="E-mail (usado no login)" value={f.email} onChangeText={v => set('email', v)} keyboardType="email-address" autoCapitalize="none" />
      </View>
      <Texto forte tamanho={14}>Tema do app</Texto>
      <Chips opcoes={['ela', 'ele'] as const} valor={f.tema} onChange={v => set('tema', v)} rotulos={{ ela: 'Ela · rosa e preto', ele: 'Ele · amarelo e preto' }} />
      <Texto forte tamanho={14}>Plano</Texto>
      <Chips opcoes={PLANOS} valor={f.plano} onChange={v => set('plano', v)} />
      <Texto forte tamanho={14}>Dia do vencimento</Texto>
      <Chips opcoes={DIAS} valor={f.dia} onChange={v => set('dia', v)} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Campo rotulo="Valor por mês (R$)" value={f.valor} onChangeText={v => set('valor', v)} keyboardType="decimal-pad" placeholder="450" />
        <Campo rotulo="Pago até (dd/mm/aaaa)" value={f.pagoAte} onChangeText={v => set('pagoAte', v)} placeholder="10/01/2027" />
        <Campo rotulo="Início (dd/mm/aaaa)" value={f.inicio} onChangeText={v => set('inicio', v)} />
        <Campo rotulo="Fim do plano (opcional)" value={f.fim} onChangeText={v => set('fim', v)} placeholder="calculado pelo plano" />
      </View>
      {id ? <><Texto forte tamanho={14}>Status</Texto><Chips opcoes={STATUS} valor={f.status} onChange={v => set('status', v)} /></> : null}
      {erro ? <Texto style={{ color: '#ff6b6b' }}>{erro}</Texto> : null}
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <View style={{ flexGrow: 1, flexBasis: 200 }}><Botao titulo={id ? 'Salvar alterações' : 'Cadastrar aluno'} onPress={salvar} ocupado={ocupado} desativado={!f.nome.trim()} /></View>
        <View style={{ flexGrow: 1, flexBasis: 200 }}><Botao titulo="Cancelar" tipo="secundario" onPress={() => (router.canGoBack() ? router.back() : router.replace('/coach/alunos'))} /></View>
      </View>
    </PaginaCoach>
  );
}
