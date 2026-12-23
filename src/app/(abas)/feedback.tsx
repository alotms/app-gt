import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../lib/contexto.tsx';
import { enviarCheckin, pesoValido, PESO_MIN, PESO_MAX } from '../../lib/dados.ts';
import { FONTES } from '../../lib/tema.ts';
import { Botao, Cartao, Tela, Texto, Titulo, Carregando } from '../../ui/base.tsx';

type Nota = 'treino' | 'dieta' | 'sono' | 'energia';
const ROTULOS: Record<Nota, string> = { treino: 'Treino', dieta: 'Dieta', sono: 'Sono', energia: 'Energia' };

function Escala({ valor, onChange, rotulo }: { valor: number | null; onChange: (n: number) => void; rotulo: string }) {
  const { cores } = useApp();
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Texto forte>{rotulo}</Texto>
        <Text style={{ fontFamily: FONTES.titulo, fontSize: 26, color: cores.destaqueClaro }}>{valor ?? '—'}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 3 }} accessibilityRole="radiogroup" accessibilityLabel={rotulo}>
        {Array.from({ length: 11 }, (_, n) => (
          <Pressable key={n} onPress={() => onChange(n)} accessibilityRole="radio" accessibilityState={{ selected: valor === n }} accessibilityLabel={`${rotulo} ${n}`}
            style={{ flex: 1, minHeight: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: valor !== null && n <= valor ? cores.destaque : cores.cartao2 }}>
            <Text style={{ fontFamily: FONTES.textoForte, fontSize: 13, color: valor !== null && n <= valor ? cores.sobreDestaque : cores.mudo }}>{n}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export default function Feedback() {
  const app = useApp();
  const [notas, setNotas] = useState<Record<Nota, number | null>>({ treino: null, dieta: null, sono: null, energia: null });
  const [peso, setPeso] = useState('');
  const [qtd, setQtd] = useState('');
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const c = app.cores;
  if (!app.aluno || !app.resumo) return <Carregando />;

  const campo = { backgroundColor: c.cartao2, borderColor: c.linha, borderWidth: 1, borderRadius: 12, minHeight: 48, paddingHorizontal: 12, color: c.texto, fontFamily: FONTES.texto, fontSize: 16 } as const;
  const completo = notas.treino !== null && notas.dieta !== null;

  async function enviar() {
    setOcupado(true); setErro(null);
    try {
      const pesoN = peso.trim() ? Number(peso.replace(',', '.')) : null;
      if (!pesoValido(pesoN)) { setErro(`Confira o peso: use um valor entre ${PESO_MIN} e ${PESO_MAX} kg, ou deixe vazio.`); setOcupado(false); return; }
      await enviarCheckin(app.aluno!, {
        treino: notas.treino!, dieta: notas.dieta!, sono: notas.sono, energia: notas.energia,
        peso: pesoN,
        treinos_semana: qtd ? Math.max(0, Math.min(14, parseInt(qtd, 10) || 0)) : null,
        texto: texto.trim() || null,
      });
      await app.recarregar();
      setNotas({ treino: null, dieta: null, sono: null, energia: null }); setPeso(''); setQtd(''); setTexto('');
      router.navigate('/inicio');
    } catch (e) { setErro((e as Error).message); }
    setOcupado(false);
  }

  if (app.resumo.feedbackHoje) {
    const u = app.checkins[0];
    return (
      <Tela>
        <Titulo>Feedback Day</Titulo>
        <Cartao>
          <Texto forte>Você já enviou o feedback de hoje.</Texto>
          <Texto mudo>Treino {u?.treino} · Dieta {u?.dieta}{u?.peso ? ` · ${String(u.peso).replace('.', ',')} kg` : ''}</Texto>
          {u?.resposta_coach ? <Texto>Resposta do coach: {u.resposta_coach}</Texto> : <Texto mudo>A equipe GT vai responder por aqui.</Texto>}
        </Cartao>
      </Tela>
    );
  }

  const respostaAnterior = app.checkins.find(x => x.resposta_coach);
  return (
    <Tela>
      <Titulo>Feedback Day</Titulo>
      <Texto mudo>Seja sincero(a): é com isso que ajustamos seu treino e sua dieta.</Texto>
      {respostaAnterior ? (
        <Cartao>
          <Texto forte tamanho={14}>Última resposta da equipe</Texto>
          <Texto tamanho={14}>{respostaAnterior.resposta_coach}</Texto>
          <Texto mudo tamanho={13}>Feedback de {respostaAnterior.data.split('-').reverse().slice(0, 2).join('/')} · treino {respostaAnterior.treino} · dieta {respostaAnterior.dieta}</Texto>
        </Cartao>
      ) : null}
      <Cartao style={{ gap: 16 }}>
        {(Object.keys(ROTULOS) as Nota[]).map(k => (
          <Escala key={k} rotulo={ROTULOS[k]} valor={notas[k]} onChange={n => setNotas(x => ({ ...x, [k]: n }))} />
        ))}
      </Cartao>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1, gap: 6 }}><Texto forte>Peso (kg)</Texto><TextInput style={campo} value={peso} onChangeText={setPeso} keyboardType="decimal-pad" placeholder="68,5" placeholderTextColor={c.mudo} accessibilityLabel="Peso em quilos" /></View>
        <View style={{ flex: 1, gap: 6 }}><Texto forte>Treinos na semana</Texto><TextInput style={campo} value={qtd} onChangeText={setQtd} keyboardType="number-pad" placeholder="4" placeholderTextColor={c.mudo} accessibilityLabel="Treinos na semana" /></View>
      </View>
      <View style={{ gap: 6 }}>
        <Texto forte>Como você está?</Texto>
        <TextInput style={[campo, { minHeight: 90, paddingTop: 12, textAlignVertical: 'top' }]} value={texto} onChangeText={setTexto} multiline placeholder="Conta pra gente o que foi bem e o que pesou" placeholderTextColor={c.mudo} accessibilityLabel="Como você está" />
      </View>
      <Botao titulo="Enviar feedback" onPress={enviar} ocupado={ocupado} desativado={!completo} />
      {!completo && <Texto mudo tamanho={13}>Dê pelo menos as notas de treino e dieta.</Texto>}
      {erro ? <Texto style={{ color: '#ff6b6b' }}>{erro}</Texto> : null}
    </Tela>
  );
}
