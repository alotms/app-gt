import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useApp } from '../../lib/contexto.tsx';
import { lerPlanos, panorama, salvarPlanos, NOME_PLANO, type PlanoConfig } from '../../lib/dados-coach.ts';
import { DURACAO_MESES } from '../../regras/regras.ts';
import { FONTES } from '../../lib/tema.ts';
import { Botao, Carregando, Texto } from '../../ui/base.tsx';
import { Bloco, Campo, Grade, PaginaCoach, Selo } from '../../ui/coach.tsx';

const num = (t: string) => {
  const v = Number(t.replace(/\./g, '').replace(',', '.'));
  return t.trim() && Number.isFinite(v) && v > 0 ? v : null;
};
const txt = (v: number | null) => (v === null ? '' : String(v).replace('.', ','));

// Planos do app: valores são preenchidos pelo coach (nenhum preço pré-preenchido).
// A aluna não lê esta tabela: renovação segue sem valores até a equipe confirmar.
export default function Planos() {
  const app = useApp();
  const c = app.cores;
  const [planos, setPlanos] = useState<PlanoConfig[] | null>(null);
  const [contagem, setContagem] = useState<Record<string, number>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(() => {
    setErro(null);
    lerPlanos().then(setPlanos).catch(e => setErro((e as Error).message));
    panorama().then(p => {
      const m: Record<string, number> = {};
      for (const a of p.alunos) if (a.status === 'ativa') m[a.plano] = (m[a.plano] ?? 0) + 1;
      setContagem(m);
    }).catch(e => setErro(`Não consegui contar os alunos por plano: ${(e as Error).message}`));
  }, []);
  useFocusEffect(carregar);

  const mudar = (i: number, patch: Partial<PlanoConfig>) => {
    setSalvo(false);
    setPlanos(ps => (ps ? ps.map((p, j) => (j === i ? { ...p, ...patch } : p)) : ps));
  };

  if (!planos) return <PaginaCoach titulo="Planos">{erro ? <><Texto>{erro}</Texto><Botao titulo="Tentar de novo" tipo="secundario" onPress={carregar} /></> : <Carregando />}</PaginaCoach>;

  return (
    <PaginaCoach titulo="Planos">
      <Texto mudo tamanho={14}>
        Valores preenchidos pela equipe. Campo vazio fica como “a definir” e nenhum preço aparece para a aluna. O interruptor controla quais planos ela vê na renovação.
      </Texto>
      <Grade>
        {planos.map((p, i) => (
          <Bloco key={p.plano} titulo={NOME_PLANO[p.plano]}
            dica={`${DURACAO_MESES[p.plano]} ${DURACAO_MESES[p.plano] === 1 ? 'mês' : 'meses'} · ${contagem[p.plano] ?? 0} aluno${(contagem[p.plano] ?? 0) === 1 ? '' : 's'} ativo${(contagem[p.plano] ?? 0) === 1 ? '' : 's'}`}>
            {p.valor_vista === null && p.valor_parcela === null
              ? <Selo texto="valores a definir" cor={c.destaqueClaro} /> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              <Campo rotulo="À vista (R$)" value={txt(p.valor_vista)} placeholder="a definir" keyboardType="decimal-pad"
                onChangeText={t => mudar(i, { valor_vista: num(t) })} />
              <Campo rotulo="Parcelas" value={txt(p.parcelas)} placeholder="ex.: 3" keyboardType="number-pad"
                onChangeText={t => mudar(i, { parcelas: num(t) ? Math.round(num(t)!) : null })} />
              <Campo rotulo="Valor da parcela (R$)" value={txt(p.valor_parcela)} placeholder="a definir" keyboardType="decimal-pad"
                onChangeText={t => mudar(i, { valor_parcela: num(t) })} />
            </View>
            <Pressable onPress={() => mudar(i, { aparece_renovacao: !p.aparece_renovacao })} accessibilityRole="switch"
              accessibilityState={{ checked: p.aparece_renovacao }}
              style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 52, height: 30, borderRadius: 15, padding: 3, backgroundColor: p.aparece_renovacao ? c.destaque : c.cartao2, alignItems: p.aparece_renovacao ? 'flex-end' : 'flex-start' }}>
                <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#f2f0f0' }} />
              </View>
              <Text style={{ fontFamily: FONTES.textoForte, fontSize: 15, color: c.texto }}>Aparece na renovação da aluna</Text>
            </Pressable>
          </Bloco>
        ))}
      </Grade>
      {erro ? <Texto>{erro}</Texto> : null}
      {salvo ? <Texto forte>Planos salvos.</Texto> : null}
      <Botao titulo="Salvar planos" ocupado={ocupado} onPress={async () => {
        setOcupado(true); setErro(null);
        try { await salvarPlanos(planos); setSalvo(true); }
        catch (e) { setErro((e as Error).message); }
        finally { setOcupado(false); }
      }} />
    </PaginaCoach>
  );
}
