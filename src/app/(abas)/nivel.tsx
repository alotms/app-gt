import { View } from 'react-native';
import { useApp } from '../../lib/contexto.tsx';
import { nomeNivel } from '../../regras/regras.ts';
import { Carregando, Cartao, SeloNivel, Tela, Texto, Titulo, n1 } from '../../ui/base.tsx';

// Nível: sobe com meses de GT e constância no Feedback Day. Recompensa por comportamento, não por quilos.
// Benefícios vêm da config do coach (Configurações); rascunho do protótipo até a equipe confirmar.
export default function TelaNivel() {
  const app = useApp();
  const r = app.resumo, a = app.aluno, c = app.cores;
  if (!r || !a || !app.config) return <Carregando />;
  const p = r.proximo;
  const niveis = [...app.config.niveis].sort((x, y) => y.meses - x.meses);
  const faltamMeses = p ? Math.max(0, p.meses - r.meses) : 0;
  const taxaOk = p ? r.taxa >= p.taxa : true;
  const progresso = p ? Math.min(1, (Math.min(1, r.meses / p.meses) + Math.min(1, r.taxa / p.taxa)) / 2) : 1;

  return (
    <Tela>
      <View>
        <Titulo>Seu nível</Titulo>
        <Texto mudo tamanho={14}>Sobe com meses de GT e constância no Feedback Day. É revisto a cada renovação: quem não renova volta ao primeiro nível.</Texto>
      </View>

      <Cartao>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <SeloNivel id={r.nivel.id} nome={r.nomeNivel} />
          <Texto mudo tamanho={14}>{r.meses} {r.meses === 1 ? 'mês' : 'meses'} de GT</Texto>
        </View>
        <Titulo tamanho={64} cor={c.destaqueClaro}>{r.saldo} pts</Titulo>
        <Texto mudo tamanho={14}>
          Pontos do ciclo: constância ({Math.round(r.taxa * 100)}% de {r.enviados}/{r.previstos} Feedback Days) vale até 60,
          média de treino ({n1(r.mediaTreino)}) até 20 e média de dieta ({n1(r.mediaDieta)}) até 20.
        </Texto>
        {p ? (
          <>
            <View style={{ height: 10, backgroundColor: c.cartao2, borderRadius: 5, overflow: 'hidden', marginTop: 6 }}>
              <View style={{ width: `${Math.round(progresso * 100)}%`, height: '100%', backgroundColor: c.destaque }} />
            </View>
            <Texto tamanho={14}>
              Para o {r.nomeProximo}: {faltamMeses ? `faltam ${faltamMeses} ${faltamMeses === 1 ? 'mês' : 'meses'} de GT` : 'tempo de GT cumprido'}
              {' '}e {Math.round(p.taxa * 100)}% dos Feedback Days (hoje {Math.round(r.taxa * 100)}%{taxaOk ? ', já cumprido' : ''}).
            </Texto>
          </>
        ) : <Texto tamanho={14}>Nível máximo. Renove para manter o que você construiu.</Texto>}
      </Cartao>

      <Cartao>
        <Titulo tamanho={26}>Resumo do ciclo</Titulo>
        <Linha rotulo="Sequência atual" valor={`${r.sequencia} ${r.sequencia === 1 ? 'semana' : 'semanas'}`} />
        <Linha rotulo="Maior sequência" valor={`${r.recorde} semanas`} />
        <Linha rotulo="Feedback Days" valor={`${r.enviados} de ${r.previstos} (${Math.round(r.taxa * 100)}%)`} />
        <Linha rotulo="Nota média de treino" valor={n1(r.mediaTreino)} />
        <Linha rotulo="Nota média de dieta" valor={n1(r.mediaDieta)} />
      </Cartao>

      {niveis.map(l => {
        const atual = l.id === r.nivel.id;
        return (
          <Cartao key={l.id} style={atual ? { borderWidth: 1, borderColor: c.destaque } : undefined}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <SeloNivel id={l.id} nome={nomeNivel(l.id, a.tema)} />
              <Texto mudo tamanho={14}>
                {l.meses ? `${l.meses}+ meses · ${Math.round(l.taxa * 100)}% dos Feedback Days` : 'Entrada'}
                {atual ? ' · você está aqui' : ''}
              </Texto>
            </View>
            {(app.config!.beneficios[l.id] ?? []).length
              ? (app.config!.beneficios[l.id] ?? []).map(b => <Texto key={b} tamanho={14}>· {b}</Texto>)
              : <Texto mudo tamanho={14}>Benefícios deste nível: em definição pela equipe.</Texto>}
          </Cartao>
        );
      })}

      <Texto mudo tamanho={14}>Um dia sim. Dois nunca. É a constância que sobe o seu nível.</Texto>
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
