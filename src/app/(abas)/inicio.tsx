import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../lib/contexto.tsx';
import { marcarTreinoHoje, demoTrocarTema, sair } from '../../lib/dados.ts';
import { MODO_DEMO } from '../../lib/supabase.ts';
import { hojeLocal, primeiroNome } from '../../regras/regras.ts';
import { Botao, Cartao, SeloNivel, Tela, Texto, Titulo, Carregando } from '../../ui/base.tsx';
import { FaleComGT } from '../../ui/fale-com-gt.tsx';

export default function Inicio() {
  const app = useApp();
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const r = app.resumo, a = app.aluno, c = app.cores;
  if (!r || !a) return <Carregando />;
  const ultimaResposta = app.checkins.find(x => x.resposta_coach);

  const treinouHoje = app.treinos.includes(hojeLocal());
  const p = r.proximo;
  const progresso = p ? Math.min(1, (Math.min(1, r.meses / p.meses) + Math.min(1, r.taxa / p.taxa)) / 2) : 1;
  const faltamMeses = p ? Math.max(0, p.meses - r.meses) : 0;
  const dataHoje = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Campo_Grande' }).format(new Date());

  async function treinei() {
    setOcupado(true); setAviso(null);
    try {
      const novo = await marcarTreinoHoje(a!);
      await app.recarregar();
      setAviso(novo ? 'Treino de hoje marcado. Um dia sim!' : 'O treino de hoje já estava marcado.');
    } catch (e) { setAviso((e as Error).message); }
    setOcupado(false);
  }

  return (
    <Tela>
      <View>
        <Texto mudo tamanho={14}>{dataHoje}</Texto>
        <Titulo>Oi, {primeiroNome(a.nome)}.</Titulo>
      </View>

      <Cartao>
        <Texto mudo tamanho={14}>Sequência atual</Texto>
        <Titulo tamanho={64} cor={c.destaqueClaro}>{r.sequencia} {r.sequencia === 1 ? 'semana' : 'semanas'}</Titulo>
        <Texto mudo tamanho={14}>sem falhar o Feedback Day · recorde {r.recorde}</Texto>
        <View style={{ flexDirection: 'row', gap: 4, marginTop: 6 }} accessibilityLabel="Últimas 12 semanas">
          {r.semanas12.map((n, i) => (
            <View key={i} style={{ flex: 1, aspectRatio: 1, borderRadius: 4, backgroundColor: n >= 2 ? c.destaqueClaro : n === 1 ? c.destaque : c.cartao2 }} />
          ))}
        </View>
      </Cartao>

      <Cartao>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <SeloNivel id={r.nivel.id} nome={r.nomeNivel} />
          <Texto mudo tamanho={14}>{r.saldo} pts no ciclo</Texto>
        </View>
        {p ? (
          <>
            <View style={{ height: 10, backgroundColor: c.cartao2, borderRadius: 5, overflow: 'hidden', marginTop: 6 }}>
              <View style={{ width: `${Math.round(progresso * 100)}%`, height: '100%', backgroundColor: c.destaque }} />
            </View>
            <Texto mudo tamanho={14}>
              Para o {r.nomeProximo}: {faltamMeses ? `faltam ${faltamMeses} ${faltamMeses === 1 ? 'mês' : 'meses'} e ` : ''}{Math.round(p.taxa * 100)}% dos Feedback Days (hoje {Math.round(r.taxa * 100)}%).
            </Texto>
          </>
        ) : <Texto mudo tamanho={14}>Nível máximo. Renove para manter.</Texto>}
      </Cartao>

      <Cartao>
        <Titulo tamanho={26}>{r.feedbackHoje ? 'Feedback de hoje enviado' : 'Feedback Day'}</Titulo>
        <Texto mudo tamanho={14}>{r.feedbackHoje ? 'Sua sequência está viva. Volte no próximo Feedback Day.' : 'Leva 30 segundos e mantém sua sequência viva.'}</Texto>
        {!r.feedbackHoje && <Botao titulo="Enviar meu feedback" onPress={() => router.navigate('/feedback')} />}
      </Cartao>

      <Cartao>
        <Titulo tamanho={26}>Atualização do protocolo</Titulo>
        <Texto mudo tamanho={14}>Fotos a cada 4 semanas para a equipe ajustar seu treino e sua dieta.</Texto>
        <Botao titulo="Enviar fotos para atualização" onPress={() => router.push('/fotos')} />
        <Botao titulo="Ver minha evolução" tipo="secundario" onPress={() => router.push('/evolucao')} />
      </Cartao>

      {ultimaResposta ? (
        <Cartao>
          <Titulo tamanho={26}>Resposta da equipe</Titulo>
          <Texto tamanho={14}>{ultimaResposta.resposta_coach}</Texto>
          <Texto mudo tamanho={13}>Sobre seu Feedback Day de {ultimaResposta.data.split('-').reverse().slice(0, 2).join('/')}.</Texto>
        </Cartao>
      ) : null}

      <FaleComGT />

      <Botao titulo={treinouHoje ? 'Treino de hoje marcado' : 'Treinei hoje'} tipo={treinouHoje ? 'secundario' : 'principal'} onPress={treinei} ocupado={ocupado} desativado={treinouHoje} />
      {aviso ? <Texto mudo tamanho={14}>{aviso}</Texto> : null}

      <Botao titulo="Privacidade e lembretes" tipo="secundario" onPress={() => router.push('/privacidade')} />
      <Botao titulo="Sair" tipo="secundario" onPress={async () => { await sair(); await app.recarregar(); router.replace('/entrar'); }} />

      <Titulo tamanho={30} cor={c.mudo}>{app.config?.lema ?? 'Um dia sim. Dois nunca.'}</Titulo>

      {MODO_DEMO && <Botao titulo={a.tema === 'ela' ? 'Demonstração: ver tema Ele' : 'Demonstração: ver tema Ela'} tipo="secundario" onPress={async () => { demoTrocarTema(); await app.recarregar(); }} />}
    </Tela>
  );
}
