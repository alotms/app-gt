import { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useApp } from '../lib/contexto.tsx';
import { minhasEtapas, meusEnviosFotos, POSES, type EnvioFotos, type EtapaAluno } from '../lib/dados.ts';
import { FONTES } from '../lib/tema.ts';
import {
  hojeLocal, diasEntre, segundaDaSemana, media, evolucaoGeral, metricasPorEtapa,
  NOME_OBJETIVO, type CheckinEvolucao, type Data, type MetricaEtapa,
} from '../regras/regras.ts';
import { Botao, Carregando, Cartao, Tela, TelaErro, Texto, Titulo, n1 } from '../ui/base.tsx';

const dataBR = (d: Data) => d.split('-').reverse().join('/');
const kg = (v: number | null) => (v === null ? '—' : `${v > 0 ? '+' : ''}${n1(v)} kg`);
const ROTULO_POSE = { frente: 'Frente', lado: 'Lado', costas: 'Costas' } as const;

export default function Evolucao() {
  const app = useApp();
  const c = app.cores;
  const [etapas, setEtapas] = useState<EtapaAluno[] | null>(null);
  const [envios, setEnvios] = useState<EnvioFotos[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [abertas, setAbertas] = useState<Record<string, boolean>>({});

  const [erroEnvios, setErroEnvios] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  useEffect(() => {
    if (!app.aluno) return;
    minhasEtapas(app.aluno.id).then(setEtapas).catch(e => setErro((e as Error).message));
    meusEnviosFotos(app.aluno.id).then(setEnvios).catch(e => setErroEnvios((e as Error).message));
  }, [app.aluno?.id, recarga]);

  if (app.carregando) return <Carregando />;
  if (app.erro) return <TelaErro mensagem={app.erro} onRetry={() => { void app.recarregar(); }} />;
  if (!app.aluno || !app.consentiu || app.aluno.status !== 'ativa') return <Redirect href="/" />;
  const hoje = hojeLocal();
  const mostrarCalorias = app.config?.mostrar_calorias !== false;
  const checkins: CheckinEvolucao[] = app.checkins;
  const geral = evolucaoGeral(app.aluno.inicio, checkins, hoje);
  const metricas = etapas ? metricasPorEtapa(etapas, checkins, hoje) : [];
  const pontos = [...checkins].filter(x => x.peso !== null).sort((a, b) => a.data.localeCompare(b.data)) as Array<CheckinEvolucao & { peso: number }>;

  return (
    <Tela>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.navigate('/inicio'))} accessibilityRole="button"
        style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
        <Text style={{ fontFamily: FONTES.textoForte, fontSize: 16, color: c.destaqueClaro }}>← Voltar</Text>
      </Pressable>

      <View>
        <Titulo>Minha <Text style={{ color: c.destaqueClaro }}>evolução</Text></Titulo>
        <Texto mudo tamanho={14}>Cada etapa do seu protocolo, com {mostrarCalorias ? 'as calorias, ' : ''}as fotos, os pesos e os feedbacks daquele período.</Texto>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Numero rotulo="Peso" valor={`${n1(geral.pesoInicial)} → ${n1(geral.pesoAtual)}`} />
        <Numero rotulo="Variação total" valor={kg(geral.variacao)} destaque />
        <Numero rotulo="Semanas de GT" valor={String(geral.semanas)} />
        <Numero rotulo="Constância geral" valor={`${Math.round(geral.constancia * 100)}%`} />
      </View>

      {pontos.length >= 2 && (
        <Cartao>
          <GraficoPeso pontos={pontos} metricas={metricas} envios={envios} hoje={hoje} mostrarCalorias={mostrarCalorias} />
          <Texto mudo tamanho={12}>Linha: peso nos Feedback Days. Faixas: etapas do protocolo. Marcas embaixo: envios de fotos.</Texto>
        </Cartao>
      )}

      <Titulo tamanho={30}>Linha do tempo</Titulo>
      {erroEnvios ? (
        <Cartao style={{ borderWidth: 1, borderColor: '#ff6b6b' }}>
          <Texto tamanho={14}>{erroEnvios}</Texto>
          <Botao titulo="Tentar de novo" tipo="secundario" onPress={() => setRecarga(v => v + 1)} />
        </Cartao>
      ) : null}
      {erro ? (
        <Cartao style={{ borderWidth: 1, borderColor: '#ff6b6b' }}>
          <Texto tamanho={14}>{erro}</Texto>
          <Botao titulo="Tentar de novo" tipo="secundario" onPress={() => setRecarga(v => v + 1)} />
        </Cartao>
      )
        : etapas === null ? <Texto mudo tamanho={14}>Carregando suas etapas…</Texto>
        : metricas.length === 0 ? (
          <Cartao>
            <Texto tamanho={15}>Sua primeira etapa aparece aqui depois da avaliação inicial.</Texto>
            <Botao titulo="Enviar fotos para atualização" onPress={() => router.push('/fotos')} />
          </Cartao>
        ) : [...metricas].reverse().map((m, i) => {
          const atual = i === 0;
          const aberta = atual || !!abertas[m.etapa.id];
          return (
            <View key={m.etapa.id} style={{ gap: 10 }}>
              <Cartao style={{ borderWidth: 1, borderColor: atual ? c.destaque : c.linha }}>
                <Texto mudo tamanho={12} forte>ETAPA {metricas.length - i}{atual ? ' · ATUAL' : ''} · {dataBR(m.etapa.inicio)} a {atual ? 'hoje' : dataBR(m.fimEfetivo)}</Texto>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                  <Titulo tamanho={30}>{m.etapa.nome}</Titulo>
                  {mostrarCalorias ? <Text style={{ fontFamily: FONTES.titulo, fontSize: 30, color: c.destaqueClaro }}>{m.etapa.calorias} kcal</Text> : null}
                  <Texto mudo tamanho={13}>{mostrarCalorias ? 'por dia · ' : ''}{NOME_OBJETIVO[m.etapa.objetivo]}</Texto>
                </View>
                {mostrarCalorias ? <Texto mudo tamanho={13}>P {m.etapa.proteina_g ?? '—'} g · C {m.etapa.carbo_g ?? '—'} g · G {m.etapa.gordura_g ?? '—'} g</Texto> : null}
                {m.etapa.foco_treino ? <Texto mudo tamanho={13}>Treino: {m.etapa.foco_treino}</Texto> : null}
                {(m.etapa as EtapaAluno).nota_para_aluno ? <Texto tamanho={14}>{(m.etapa as EtapaAluno).nota_para_aluno}</Texto> : null}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <Chip texto={`Peso ${n1(m.pesoInicio)} → ${n1(m.pesoFim)} (${kg(m.variacaoPeso)})`} />
                  <Chip texto={`Ritmo ${m.variacaoSemanal === null ? '—' : `${kg(m.variacaoSemanal)}/sem`}`} />
                  <Chip texto={`Treino ${n1(m.mediaTreino)} · Dieta ${n1(m.mediaDieta)}`} />
                  <Chip texto={`Constância ${Math.round(m.constancia * 100)}%`} />
                </View>
                {!atual && (
                  <Pressable onPress={() => setAbertas(x => ({ ...x, [m.etapa.id]: !x[m.etapa.id] }))} accessibilityRole="button"
                    style={{ minHeight: 44, justifyContent: 'center' }}>
                    <Text style={{ fontFamily: FONTES.textoForte, fontSize: 15, color: c.destaqueClaro }}>
                      {aberta ? 'Ocultar semanas e fotos' : 'Ver semanas e fotos desta etapa'}
                    </Text>
                  </Pressable>
                )}
              </Cartao>
              {aberta && <ItensEtapa metrica={m} checkins={checkins} envios={envios} />}
            </View>
          );
        })}
      {(() => {
        const fora = envios.filter(v => !metricas.some(m => v.data >= m.etapa.inicio && v.data <= m.fimEfetivo));
        if (!fora.length) return null;
        return (
          <>
            <Titulo tamanho={26}>Envios de fotos</Titulo>
            <Texto mudo tamanho={13}>Envios que não caem dentro de uma etapa aparecem aqui, para nada sumir da sua evolução.</Texto>
            {fora.map(v => <CartaoFotos key={v.id} envio={v} />)}
          </>
        );
      })()}
    </Tela>
  );
}

function Numero({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  const { cores } = useApp();
  return (
    <View style={{ flexGrow: 1, flexBasis: 140, backgroundColor: cores.cartao, borderRadius: 16, padding: 14, gap: 2 }}>
      <Texto mudo tamanho={12} forte>{rotulo.toUpperCase()}</Texto>
      <Text style={{ fontFamily: FONTES.titulo, fontSize: 30, color: destaque ? cores.destaqueClaro : cores.texto }}>{valor}</Text>
    </View>
  );
}

function Chip({ texto }: { texto: string }) {
  const { cores } = useApp();
  return (
    <View style={{ backgroundColor: cores.cartao2, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 }}>
      <Texto tamanho={13}>{texto}</Texto>
    </View>
  );
}

/** Semanas e envios de fotos da etapa, do mais recente para o mais antigo (como no protótipo). */
function ItensEtapa({ metrica: m, checkins, envios }: { metrica: MetricaEtapa; checkins: CheckinEvolucao[]; envios: EnvioFotos[] }) {
  const { cores } = useApp();
  const doPeriodo = checkins.filter(x => x.data >= m.etapa.inicio && x.data <= m.fimEfetivo);
  const porSemana = new Map<Data, CheckinEvolucao[]>();
  for (const ck of doPeriodo) {
    const seg = segundaDaSemana(ck.data);
    porSemana.set(seg, [...(porSemana.get(seg) ?? []), ck]);
  }
  const semanas = [...porSemana.entries()].map(([seg, cs]) => {
    const pesos = cs.filter(x => x.peso !== null).sort((a, b) => a.data.localeCompare(b.data));
    return { chave: seg, seg, cs, peso: pesos.length ? pesos[pesos.length - 1].peso : null };
  });
  const fotos = envios.filter(v => v.data >= m.etapa.inicio && v.data <= m.fimEfetivo)
    .map(v => ({ chave: `${v.data}z`, envio: v }));
  const itens = [
    ...semanas.map(s => ({ chave: s.chave, semana: s, envio: null as EnvioFotos | null })),
    ...fotos.map(f => ({ chave: f.chave, semana: null as typeof semanas[number] | null, envio: f.envio })),
  ].sort((a, b) => b.chave.localeCompare(a.chave));

  if (!itens.length) return <Texto mudo tamanho={14} style={{ marginLeft: 14 }}>Sem registros nesta etapa ainda.</Texto>;
  return (
    <View style={{ marginLeft: 14, borderLeftWidth: 2, borderLeftColor: cores.linha, paddingLeft: 14, gap: 10 }}>
      {itens.map(it => it.envio
        ? <CartaoFotos key={it.chave} envio={it.envio} />
        : (
          <View key={it.chave} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, minHeight: 44, alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Texto forte tamanho={15}>Semana de {dataBR(it.semana!.seg)}</Texto>
              <Texto mudo tamanho={13}>
                {it.semana!.cs.length} feedback{it.semana!.cs.length > 1 ? 's' : ''} · treino {n1(media(it.semana!.cs.map(x => x.treino)))} · dieta {n1(media(it.semana!.cs.map(x => x.dieta)))}
              </Texto>
            </View>
            {it.semana!.peso !== null && <Texto forte tamanho={15}>{n1(it.semana!.peso)} kg</Texto>}
          </View>
        ))}
    </View>
  );
}

function CartaoFotos({ envio }: { envio: EnvioFotos }) {
  const { cores } = useApp();
  return (
    <Cartao>
      <Texto tamanho={15}><Texto forte tamanho={15}>Fotos de avaliação</Texto> <Texto mudo tamanho={14}>· {dataBR(envio.data)}{envio.peso ? ` · ${n1(envio.peso)} kg` : ''}</Texto></Texto>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {POSES.map(pose => {
          const url = envio.urls?.[pose];
          return (
            <View key={pose} style={{ flex: 1, gap: 4 }}>
              {url
                ? <Image source={{ uri: url }} accessibilityLabel={`Foto de ${ROTULO_POSE[pose].toLowerCase()} de ${dataBR(envio.data)}`} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 12, backgroundColor: cores.cartao2 }} resizeMode="cover" />
                : (
                  <View style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 12, backgroundColor: cores.cartao2, borderWidth: 1, borderColor: cores.linha, alignItems: 'center', justifyContent: 'center', padding: 8 }}>
                    <Text style={{ fontFamily: FONTES.titulo, fontSize: 26, color: cores.mudo }}>GT</Text>
                  </View>
                )}
              <Texto mudo tamanho={12} style={{ textAlign: 'center' }}>{ROTULO_POSE[pose]}</Texto>
            </View>
          );
        })}
      </View>
      {envio.resposta_coach
        ? <View style={{ backgroundColor: cores.selecionado, borderRadius: 12, padding: 12 }}><Texto tamanho={14}>{envio.resposta_coach}</Texto></View>
        : envio.status === 'pendente' ? <Texto mudo tamanho={14}>A equipe está avaliando.</Texto> : null}
    </Cartao>
  );
}

/** Gráfico de peso com Views (sem biblioteca): faixas das etapas, linha dos Feedback Days e marcas de fotos. */
function GraficoPeso({ pontos, metricas, envios, hoje, mostrarCalorias }: {
  pontos: Array<CheckinEvolucao & { peso: number }>; metricas: MetricaEtapa[]; envios: EnvioFotos[]; hoje: Data; mostrarCalorias: boolean;
}) {
  const { cores } = useApp();
  const [largura, setLargura] = useState(0);
  const H = 190, L = 36, R = 8, T = 30, B = 24;
  const t0 = metricas.length && metricas[0].etapa.inicio < pontos[0].data ? metricas[0].etapa.inicio : pontos[0].data;
  const totalDias = Math.max(1, diasEntre(t0, hoje));
  const pesos = pontos.map(p => p.peso);
  const lo = Math.floor(Math.min(...pesos) - 0.5), hi = Math.ceil(Math.max(...pesos) + 0.5);
  const X = (d: Data) => L + (Math.max(0, diasEntre(t0, d)) / totalDias) * (largura - L - R);
  const Y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const rotulo = (texto: string, x: number, y: number, cor: string, alinhar: 'left' | 'right' = 'left') => (
    <Text style={{ position: 'absolute', left: alinhar === 'left' ? x : undefined, right: alinhar === 'right' ? largura - x : undefined, top: y, fontFamily: FONTES.texto, fontSize: 10, color: cor }}>{texto}</Text>
  );

  return (
    <View onLayout={e => setLargura(e.nativeEvent.layout.width)} style={{ height: H }}
      accessibilityLabel={`Gráfico de peso: de ${n1(pontos[0].peso)} para ${n1(pontos[pontos.length - 1].peso)} kg`}>
      {largura > 0 && (
        <>
          {metricas.map((m, i) => {
            const x0 = X(m.etapa.inicio);
            const x1 = i < metricas.length - 1 ? X(metricas[i + 1].etapa.inicio) : largura - R;
            return (
              <View key={m.etapa.id}>
                {i % 2 === 1 && <View style={{ position: 'absolute', left: x0, top: T - 4, width: Math.max(0, x1 - x0), height: H - T - B + 4, backgroundColor: cores.cartao2, opacity: 0.55 }} />}
                <View style={{ position: 'absolute', left: x0, top: T - 22, width: 1, height: H - T - B + 22, backgroundColor: cores.destaque, opacity: 0.6 }} />
                {rotulo(m.etapa.nome, x0 + 4, 0, cores.texto)}
                {mostrarCalorias ? rotulo(`${m.etapa.calorias} kcal`, x0 + 4, 13, cores.destaqueClaro) : null}
              </View>
            );
          })}
          {[hi, (hi + lo) / 2, lo].map(v => (
            <View key={v}>
              <View style={{ position: 'absolute', left: L, top: Y(v), width: largura - L - R, height: 1, backgroundColor: cores.linha }} />
              {rotulo(n1(v), L - 4, Y(v) - 6, cores.mudo, 'right')}
            </View>
          ))}
          {pontos.slice(1).map((p, i) => {
            const a = pontos[i];
            const x1 = X(a.data), y1 = Y(a.peso), x2 = X(p.data), y2 = Y(p.peso);
            const comp = Math.hypot(x2 - x1, y2 - y1);
            const ang = Math.atan2(y2 - y1, x2 - x1);
            return (
              <View key={`${p.data}-${i}`} style={{
                position: 'absolute', left: (x1 + x2) / 2 - comp / 2, top: (y1 + y2) / 2 - 1,
                width: comp, height: 2, borderRadius: 1, backgroundColor: cores.destaqueClaro,
                transform: [{ rotate: `${ang}rad` }],
              }} />
            );
          })}
          {envios.map(v => (
            <View key={v.id} style={{ position: 'absolute', left: X(v.data) - 5, top: H - B - 12, width: 10, height: 8, borderRadius: 2, backgroundColor: cores.destaque }} />
          ))}
          {rotulo(dataBR(t0), L, H - 14, cores.mudo)}
          {rotulo('hoje', largura - R, H - 14, cores.mudo, 'right')}
        </>
      )}
    </View>
  );
}
