import { useCallback, useState } from 'react';
import { Image, Linking, Platform, Pressable, Share, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useApp } from '../../../lib/contexto.tsx';
import {
  ficha, criarConvite, responderCheckin, avaliarEnvio, registrarPagamento, mudarPedido, OBJETIVOS,
  type Ficha, type EnvioCoach, type CheckinCoach,
} from '../../../lib/dados-coach.ts';
import { FONTES } from '../../../lib/tema.ts';
import { Botao, Texto, Titulo } from '../../../ui/base.tsx';
import { Bloco, Campo, Chips, COR_RISCO, Grade, Linha, Numero, PaginaCoach, Selo, Vazio, brl, dataBR, kg, lerDataBR, paraDataBR, resumir } from '../../../ui/coach.tsx';
import { evolucaoGeral, metricasPorEtapa, hojeLocal, linkWhatsApp, primeiroNome, NOME_OBJETIVO, nomeNivel, calcularNivel, mesesCompletos, constancia, inicioDoCiclo, type Objetivo } from '../../../regras/regras.ts';

const n1 = (x: number | null) => (x === null ? '—' : x.toFixed(1).replace('.', ','));

export default function FichaAluno() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApp();
  const c = app.cores;
  const [f, setF] = useState<Ficha | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [confirmaPgto, setConfirmaPgto] = useState(false);
  const [linkConvite, setLinkConvite] = useState<string | null>(null);
  const carregar = useCallback(() => { setErro(null); ficha(String(id)).then(setF).catch(e => setErro((e as Error).message)); }, [id]);
  useFocusEffect(carregar);

  if (!f) return (
    <PaginaCoach titulo="Aluno">
      {erro ? <><Texto>{erro}</Texto><Botao titulo="Tentar de novo" tipo="secundario" onPress={carregar} /></> : <Texto mudo>Carregando…</Texto>}
    </PaginaCoach>
  );
  const a = f.aluno;
  const hoje = hojeLocal();
  const r = resumir(a, f.checkins);
  const ev = evolucaoGeral(a.inicio, f.checkins, hoje);
  const etapas = metricasPorEtapa(f.etapas, f.checkins, hoje).reverse();
  const ini = inicioDoCiclo(a, hoje);
  const nivel = calcularNivel(mesesCompletos(a.inicio, hoje), constancia(f.checkins.map(x => x.data), ini, hoje).taxa).atual;
  const pendentes = f.envios.filter(e => e.status === 'pendente');
  const avaliados = f.envios.filter(e => e.status === 'avaliado');
  const etapaAtual = f.etapas.length ? f.etapas[f.etapas.length - 1] : null;

  async function convite() {
    try {
      const link = await criarConvite(a);
      setLinkConvite(link);
      if (!a.whatsapp) {
        setAviso('Convite gerado. Este aluno não tem WhatsApp cadastrado — copie o link abaixo e envie pelo canal que preferir. Links anteriores foram invalidados.');
        return;
      }
      try {
        await Linking.openURL(linkWhatsApp(a.whatsapp, `Oi, ${primeiroNome(a.nome)}! Seu App GT chegou. Entre por este link para ativar (vale 7 dias): ${link}`));
        setAviso('Convite gerado e WhatsApp aberto. Links anteriores foram invalidados; o link também está abaixo para copiar.');
      } catch {
        setAviso('Convite gerado, mas não consegui abrir o WhatsApp. Copie o link abaixo e envie manualmente.');
      }
    } catch (e) { setAviso((e as Error).message); }
  }
  async function copiarConvite() {
    if (!linkConvite) return;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(linkConvite);
        setAviso('Link do convite copiado.');
      } else {
        await Share.share({ message: linkConvite });
      }
    } catch { setAviso('Não consegui copiar. Selecione o link abaixo e copie manualmente.'); }
  }
  async function pagar() {
    if (!confirmaPgto) { setConfirmaPgto(true); return; }
    setConfirmaPgto(false);
    try { const novo = await registrarPagamento(a); setAviso(`Pagamento registrado. Pago até ${dataBR(novo)}.`); carregar(); }
    catch (e) { setAviso((e as Error).message); }
  }

  return (
    <PaginaCoach titulo={a.nome}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <Selo texto={`risco ${r.risco.score}`} cor={COR_RISCO[r.risco.faixa]} />
        <Selo texto={`nível ${nomeNivel(nivel.id, a.tema)}`} cor={c.destaqueClaro} />
        <Selo texto={a.status} cor={c.mudo} />
        <Texto mudo tamanho={14}>{a.plano} · {brl(a.valor_mensal)} · vence dia {a.dia_vencimento} · pago até {dataBR(a.pago_ate)}{a.fim_plano ? ` · plano até ${dataBR(a.fim_plano)}` : ''}</Texto>
      </View>
      {r.risco.motivos.length ? <Texto tamanho={14} style={{ color: COR_RISCO[r.risco.faixa] }}>{r.risco.motivos.join(' · ')}</Texto> : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <View style={{ flexGrow: 1, flexBasis: 150 }}><Botao titulo="WhatsApp" onPress={() => { if (!a.whatsapp) { setAviso('Este aluno não tem WhatsApp cadastrado. Edite o cadastro para adicionar.'); return; } Linking.openURL(linkWhatsApp(a.whatsapp, `Oi, ${primeiroNome(a.nome)}!`)).catch(() => setAviso('Não consegui abrir o WhatsApp neste aparelho.')); }} /></View>
        {a.user_id ? null : <View style={{ flexGrow: 1, flexBasis: 150 }}><Botao titulo="Enviar convite do app" tipo="secundario" onPress={convite} /></View>}
        <View style={{ flexGrow: 1, flexBasis: 150 }}><Botao titulo={confirmaPgto ? `Confirmar ${brl(a.valor_mensal)}` : 'Registrar pagamento'} tipo="secundario" onPress={pagar} /></View>
        <View style={{ flexGrow: 1, flexBasis: 150 }}><Botao titulo="Editar cadastro" tipo="secundario" onPress={() => router.push({ pathname: '/coach/cadastro', params: { id: a.id } })} /></View>
      </View>
      {aviso ? <Texto mudo tamanho={14}>{aviso}</Texto> : null}
      {linkConvite ? (
        <View style={{ gap: 8 }}>
          <Text selectable style={{ fontFamily: FONTES.texto, fontSize: 14, color: c.destaqueClaro }}>{linkConvite}</Text>
          <Botao titulo="Copiar link do convite" tipo="secundario" onPress={copiarConvite} />
        </View>
      ) : null}

      <Grade base={160}>
        <Numero rotulo="Peso" valor={`${n1(ev.pesoInicial)} → ${n1(ev.pesoAtual)}`} />
        <Numero rotulo="Variação total" valor={kg(ev.variacao)} destaque />
        <Numero rotulo="Constância desde o início" valor={`${Math.round(ev.constancia * 100)}%`} />
        <Numero rotulo="Feedbacks / semanas" valor={`${ev.feedbacks} / ${ev.semanas}`} />
      </Grade>

      {pendentes.map(e => <AvaliarFotos key={e.id} envio={e} anterior={avaliados.find(v => v.data < e.data) ?? null} etapaAtualKcal={etapaAtual?.calorias ?? null} onFeito={() => { setAviso('Avaliação salva.'); carregar(); }} />)}

      <Bloco titulo="Linha do tempo" dica="Etapas do protocolo com as métricas do período. A mais recente primeiro.">
        {etapas.length ? etapas.map((m, i) => (
          <View key={m.etapa.id} style={{ borderTopWidth: 1, borderTopColor: c.linha, paddingVertical: 10, gap: 4 }}>
            <Texto mudo tamanho={12} forte>{i === 0 ? 'ETAPA ATUAL · ' : ''}{dataBR(m.etapa.inicio)} a {i === 0 ? 'hoje' : dataBR(m.fimEfetivo)}</Texto>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <Titulo tamanho={24}>{m.etapa.nome}</Titulo>
              <Text style={{ fontFamily: FONTES.titulo, fontSize: 28, color: c.destaqueClaro }}>{m.etapa.calorias} kcal</Text>
              <Texto mudo tamanho={13}>{NOME_OBJETIVO[m.etapa.objetivo]}{m.etapa.proteina_g ? ` · P ${m.etapa.proteina_g} g · C ${m.etapa.carbo_g ?? '—'} g · G ${m.etapa.gordura_g ?? '—'} g` : ''}</Texto>
            </View>
            {m.etapa.foco_treino ? <Texto mudo tamanho={13}>Treino: {m.etapa.foco_treino}</Texto> : null}
            <Texto tamanho={14}>Peso {n1(m.pesoInicio)} → {n1(m.pesoFim)} ({kg(m.variacaoPeso)}) · ritmo {m.variacaoSemanal === null ? '—' : `${kg(m.variacaoSemanal)}/sem`} · treino {n1(m.mediaTreino)} · dieta {n1(m.mediaDieta)} · constância {Math.round(m.constancia * 100)}% · {m.feedbacks} feedbacks</Texto>
            {avaliados.filter(e => e.data >= m.etapa.inicio && e.data <= m.fimEfetivo).map(e => <Fotos key={e.id} envio={e} />)}
          </View>
        )) : <Vazio texto="Nenhuma etapa cadastrada. Crie a primeira ao avaliar as fotos do aluno." />}
      </Bloco>

      <Bloco titulo="Feedbacks" contagem={f.checkins.length} dica="Os mais recentes. Responda direto daqui: a resposta aparece no app do aluno.">
        {f.checkins.length ? f.checkins.slice(0, 12).map(ck => <FeedbackItem key={ck.id} ck={ck} onFeito={carregar} />) : <Vazio texto="Nenhum Feedback Day ainda." />}
      </Bloco>

      {f.pedidos.length ? (
        <Bloco titulo="Pedidos" contagem={f.pedidos.length}>
          {f.pedidos.map(p => (
            <Linha key={p.id} titulo={`${p.tipo} · ${p.status}`} sub={[Object.entries(p.opcoes).map(([k, v]) => `${k}: ${String(v)}`).join(' · '), p.texto].filter(Boolean).join(' — ')}
              direita={p.status !== 'resolvido' ? <Pressable onPress={async () => { try { await mudarPedido(p.id, 'resolvido'); carregar(); } catch (e) { setAviso((e as Error).message); } }} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}><Text style={{ color: c.destaqueClaro, fontFamily: FONTES.textoForte }}>Resolvido</Text></Pressable> : undefined} />
          ))}
        </Bloco>
      ) : null}
    </PaginaCoach>
  );
}

function Fotos({ envio }: { envio: EnvioCoach }) {
  const { cores } = useApp();
  return (
    <View style={{ gap: 6, marginTop: 6 }}>
      <Texto mudo tamanho={13}>Fotos de {dataBR(envio.data)}{envio.peso ? ` · ${String(envio.peso).replace('.', ',')} kg` : ''}{envio.resposta_coach ? ` · "${envio.resposta_coach}"` : ''}</Texto>
      <View style={{ flexDirection: 'row', gap: 8, maxWidth: 420 }}>
        {(['frente', 'lado', 'costas'] as const).map(p => (
          <View key={p} style={{ flex: 1, aspectRatio: 3 / 4, borderRadius: 10, backgroundColor: cores.cartao2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            {envio.urls?.[p] ? <Image source={{ uri: envio.urls[p]! }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} resizeMode="cover" accessibilityLabel={`Foto de ${p}`} /> : <Texto mudo tamanho={12}>{p}</Texto>}
          </View>
        ))}
      </View>
    </View>
  );
}

function AvaliarFotos({ envio, anterior, etapaAtualKcal, onFeito }: { envio: EnvioCoach; anterior: EnvioCoach | null; etapaAtualKcal: number | null; onFeito: () => void }) {
  const { cores } = useApp();
  const [resposta, setResposta] = useState('');
  const [novaEtapa, setNovaEtapa] = useState(true);
  const [e, setE] = useState({ nome: '', objetivo: 'deficit' as Objetivo, kcal: etapaAtualKcal ? String(etapaAtualKcal) : '', p: '', cb: '', g: '', foco: '', nota: '', inicio: paraDataBR(hojeLocal()) });
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const set = <K extends keyof typeof e>(k: K, v: (typeof e)[K]) => setE(x => ({ ...x, [k]: v }));
  const num = (t: string) => (t.trim() ? Number(t.replace(',', '.')) : null);

  async function salvar() {
    setErro(null);
    if (!resposta.trim()) { setErro('Escreva o retorno para o aluno.'); return; }
    let etapa = null;
    if (novaEtapa) {
      const inicio = lerDataBR(e.inicio); const kcal = num(e.kcal);
      if (!e.nome.trim() || !inicio || !kcal || kcal < 800 || kcal > 6000) { setErro('Para a nova etapa: nome, início (dd/mm/aaaa) e calorias entre 800 e 6000.'); return; }
      etapa = { nome: e.nome.trim(), inicio, objetivo: e.objetivo, calorias: Math.round(kcal), proteina_g: num(e.p), carbo_g: num(e.cb), gordura_g: num(e.g), foco_treino: e.foco.trim() || null, nota_para_aluno: e.nota.trim() || null };
    }
    setOcupado(true);
    try { await avaliarEnvio(envio, resposta.trim(), etapa); onFeito(); }
    catch (x) { setErro((x as Error).message); setOcupado(false); }
  }

  return (
    <Bloco titulo="Fotos para avaliar" dica={`Enviadas em ${dataBR(envio.data)}${envio.observacao ? ` · o aluno escreveu: "${envio.observacao}"` : ''}`}>
      <Texto forte tamanho={14}>Novas</Texto>
      <Fotos envio={envio} />
      {anterior ? (<><Texto forte tamanho={14} style={{ marginTop: 6 }}>Anteriores, para comparar{envio.peso && anterior.peso ? ` · ${(envio.peso - anterior.peso > 0 ? '+' : '')}${String(Math.round((envio.peso - anterior.peso) * 10) / 10).replace('.', ',')} kg desde então` : ''}</Texto><Fotos envio={anterior} /></>) : null}
      <Campo rotulo="Retorno para o aluno" value={resposta} onChangeText={setResposta} multiline placeholder="O que melhorou, o que vamos ajustar e por quê" style={{ marginTop: 8 }} />
      <Pressable onPress={() => setNovaEtapa(v => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: novaEtapa }} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 44 }}>
        <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: cores.destaque, backgroundColor: novaEtapa ? cores.destaque : 'transparent' }} />
        <Texto>Abrir uma nova etapa do protocolo</Texto>
      </Pressable>
      {novaEtapa ? (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Campo rotulo="Nome da etapa" value={e.nome} onChangeText={v => set('nome', v)} placeholder="Déficit 3" />
            <Campo rotulo="Início (dd/mm/aaaa)" value={e.inicio} onChangeText={v => set('inicio', v)} />
          </View>
          <Chips opcoes={OBJETIVOS} valor={e.objetivo} onChange={v => set('objetivo', v)} rotulos={NOME_OBJETIVO} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Campo rotulo="Calorias por dia" value={e.kcal} onChangeText={v => set('kcal', v)} keyboardType="number-pad" style={{ flexBasis: 120 }} />
            <Campo rotulo="Proteína (g)" value={e.p} onChangeText={v => set('p', v)} keyboardType="number-pad" style={{ flexBasis: 100 }} />
            <Campo rotulo="Carbo (g)" value={e.cb} onChangeText={v => set('cb', v)} keyboardType="number-pad" style={{ flexBasis: 100 }} />
            <Campo rotulo="Gordura (g)" value={e.g} onChangeText={v => set('g', v)} keyboardType="number-pad" style={{ flexBasis: 100 }} />
          </View>
          <Campo rotulo="Foco do treino" value={e.foco} onChangeText={v => set('foco', v)} placeholder="Glúteo e posterior, 5x por semana" />
          <Campo rotulo="Recado da etapa para o aluno (aparece na linha do tempo)" value={e.nota} onChangeText={v => set('nota', v)} />
        </View>
      ) : null}
      {erro ? <Texto style={{ color: '#ff6b6b' }}>{erro}</Texto> : null}
      <Botao titulo="Salvar avaliação" onPress={salvar} ocupado={ocupado} />
    </Bloco>
  );
}

function FeedbackItem({ ck, onFeito }: { ck: CheckinCoach; onFeito: () => void }) {
  const { cores } = useApp();
  const [texto, setTexto] = useState('');
  const [abrir, setAbrir] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: cores.linha, paddingVertical: 10, gap: 4 }}>
      <Texto forte>{dataBR(ck.data)} · treino {ck.treino} · dieta {ck.dieta}{ck.sono !== null ? ` · sono ${ck.sono}` : ''}{ck.energia !== null ? ` · energia ${ck.energia}` : ''}{ck.peso ? ` · ${String(ck.peso).replace('.', ',')} kg` : ''}</Texto>
      {ck.texto ? <Texto tamanho={14}>{'"'}{ck.texto}{'"'}</Texto> : null}
      {ck.resposta_coach ? <Texto mudo tamanho={14}>Resposta: {ck.resposta_coach}</Texto> : abrir ? (
        <View style={{ gap: 8 }}>
          <Campo rotulo="Sua resposta" value={texto} onChangeText={setTexto} multiline />
          {erro ? <Texto tamanho={14} style={{ color: '#ff6b6b' }}>{erro}</Texto> : null}
          <Botao titulo="Enviar resposta" ocupado={ocupado} onPress={async () => {
            if (!texto.trim()) return;
            setOcupado(true); setErro(null);
            try { await responderCheckin(ck.id, texto.trim()); onFeito(); }
            catch (e) { setErro((e as Error).message); setOcupado(false); }
          }} desativado={!texto.trim()} />
        </View>
      ) : (
        <Pressable onPress={() => setAbrir(true)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: cores.destaqueClaro, fontFamily: FONTES.textoForte }}>Responder</Text>
        </Pressable>
      )}
    </View>
  );
}
