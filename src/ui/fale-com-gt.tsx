// Bloco "Fale com a GT": 4 pedidos que registram no banco (painel do coach)
// e abrem o WhatsApp da equipe com mensagem pronta e o histórico da aluna.
import { useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useApp } from '../lib/contexto.tsx';
import { registrarPedidoMelhorEsforco, WHATSAPP_GT_PADRAO, type TipoPedido } from '../lib/dados.ts';
import { linkWhatsApp } from '../regras/regras.ts';
import { FONTES } from '../lib/tema.ts';
import { Botao, Cartao, Texto, Titulo } from './base.tsx';

interface Grupo { rotulo: string; opcoes: string[]; multiplo?: boolean }
interface Definicao { titulo: string; subtitulo: string; descricao: string; nomeMensagem: string; grupos: Grupo[]; urgente?: boolean }

const PEDIDOS: Record<Exclude<TipoPedido, 'renovacao'>, Definicao> = {
  sos: {
    titulo: 'SOS agora', subtitulo: 'Preciso de ajuda hoje', nomeMensagem: 'SOS', urgente: true,
    descricao: 'Sem julgamento. Conta o que está acontecendo que a gente ajusta hoje. Se for dor, lesão ou doença, siga a orientação do seu médico e avise a equipe.',
    grupos: [{ rotulo: 'O que houve?', opcoes: ['Vou desandar hoje', 'Comi fora do plano', 'Sem tempo pra treinar', 'Dor ou lesão', 'Desânimo', 'Outro'] }],
  },
  conversa: {
    titulo: 'Quero conversar', subtitulo: 'Treino, dieta, cabeça', nomeMensagem: 'Quero conversar',
    descricao: 'Escolha o assunto pra cair direto com quem resolve.',
    grupos: [
      { rotulo: 'Assunto', opcoes: ['Treino', 'Dieta', 'Resultados', 'Motivação', 'Meu plano / pagamento', 'Outro'] },
      { rotulo: 'Como prefere?', opcoes: ['Mensagem', 'Áudio', 'Ligação'] },
    ],
  },
  aula: {
    titulo: 'Aula presencial', subtitulo: 'Treinar com a equipe', nomeMensagem: 'Aula presencial',
    descricao: 'Treino guiado com a equipe GT em Campo Grande.',
    grupos: [
      { rotulo: 'Foco da aula', opcoes: ['Técnica dos exercícios', 'Treino completo', 'Glúteo e pernas', 'Superiores', 'Mobilidade'] },
      { rotulo: 'Melhor período', opcoes: ['Manhã', 'Tarde', 'Noite'] },
      { rotulo: 'Dias', opcoes: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], multiplo: true },
    ],
  },
  avaliacao: {
    titulo: 'Avaliação presencial', subtitulo: 'Medidas e reajuste', nomeMensagem: 'Avaliação presencial',
    descricao: 'Medidas, fotos e reajuste do protocolo. O ideal é a cada 90 dias.',
    grupos: [
      { rotulo: 'Motivo', opcoes: ['Reavaliação de rotina', 'Estagnei', 'Mudar objetivo', 'Voltar após pausa'] },
      { rotulo: 'Melhor período', opcoes: ['Manhã', 'Tarde', 'Noite'] },
      { rotulo: 'Dias', opcoes: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], multiplo: true },
    ],
  },
};
type TipoFale = Exclude<TipoPedido, 'renovacao'>;
const ORDEM: TipoFale[] = ['sos', 'conversa', 'aula', 'avaliacao'];

export function FaleComGT() {
  const app = useApp();
  const c = app.cores, a = app.aluno, r = app.resumo;
  const [tipo, setTipo] = useState<TipoFale | null>(null);
  const [sel, setSel] = useState<Record<string, string | string[]>>({});
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [confirmacao, setConfirmacao] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  if (!a || !r) return null;

  const def = tipo ? PEDIDOS[tipo] : null;

  function abrir(t: TipoFale) { setTipo(t); setSel({}); setTexto(''); setErro(null); setConfirmacao(null); }
  function fechar() { if (!enviando) setTipo(null); }

  function alternar(g: Grupo, opcao: string) {
    setSel(s => {
      if (g.multiplo) {
        const atual = Array.isArray(s[g.rotulo]) ? (s[g.rotulo] as string[]) : [];
        return { ...s, [g.rotulo]: atual.includes(opcao) ? atual.filter(x => x !== opcao) : [...atual, opcao] };
      }
      return { ...s, [g.rotulo]: s[g.rotulo] === opcao ? '' : opcao };
    });
  }

  function mensagem(): string {
    const ultimo = [...app.checkins].sort((x, y) => y.data.localeCompare(x.data))[0];
    let m = `${def!.nomeMensagem} · ${a!.nome}\nNível ${r!.nomeNivel} · sequência ${r!.sequencia} sem. · último feedback: treino ${ultimo ? ultimo.treino : '—'}, dieta ${ultimo ? ultimo.dieta : '—'}`;
    for (const g of def!.grupos) {
      const v = sel[g.rotulo];
      const lista = Array.isArray(v) ? v : v ? [v] : [];
      if (lista.length) m += `\n${g.rotulo}: ${lista.join(', ')}`;
    }
    if (texto.trim()) m += `\n\n${texto.trim()}`;
    return m;
  }

  async function enviar() {
    if (!tipo || !def) return;
    setEnviando(true); setErro(null);
    const opcoes: Record<string, string | string[]> = {};
    for (const g of def.grupos) {
      const v = sel[g.rotulo];
      if (Array.isArray(v) ? v.length : v) opcoes[g.rotulo] = v;
    }
    // WhatsApp independente do banco: grava em paralelo, melhor esforço.
    const msg = mensagem();
    const registro = registrarPedidoMelhorEsforco(a!, tipo, opcoes, texto.trim() || null);
    const numero = app.config?.whatsapp || WHATSAPP_GT_PADRAO;
    let abriu = true;
    try { await Linking.openURL(linkWhatsApp(numero, msg)); } catch { abriu = false; }
    const gravou = await registro;
    setTipo(null);
    setConfirmacao(
      abriu && gravou ? `Pedido registrado: ${def.titulo}. Ele já aparece no painel da equipe — agora é só confirmar o envio no WhatsApp.`
      : abriu ? `WhatsApp aberto com seu pedido (${def.titulo}) — é só confirmar o envio. O registro no painel falhou agora.`
      : gravou ? `Pedido registrado no painel da equipe (${def.titulo}). Não consegui abrir o WhatsApp neste aparelho.`
      : 'Não consegui abrir o WhatsApp nem registrar o pedido. Verifique a internet e tente de novo.');
    setEnviando(false);
  }

  return (
    <Cartao>
      <Titulo tamanho={26}>Fale com a GT</Titulo>
      <Texto mudo tamanho={14}>Seu pedido chega no WhatsApp da equipe com o seu histórico.</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {ORDEM.map(t => {
          const d = PEDIDOS[t];
          return (
            <Pressable key={t} onPress={() => abrir(t)} accessibilityRole="button" accessibilityLabel={`${d.titulo}. ${d.subtitulo}`}
              style={({ pressed }) => ({
                flexBasis: '47%', flexGrow: 1, minHeight: 64, borderRadius: 12, padding: 12, justifyContent: 'center',
                backgroundColor: d.urgente ? c.destaque : c.cartao2, borderWidth: d.urgente ? 0 : 1, borderColor: c.linha,
                opacity: pressed ? 0.85 : 1,
              })}>
              <Text style={{ fontFamily: FONTES.textoForte, fontSize: 16, color: d.urgente ? c.sobreDestaque : c.texto }}>{d.titulo}</Text>
              <Text style={{ fontFamily: FONTES.texto, fontSize: 13, color: d.urgente ? c.sobreDestaque : c.mudo }}>{d.subtitulo}</Text>
            </Pressable>
          );
        })}
      </View>
      {confirmacao ? <Texto tamanho={14} style={{ color: c.destaqueClaro }}>{confirmacao}</Texto> : null}

      <Modal visible={!!tipo} transparent animationType="slide" onRequestClose={fechar}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: c.cartao, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '92%' }}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
              {def && (
                <>
                  <Titulo tamanho={34}>{def.titulo}</Titulo>
                  <Texto mudo tamanho={14}>{def.descricao}</Texto>
                  {def.grupos.map(g => (
                    <View key={g.rotulo} style={{ gap: 8 }}>
                      <Texto forte>{g.rotulo}</Texto>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={g.rotulo}>
                        {g.opcoes.map(opcao => {
                          const v = sel[g.rotulo];
                          const ativo = Array.isArray(v) ? v.includes(opcao) : v === opcao;
                          return (
                            <Pressable key={opcao} onPress={() => alternar(g, opcao)} accessibilityRole={g.multiplo ? 'checkbox' : 'radio'}
                              accessibilityState={{ selected: ativo, checked: ativo }} accessibilityLabel={opcao}
                              style={{ minHeight: 44, borderRadius: 999, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center',
                                backgroundColor: ativo ? c.destaque : c.cartao2, borderWidth: ativo ? 0 : 1, borderColor: c.linha }}>
                              <Text style={{ fontFamily: FONTES.textoForte, fontSize: 14, color: ativo ? c.sobreDestaque : c.texto }}>{opcao}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ))}
                  <View style={{ gap: 6 }}>
                    <Texto forte>Quer detalhar? (opcional)</Texto>
                    <TextInput value={texto} onChangeText={setTexto} multiline accessibilityLabel="Quer detalhar?"
                      placeholder="Conta pra gente" placeholderTextColor={c.mudo}
                      style={{ minHeight: 80, borderRadius: 12, padding: 12, paddingTop: 12, textAlignVertical: 'top',
                        backgroundColor: c.cartao2, borderWidth: 1, borderColor: c.linha, color: c.texto, fontFamily: FONTES.texto, fontSize: 15 }} />
                  </View>
                  <Texto mudo tamanho={13}>O pedido aparece no painel do coach e abre o WhatsApp com seu histórico.</Texto>
                  {erro ? <Texto tamanho={14} style={{ color: c.destaqueClaro }}>{erro}</Texto> : null}
                  <Botao titulo="Enviar no WhatsApp" onPress={enviar} ocupado={enviando} />
                  <Botao titulo="Cancelar" tipo="secundario" onPress={fechar} />
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Cartao>
  );
}
