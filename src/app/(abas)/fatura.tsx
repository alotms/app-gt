import { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../lib/contexto.tsx';
import { meuDesconto, meusPagamentos, planosQueAparecemNaRenovacao, registrarPedidoMelhorEsforco, WHATSAPP_GT_PADRAO, type DescontoAluno, type PagamentoAluno } from '../../lib/dados.ts';
import { DURACAO_MESES, diasEntre, etapaDaRegua, linkWhatsApp, primeiroNome, type Data, type Plano } from '../../regras/regras.ts';
import { Botao, Carregando, Cartao, SeloNivel, Tela, Texto, Titulo, n1 } from '../../ui/base.tsx';

// Fatura da Identidade: o que a aluna construiu no ciclo + plano, vencimento e renovação.
// Sem pagamento no app e sem preços: valores são conversa com a equipe no WhatsApp.
// Cobrança sempre acolhedora, nunca constrangendo (CDC art. 42).

const NOME_PLANO: Record<Plano, string> = {
  mensal: 'Mensal', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual', presencial: 'Presencial',
};
const PLANOS: Plano[] = ['mensal', 'trimestral', 'semestral', 'anual', 'presencial'];
const br = (d: Data) => d.split('-').reverse().join('/');

function textoRegua(pagoAte: Data | null, hoje: Data): string | null {
  if (!pagoAte) return null;
  const etapa = etapaDaRegua(pagoAte, hoje);
  const d = diasEntre(hoje, pagoAte);
  if (!etapa) return `Tudo em dia. Seu próximo vencimento é ${br(pagoAte)}.`;
  if (etapa === 'lembrete') return `Passando para lembrar com carinho: seu vencimento é ${br(pagoAte)} (${d} ${d === 1 ? 'dia' : 'dias'}). Qualquer dúvida, chama a equipe no WhatsApp.`;
  if (etapa === 'vence_hoje') return `Hoje é o dia do seu vencimento (${br(pagoAte)}). Quando puder, acerta com a equipe pelo WhatsApp — sem pressa e sem constrangimento.`;
  return `Seu vencimento foi ${br(pagoAte)} e a gente sabe que a vida aperta. Chama a equipe no WhatsApp para combinarmos o melhor caminho para você continuar.`;
}

export default function TelaFatura() {
  const app = useApp();
  const r = app.resumo, a = app.aluno, c = app.cores;
  const [pagamentos, setPagamentos] = useState<PagamentoAluno[]>([]);
  const [desconto, setDesconto] = useState<DescontoAluno | null>(null);
  const [escolhido, setEscolhido] = useState<Plano | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [planosVisiveis, setPlanosVisiveis] = useState<Plano[] | null>(null);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    if (!a) return;
    meusPagamentos(a.id).then(setPagamentos).catch(e => setErroCarga((e as Error).message));
    meuDesconto(a.id).then(setDesconto).catch(e => setErroCarga((e as Error).message));
    planosQueAparecemNaRenovacao().then(setPlanosVisiveis).catch(() => setPlanosVisiveis(null));
  }, [a?.id, recarga]);

  if (!r || !a) return <Carregando />;
  const hoje = r.hoje;
  const fimEm = a.fim_plano ? diasEntre(hoje, a.fim_plano) : null;
  const pagoEm = a.pago_ate ? diasEntre(hoje, a.pago_ate) : null;
  // Mensal/presencial (sem fim distante) também vê renovação: perto do vencimento ou sempre que quiser antecipar.
  const mostrarRenovacao = (fimEm !== null && fimEm <= 15)
    || (pagoEm !== null && pagoEm <= 15)
    || a.plano === 'mensal' || a.plano === 'presencial';
  const planosRenovacao = PLANOS.filter(pl => planosVisiveis === null || planosVisiveis.includes(pl));
  const regua = textoRegua(a.pago_ate, hoje);
  const fraseSaldo = r.saldo >= 80 ? 'Ciclo de identidade construída.'
    : r.saldo >= 55 ? 'Base sólida. O próximo ciclo é de consolidar.'
    : 'Ciclo de reconstrução. A constância é o próximo passo.';

  async function renovar() {
    if (!escolhido || !a || !r) return;
    setOcupado(true); setAviso(null);
    const msg = `Oi, equipe GT! Sou ${primeiroNome(a.nome)} e quero renovar no plano ${NOME_PLANO[escolhido].toLowerCase()}. `
      + `Estou no nível ${r.nomeNivel}, com ${r.saldo} pts neste ciclo e sequência de ${r.sequencia} semanas. Podem me passar os valores e as formas de pagamento?`;
    // WhatsApp independente do banco: grava em paralelo, melhor esforço.
    const registro = registrarPedidoMelhorEsforco(a, 'renovacao', { plano: escolhido }, null);
    let abriu = true;
    try { await Linking.openURL(linkWhatsApp(app.config?.whatsapp ?? WHATSAPP_GT_PADRAO, msg)); } catch { abriu = false; }
    const gravou = await registro;
    setAviso(
      abriu && gravou ? 'Pedido de renovação registrado no painel da equipe e WhatsApp aberto — é só confirmar o envio por lá.'
      : abriu ? 'WhatsApp aberto com seu pedido de renovação — é só confirmar o envio. O registro no painel falhou agora.'
      : gravou ? 'Pedido de renovação registrado no painel da equipe. Não consegui abrir o WhatsApp neste aparelho.'
      : 'Não consegui abrir o WhatsApp nem registrar o pedido. Verifique a internet e tente de novo.');
    setOcupado(false);
  }

  return (
    <Tela>
      <View>
        <Titulo>Fatura da Identidade</Titulo>
        <Texto mudo tamanho={14}>Ciclo de {br(r.inicioCiclo)} a {br(hoje)}</Texto>
      </View>

      <Cartao>
        <Texto mudo tamanho={14}>Saldo do ciclo</Texto>
        <Titulo tamanho={64} cor={c.destaqueClaro}>{r.saldo} pts</Titulo>
        <Texto mudo tamanho={14}>{fraseSaldo}</Texto>
        <SeloNivel id={r.nivel.id} nome={r.nomeNivel} />
      </Cartao>

      {erroCarga ? (
        <Cartao style={{ borderWidth: 1, borderColor: '#ff6b6b' }}>
          <Texto tamanho={14}>{erroCarga}</Texto>
          <Botao titulo="Tentar de novo" tipo="secundario" onPress={() => setRecarga(v => v + 1)} />
        </Cartao>
      ) : null}

      <Cartao>
        <Linha rotulo="Feedback Days enviados" valor={`${r.enviados} de ${r.previstos} (${Math.round(r.taxa * 100)}%)`} />
        <Linha rotulo="Maior sequência" valor={`${r.recorde} semanas`} />
        <Linha rotulo="Nota média de treino" valor={n1(r.mediaTreino)} />
        <Linha rotulo="Nota média de dieta" valor={n1(r.mediaDieta)} />
        <Linha rotulo="Sono médio" valor={n1(r.mediaSono)} />
        <Linha rotulo="Variação de peso no ciclo" valor={r.variacaoPeso === null ? '—' : `${r.variacaoPeso > 0 ? '+' : ''}${n1(r.variacaoPeso)} kg`} />
        <Linha rotulo="Meses de GT" valor={String(r.meses)} />
      </Cartao>

      <Cartao>
        <Titulo tamanho={26}>Seu plano</Titulo>
        <Linha rotulo="Plano atual" valor={NOME_PLANO[a.plano]} />
        <Linha rotulo="Dia de vencimento" valor={`dia ${a.dia_vencimento}`} />
        <Linha rotulo="Pago até" valor={a.pago_ate ? br(a.pago_ate) : '—'} />
        <Linha rotulo="Fim do plano" valor={a.fim_plano ? br(a.fim_plano) : '—'} />
        {regua ? <Texto tamanho={14}>{regua}</Texto> : null}
        {desconto && (!desconto.validade || desconto.validade >= hoje) ? (
          <Texto tamanho={14}>
            Com o seu desconto de {desconto.tipo === 'pct' ? `${String(desconto.valor).replace('.', ',')}%` : `R$ ${String(desconto.valor).replace('.', ',')} por mês`}
            {desconto.validade ? ` (válido até ${br(desconto.validade)})` : ''}.
          </Texto>
        ) : null}
        {pagamentos.length ? (
          <>
            <Texto forte tamanho={14}>Pagamentos registrados</Texto>
            {pagamentos.map(pg => (
              <Linha key={pg.id} rotulo={pg.competencia ? `Competência ${br(pg.competencia)}` : 'Pagamento'} valor={br(pg.data)} />
            ))}
          </>
        ) : null}
      </Cartao>

      {mostrarRenovacao && (
        <Cartao>
          <Titulo tamanho={26}>{fimEm !== null && fimEm < 0 ? 'Seu plano terminou'
            : fimEm !== null && fimEm <= 15 ? `Seu plano termina em ${fimEm} ${fimEm === 1 ? 'dia' : 'dias'}`
            : 'Renovar seu plano'}</Titulo>
          <Texto mudo tamanho={14}>
            {r.nomeProximo
              ? `Renovando, você mantém o que construiu e segue rumo ao ${r.nomeProximo}.`
              : 'Renovando, você mantém o Fosco e tudo o que construiu.'}
          </Texto>
          <Texto forte tamanho={15}>Escolha como quer renovar</Texto>
          {planosRenovacao.map(pl => {
            const sel = escolhido === pl;
            return (
              <Pressable key={pl} accessibilityRole="button" accessibilityState={{ selected: sel }} onPress={() => setEscolhido(pl)}
                style={{
                  minHeight: 56, borderRadius: 12, paddingHorizontal: 16, justifyContent: 'center',
                  backgroundColor: sel ? c.selecionado : c.cartao2, borderWidth: 1, borderColor: sel ? c.destaque : c.linha,
                }}>
                <Texto forte tamanho={16}>{NOME_PLANO[pl]}</Texto>
                <Texto mudo tamanho={13}>
                  {pl === 'presencial' ? 'Treino presencial com a equipe' : `${DURACAO_MESES[pl]} ${DURACAO_MESES[pl] === 1 ? 'mês' : 'meses'} de acompanhamento`}
                  {' · valores com a equipe no WhatsApp'}
                </Texto>
              </Pressable>
            );
          })}
          {planosRenovacao.length === 0 ? <Texto mudo tamanho={14}>Fale com a equipe no WhatsApp para renovar.</Texto> : null}
          <Botao
            titulo={escolhido && planosRenovacao.includes(escolhido) ? `Quero renovar no ${NOME_PLANO[escolhido].toLowerCase()}` : 'Escolha um plano para renovar'}
            onPress={renovar} ocupado={ocupado} desativado={!escolhido || !planosRenovacao.includes(escolhido)}
          />
          {aviso ? <Texto mudo tamanho={14}>{aviso}</Texto> : null}
        </Cartao>
      )}

      <Botao titulo="Ver a linha do tempo completa" tipo="secundario" onPress={() => router.push('/evolucao')} />
    </Tela>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4 }}>
      <Texto mudo tamanho={14}>{rotulo}</Texto>
      <Texto forte tamanho={14}>{valor}</Texto>
    </View>
  );
}
