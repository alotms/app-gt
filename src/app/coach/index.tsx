import { useCallback, useState } from 'react';
import { Linking, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useApp } from '../../lib/contexto.tsx';
import { panorama, mudarPedido, valorEfetivo, type Panorama } from '../../lib/dados-coach.ts';
import { Botao, Texto } from '../../ui/base.tsx';
import { Bloco, COR_RISCO, Grade, Linha, Numero, PaginaCoach, Selo, Vazio, brl, dataBR, resumir, etapaDaRegua } from '../../ui/coach.tsx';
import { hojeLocal, linkWhatsApp, primeiroNome, somarDias } from '../../regras/regras.ts';

const NOME_PEDIDO = { sos: 'SOS', conversa: 'Quer conversar', aula: 'Aula presencial', avaliacao: 'Avaliação presencial', renovacao: 'Quer renovar' } as const;
const NOME_ETAPA = { lembrete: 'vence em breve', vence_hoje: 'vence hoje', atraso_leve: 'atraso leve', atraso: 'atraso', atraso_grave: 'atraso grave' } as const;

export default function Hoje() {
  const app = useApp();
  const [p, setP] = useState<Panorama | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const carregar = useCallback(() => { setErro(null); panorama().then(setP).catch(e => setErro((e as Error).message)); }, []);
  const [aviso, setAviso] = useState<string | null>(null);
  useFocusEffect(carregar);

  const hoje = hojeLocal();
  const data = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Campo_Grande' }).format(new Date());
  if (!p) return (
    <PaginaCoach titulo="Hoje">
      {erro ? <><Texto>{erro}</Texto><Botao titulo="Tentar de novo" tipo="secundario" onPress={carregar} /></> : <Texto mudo>Carregando…</Texto>}
    </PaginaCoach>
  );

  const ativos = p.alunos.filter(a => a.status === 'ativa');
  const res = ativos.map(a => resumir(a, p.checkins));
  const nome = (id: string) => p.alunos.find(a => a.id === id)?.nome ?? 'Aluno';
  const abrir = (id: string) => router.push(`/coach/aluno/${id}`);

  const semResposta = p.checkins.filter(c => !c.resposta_coach && c.data >= somarDias(hoje, -14)).sort((a, b) => b.data.localeCompare(a.data));
  const risco = res.filter(r => r.risco.score >= 35).sort((a, b) => b.risco.score - a.risco.score);
  const cobrar = res.map(r => ({ r, e: r.aluno.pago_ate ? etapaDaRegua(r.aluno.pago_ate, hoje) : null })).filter(x => x.e).sort((a, b) => (a.r.aluno.pago_ate ?? '').localeCompare(b.r.aluno.pago_ate ?? ''));
  const renovar = res.filter(r => r.diasFimPlano !== null && r.diasFimPlano <= 15).sort((a, b) => (a.diasFimPlano ?? 0) - (b.diasFimPlano ?? 0));
  const atrasado = res.filter(r => r.diasAtraso > 0).reduce((s, r) => s + valorEfetivo(r.aluno, p.descontos, hoje), 0);

  return (
    <PaginaCoach titulo="Hoje">
      <Texto mudo>{data}</Texto>
      {aviso ? <Texto tamanho={14}>{aviso}</Texto> : null}
      <Grade base={160}>
        <Numero rotulo="Alunos ativos" valor={String(ativos.length)} />
        <Numero rotulo="Receita mensal prevista" valor={brl(ativos.reduce((s, a) => s + valorEfetivo(a, p.descontos, hoje), 0))} />
        <Numero rotulo="Em atraso" valor={brl(atrasado)} destaque={atrasado > 0} />
        <Numero rotulo="Risco de cancelar" valor={String(risco.length)} destaque={risco.length > 0} />
      </Grade>

      <Grade>
        <Bloco titulo="Pedidos" contagem={p.pedidos.length} dica="SOS, conversa, aula e avaliação vindos do app.">
          {p.pedidos.length ? p.pedidos.map(x => (
            <View key={x.id}>
              <Linha titulo={`${NOME_PEDIDO[x.tipo]} · ${primeiroNome(nome(x.aluno_id))}`} cor={x.tipo === 'sos' ? COR_RISCO.vermelho : undefined}
                sub={[Object.entries(x.opcoes).map(([k, v]) => `${k}: ${String(v)}`).join(' · '), x.texto].filter(Boolean).join(' — ')}
                onPress={() => abrir(x.aluno_id)} />
              <View style={{ flexDirection: 'row', gap: 8, paddingBottom: 8 }}>
                <View style={{ flex: 1 }}><Botao titulo="WhatsApp" tipo="secundario" onPress={() => { const a = p.alunos.find(y => y.id === x.aluno_id); if (!a?.whatsapp) { setAviso(`${nome(x.aluno_id)} não tem WhatsApp cadastrado. Edite o cadastro para adicionar.`); return; } Linking.openURL(linkWhatsApp(a.whatsapp, `Oi, ${primeiroNome(nome(x.aluno_id))}! Vi seu pedido no App GT.`)).catch(() => setAviso('Não consegui abrir o WhatsApp neste aparelho.')); }} /></View>
                <View style={{ flex: 1 }}><Botao titulo="Resolvido" onPress={async () => { try { await mudarPedido(x.id, 'resolvido'); carregar(); } catch (e) { setAviso((e as Error).message); } }} /></View>
              </View>
            </View>
          )) : <Vazio texto="Nenhum pedido pendente." />}
        </Bloco>

        <Bloco titulo="Fotos para avaliar" contagem={p.envios.length} dica="Avalie e crie a nova etapa do protocolo.">
          {p.envios.length ? p.envios.map(e => (
            <Linha key={e.id} titulo={nome(e.aluno_id)} sub={`Enviadas em ${dataBR(e.data)}${e.peso ? ` · ${String(e.peso).replace('.', ',')} kg` : ''}${e.observacao ? ` · "${e.observacao}"` : ''}`} onPress={() => abrir(e.aluno_id)} direita={<Selo texto="avaliar" cor={app.cores.destaqueClaro} />} />
          )) : <Vazio texto="Nenhuma foto esperando avaliação." />}
        </Bloco>

        <Bloco titulo="Feedbacks para responder" contagem={semResposta.length} dica="Últimos 14 dias, ainda sem resposta.">
          {semResposta.length ? semResposta.slice(0, 12).map(c => (
            <Linha key={c.id} titulo={nome(c.aluno_id)} sub={`${dataBR(c.data)} · treino ${c.treino} · dieta ${c.dieta}${c.peso ? ` · ${String(c.peso).replace('.', ',')} kg` : ''}${c.texto ? ` · "${c.texto}"` : ''}`} onPress={() => abrir(c.aluno_id)} />
          )) : <Vazio texto="Tudo respondido." />}
        </Bloco>

        <Bloco titulo="Risco de cancelar" contagem={risco.length} dica="Score de 0 a 100: feedback, pagamento, aderência e fim do plano.">
          {risco.length ? risco.map(r => (
            <Linha key={r.aluno.id} titulo={r.aluno.nome} sub={r.risco.motivos.join(' · ')} cor={COR_RISCO[r.risco.faixa]} onPress={() => abrir(r.aluno.id)} direita={<Selo texto={String(r.risco.score)} cor={COR_RISCO[r.risco.faixa]} />} />
          )) : <Vazio texto="Ninguém em risco." />}
        </Bloco>

        <Bloco titulo="Cobrança" contagem={cobrar.length} dica="Vence em até 3 dias ou está em atraso.">
          {cobrar.length ? cobrar.map(({ r, e }) => (
            <Linha key={r.aluno.id} titulo={r.aluno.nome} sub={`${brl(valorEfetivo(r.aluno, p.descontos, hoje))} · pago até ${dataBR(r.aluno.pago_ate)} · ${NOME_ETAPA[e!]}`} cor={r.diasAtraso > 0 ? COR_RISCO.vermelho : COR_RISCO.amarelo} onPress={() => abrir(r.aluno.id)} />
          )) : <Vazio texto="Nada para cobrar." />}
        </Bloco>

        <Bloco titulo="Renovação" contagem={renovar.length} dica="Planos que terminam em até 15 dias.">
          {renovar.length ? renovar.map(r => (
            <Linha key={r.aluno.id} titulo={r.aluno.nome} sub={r.diasFimPlano! < 0 ? `Plano terminou há ${-r.diasFimPlano!} dias` : `Plano termina em ${r.diasFimPlano} dias (${dataBR(r.aluno.fim_plano)})`} onPress={() => abrir(r.aluno.id)} />
          )) : <Vazio texto="Nenhuma renovação próxima." />}
        </Bloco>
      </Grade>
    </PaginaCoach>
  );
}
