import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { useApp } from '../../lib/contexto.tsx';
import {
  alternarDiaSos, iniciarProtocoloSos, meusProtocolosSos, registrarPedidoMelhorEsforco,
  WHATSAPP_GT_PADRAO, type CenarioSos, type ProtocoloSos,
} from '../../lib/dados.ts';
import { diasEntre, hojeLocal, linkWhatsApp } from '../../regras/regras.ts';
import { FONTES } from '../../lib/tema.ts';
import { Botao, Cartao, Tela, Texto, Titulo, Carregando } from '../../ui/base.tsx';

// SOS Anti-Recaída: situações com protocolo de 7 dias (protótipo), sem culpa.
// Em doença, dor ou lesão: sempre orientar a seguir o médico, sem recomendação própria.
interface Cenario { rotulo: string; acolhimento: string; dias: string[] }

const CENARIOS: Record<CenarioSos, Cenario> = {
  viagem: {
    rotulo: 'Vou viajar',
    acolhimento: 'Viajar faz parte da vida — e do plano também. Não é sobre perfeição fora de casa, é sobre voltar sem precisar recomeçar do zero.',
    dias: ['Avise o destino e os dias no grupo', 'Treino de quarto de hotel: 25 min, só peso do corpo', 'Café da manhã do hotel: proteína primeiro', 'Caminhe 30 min conhecendo a cidade', 'Uma garrafa de água sempre com você', 'Refeição livre planejada, não acidental', 'Feedback Day no último dia, mesmo fora'],
  },
  festa: {
    rotulo: 'Festa ou evento',
    acolhimento: 'Você não precisa escolher entre viver e cuidar de você. Uma festa não apaga o que você construiu — o que importa é a refeição seguinte.',
    dias: ['Coma normalmente antes, não chegue com fome', 'Escolha 1 coisa que você realmente quer', 'Alterne cada bebida com 1 copo de água', 'No dia seguinte, treino normal, sem compensar', 'Volte ao plano na primeira refeição', 'Durma bem: segura a fome do dia seguinte', 'Feedback Day contando como foi'],
  },
  tpm: {
    rotulo: 'TPM / ciclo',
    acolhimento: 'Seu corpo está trabalhando mais essa semana, e está tudo bem ajustar o ritmo. Constância também é saber pegar leve sem abandonar.',
    dias: ['Reduza a carga, não pule o treino', 'Inclua 1 fruta ou chocolate amargo planejado', 'Priorize sono e água', 'Caminhada leve nos dias de mais desconforto', 'Não suba na balança esta semana', 'Fale com a equipe se precisar', 'Feedback Day com nota de energia sincera'],
  },
  corrida: {
    rotulo: 'Semana corrida',
    acolhimento: 'Semana cheia não é semana perdida. Versão mínima feita vale mais que plano perfeito adiado.',
    dias: ['Treino express: 3 exercícios, 20 min', 'Marmitas do domingo para 3 dias', 'Meta mínima de 6 mil passos', '70% do plano já conta', 'Durma 30 min mais cedo 2 dias', 'Uma refeição por dia 100% no plano', 'Feedback Day, mesmo curto'],
  },
  doente: {
    rotulo: 'Fiquei doente',
    acolhimento: 'Agora o cuidado é outro: descansar e se recuperar. Seu lugar na GT continua aqui quando você voltar — sem pressa e sem culpa.',
    dias: ['Descanse: hoje não é dia de treino', 'Siga a orientação do seu médico', 'Hidratação em primeiro lugar', 'Coma o que conseguir, com calma', 'Volte com treino leve quando estiver bem', 'Avise o coach para ajustar sua semana', 'Feedback Day quando voltar'],
  },
  ansiedade: {
    rotulo: 'Comendo por ansiedade',
    acolhimento: 'Isso acontece, e não te faz menos comprometida. A gente cuida do momento, sem julgamento, e segue da próxima refeição.',
    dias: ['Pare 2 minutos e beba um copo de água', 'Saia do ambiente da comida por 10 min', 'Deixe uma opção planejada à mão', 'Caminhada curta ou alongamento', 'Escreva no app o que você sentiu', 'Sem culpa: a próxima refeição é no plano', 'Fale com o coach no Feedback Day'],
  },
};
const ORDEM: CenarioSos[] = ['viagem', 'festa', 'tpm', 'corrida', 'doente', 'ansiedade'];

export default function TelaSos() {
  const app = useApp();
  const a = app.aluno, r = app.resumo, c = app.cores;
  const [cenario, setCenario] = useState<CenarioSos | null>(null);
  const [protocolo, setProtocolo] = useState<ProtocoloSos | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmacao, setConfirmacao] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!a) return;
    let vivo = true;
    meusProtocolosSos(a.id).then(lista => {
      const ativo = lista.find(p => !p.concluido_em) ?? null;
      if (vivo && ativo) { setProtocolo(ativo); setCenario(ativo.cenario); }
    }).catch(e => { if (vivo) setErro(`Não consegui carregar seu protocolo: ${(e as Error).message} Você ainda pode falar com a equipe.`); });
    return () => { vivo = false; };
  }, [a]);

  if (!a || !r) return <Carregando />;

  const def = cenario ? CENARIOS[cenario] : null;
  const doCenario = protocolo && protocolo.cenario === cenario ? protocolo : null;
  const diaAtual = doCenario ? Math.min(7, Math.max(1, diasEntre(doCenario.inicio, hojeLocal()) + 1)) : null;
  const feitos = doCenario?.dias_feitos ?? [];

  function mensagem(situacao: string | null): string {
    return `SOS Anti-Recaída · ${a!.nome}\nNível ${r!.nomeNivel} · sequência ${r!.sequencia} sem.` +
      (situacao ? `\nSituação: ${situacao}` : '') +
      (doCenario ? `\nProtocolo: dia ${diaAtual} de 7, ${feitos.length} ${feitos.length === 1 ? 'dia feito' : 'dias feitos'}` : '');
  }

  async function pedirAjuda(situacao: string | null) {
    // WhatsApp primeiro e independente do banco: emergência não espera o Supabase.
    setOcupado(true); setErro(null); setConfirmacao(null);
    const registro = registrarPedidoMelhorEsforco(a!, 'sos',
      situacao ? { 'Situação': situacao, 'Origem': 'SOS Anti-Recaída' } : { 'Origem': 'SOS Anti-Recaída' }, null);
    let abriu = true;
    try { await Linking.openURL(linkWhatsApp(app.config?.whatsapp || WHATSAPP_GT_PADRAO, mensagem(situacao))); }
    catch { abriu = false; }
    const gravou = await registro;
    setConfirmacao(
      abriu && gravou ? 'Pedido registrado no painel da equipe e WhatsApp aberto — é só confirmar o envio por lá.'
      : abriu ? 'WhatsApp aberto com sua mensagem — é só confirmar o envio. (O registro no painel falhou agora, mas a equipe recebe pelo WhatsApp.)'
      : gravou ? 'Pedido registrado no painel da equipe. Não consegui abrir o WhatsApp neste aparelho — chame a equipe pelo seu WhatsApp.'
      : 'Não consegui abrir o WhatsApp nem registrar o pedido. Verifique a internet e tente de novo, ou chame a equipe direto no WhatsApp.');
    setOcupado(false);
  }

  async function comecar() {
    if (!cenario) return;
    setOcupado(true); setErro(null);
    try {
      setProtocolo(await iniciarProtocoloSos(a!, cenario));
      setConfirmacao('Protocolo começado. Um dia de cada vez — hoje é o dia 1.');
    } catch (e) { setErro((e as Error).message); }
    setOcupado(false);
  }

  async function alternarDia(dia: number) {
    if (!doCenario) return;
    setErro(null);
    try {
      const p = await alternarDiaSos(a!, doCenario, dia);
      setProtocolo(p);
      if (p.concluido_em) setConfirmacao('Protocolo de 7 dias concluído. Você atravessou a semana difícil sem deixar 1 dia virar 2.');
    } catch (e) { setErro((e as Error).message); }
  }

  return (
    <Tela>
      <View>
        <Titulo>SOS <Text style={{ color: c.destaque }}>Anti-Recaída</Text></Titulo>
        <Texto mudo tamanho={14}>A vida vai atrapalhar. O que importa é não deixar 1 dia virar 2.</Texto>
      </View>

      <Botao titulo="Falar agora com a equipe" ocupado={ocupado} onPress={() => pedirAjuda(def?.rotulo ?? null)} />
      {confirmacao ? <Cartao style={{ borderWidth: 1, borderColor: c.destaque }}><Texto tamanho={14}>{confirmacao}</Texto></Cartao> : null}
      {erro ? <Texto tamanho={14} style={{ color: c.destaqueClaro }}>{erro}</Texto> : null}

      <Texto forte tamanho={15}>O que está acontecendo?</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {ORDEM.map(k => {
          const ativo = cenario === k;
          return (
            <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: ativo }}
              onPress={() => { setCenario(k); setConfirmacao(null); }}
              style={({ pressed }) => ({
                flexBasis: '47%', flexGrow: 1, minHeight: 52, borderRadius: 12, padding: 12, justifyContent: 'center',
                backgroundColor: ativo ? c.selecionado : c.cartao, borderWidth: 1,
                borderColor: ativo ? c.destaque : c.linha, opacity: pressed ? 0.85 : 1,
              })}>
              <Text style={{ fontFamily: FONTES.textoForte, fontSize: 15, color: ativo ? c.destaqueClaro : c.texto }}>{CENARIOS[k].rotulo}</Text>
              {protocolo?.cenario === k && !protocolo.concluido_em
                ? <Text style={{ fontFamily: FONTES.texto, fontSize: 12, color: c.mudo }}>Protocolo em andamento</Text> : null}
            </Pressable>
          );
        })}
      </View>

      {def && cenario ? (
        <Cartao>
          <Titulo tamanho={26}>Seu protocolo de 7 dias</Titulo>
          <Texto tamanho={14}>{def.acolhimento}</Texto>
          {cenario === 'doente' ? (
            <View style={{ borderWidth: 1, borderColor: c.destaque, borderRadius: 12, padding: 12 }}>
              <Texto forte tamanho={14}>Saúde primeiro</Texto>
              <Texto tamanho={14}>Em caso de doença, dor ou lesão, siga a orientação do seu médico. A equipe ajusta treino e dieta quando você estiver bem — nada de treinar doente para “não perder o ritmo”.</Texto>
            </View>
          ) : null}

          {doCenario ? (
            <>
              <View style={{ height: 10, backgroundColor: c.cartao2, borderRadius: 5, overflow: 'hidden', marginTop: 4 }}>
                <View style={{ width: `${Math.round((feitos.length / 7) * 100)}%`, height: '100%', backgroundColor: c.destaque }} />
              </View>
              <Texto mudo tamanho={13}>
                {doCenario.concluido_em
                  ? 'Protocolo concluído. Se a situação voltar, é só começar de novo.'
                  : `Você está no dia ${diaAtual} de 7 · ${feitos.length} ${feitos.length === 1 ? 'dia feito' : 'dias feitos'}. Toque num dia para marcar.`}
              </Texto>
            </>
          ) : (
            <Botao titulo="Começar protocolo de 7 dias" ocupado={ocupado} onPress={comecar} />
          )}

          {def.dias.map((passo, i) => {
            const dia = i + 1;
            const feito = feitos.includes(dia);
            const ehHoje = !!doCenario && !doCenario.concluido_em && dia === diaAtual;
            return (
              <Pressable key={dia} disabled={!doCenario} accessibilityRole="checkbox"
                accessibilityState={{ checked: feito, disabled: !doCenario }}
                accessibilityLabel={`Dia ${dia}: ${passo}`}
                onPress={() => alternarDia(dia)}
                style={({ pressed }) => ({
                  flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 52, borderRadius: 12, padding: 12,
                  backgroundColor: ehHoje ? c.selecionado : c.cartao2,
                  borderWidth: 1, borderColor: ehHoje ? c.destaque : 'transparent',
                  opacity: pressed && doCenario ? 0.85 : 1,
                })}>
                <View style={{
                  width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: feito ? c.destaque : 'transparent', borderWidth: 1.5, borderColor: feito ? c.destaque : c.mudo,
                }}>
                  {feito ? <Text style={{ fontFamily: FONTES.negrito, fontSize: 14, color: c.sobreDestaque }}>✓</Text> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: FONTES.negrito, fontSize: 13, color: ehHoje ? c.destaqueClaro : c.mudo }}>
                    DIA {dia}{ehHoje ? ' · HOJE' : ''}
                  </Text>
                  <Texto tamanho={14} mudo={feito}>{passo}</Texto>
                </View>
              </Pressable>
            );
          })}

          <Botao titulo="Avisar meu coach" tipo="secundario" ocupado={ocupado} onPress={() => pedirAjuda(def.rotulo)} />
        </Cartao>
      ) : (
        <Texto mudo tamanho={14}>Escolha a situação acima e receba um passo prático para cada um dos próximos 7 dias.</Texto>
      )}
    </Tela>
  );
}
