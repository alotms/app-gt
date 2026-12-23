import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useApp } from '../../lib/contexto.tsx';
import { lerConfigCoach, salvarConfigCoach } from '../../lib/dados-coach.ts';
import { WHATSAPP_GT_PADRAO, type Config } from '../../lib/dados.ts';
import { nomeNivel, type NivelId } from '../../regras/regras.ts';
import { FONTES } from '../../lib/tema.ts';
import { Botao, Carregando, Texto } from '../../ui/base.tsx';
import { Bloco, Campo, PaginaCoach } from '../../ui/coach.tsx';

const NIVEIS: NivelId[] = ['entrada', 'preto', 'fosco'];

// Configurações do coach: WhatsApp oficial, calorias para a aluna, benefícios dos níveis, lema e termo.
export default function Configuracoes() {
  const app = useApp();
  const c = app.cores;
  const [cfg, setCfg] = useState<Config | null>(null);
  const [beneficios, setBeneficios] = useState<Record<NivelId, string>>({ entrada: '', preto: '', fosco: '' });
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(() => {
    setErro(null);
    lerConfigCoach().then(x => {
      setCfg(x);
      setBeneficios({ entrada: x.beneficios.entrada.join('\n'), preto: x.beneficios.preto.join('\n'), fosco: x.beneficios.fosco.join('\n') });
    }).catch(e => setErro((e as Error).message));
  }, []);
  useFocusEffect(carregar);

  if (!cfg) return <PaginaCoach titulo="Configurações">{erro ? <><Texto>{erro}</Texto><Botao titulo="Tentar de novo" tipo="secundario" onPress={carregar} /></> : <Carregando />}</PaginaCoach>;
  const mudar = (patch: Partial<Config>) => { setSalvo(false); setCfg(x => (x ? { ...x, ...patch } : x)); };

  return (
    <PaginaCoach titulo="Configurações">
      <Bloco titulo="WhatsApp oficial" dica="Número que recebe os pedidos do app (Fale com a GT, SOS e renovação). DDI + DDD + número, só dígitos.">
        <Campo rotulo="WhatsApp (só dígitos)" value={cfg.whatsapp ?? ''} placeholder={WHATSAPP_GT_PADRAO} keyboardType="number-pad"
          onChangeText={whatsapp => mudar({ whatsapp })} />
        <Texto mudo tamanho={13}>Padrão atual: {WHATSAPP_GT_PADRAO} (o mesmo da landing, sem o 9).</Texto>
      </Bloco>

      <Bloco titulo="Calorias para a aluna" dica="Controla se a tela Minha evolução mostra calorias e macros de cada etapa.">
        <Pressable onPress={() => mudar({ mostrar_calorias: !cfg.mostrar_calorias })} accessibilityRole="switch"
          accessibilityState={{ checked: cfg.mostrar_calorias }}
          style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 52, height: 30, borderRadius: 15, padding: 3, backgroundColor: cfg.mostrar_calorias ? c.destaque : c.cartao2, alignItems: cfg.mostrar_calorias ? 'flex-end' : 'flex-start' }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#f2f0f0' }} />
          </View>
          <Text style={{ fontFamily: FONTES.textoForte, fontSize: 15, color: c.texto }}>
            {cfg.mostrar_calorias ? 'Mostrando calorias e macros' : 'Calorias e macros ocultas'}
          </Text>
        </Pressable>
      </Bloco>

      <Bloco titulo="Benefícios dos níveis" dica="Um benefício por linha. Só o que você salvar aqui aparece na tela Nível da aluna — campo vazio não promete nada. Preencha só benefícios confirmados pela equipe.">
        {NIVEIS.map(id => (
          <Campo key={id} rotulo={`Nível ${nomeNivel(id, 'ela')} / ${nomeNivel(id, 'ele')}`} value={beneficios[id]} multiline
            style={{ flexBasis: '100%', width: '100%', flexShrink: 1 }}
            onChangeText={t => { setSalvo(false); setBeneficios(b => ({ ...b, [id]: t })); }} />
        ))}
      </Bloco>

      <Bloco titulo="Lema e termo">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Campo rotulo="Lema" value={cfg.lema} onChangeText={lema => mudar({ lema })} />
          <Campo rotulo="Versão do termo LGPD" value={cfg.versao_termo} onChangeText={versao_termo => mudar({ versao_termo })} />
        </View>
        <Texto mudo tamanho={13}>Mudar a versão do termo pede novo aceite de todas as alunas.</Texto>
      </Bloco>

      {erro ? <Texto>{erro}</Texto> : null}
      {salvo ? <Texto forte>Configurações salvas. A aluna já vê na próxima abertura do app.</Texto> : null}
      <Botao titulo="Salvar configurações" ocupado={ocupado} onPress={async () => {
        setOcupado(true); setErro(null);
        try {
          const linhas = (t: string) => t.split('\n').map(x => x.trim()).filter(Boolean);
          await salvarConfigCoach({
            ...cfg,
            beneficios: { entrada: linhas(beneficios.entrada), preto: linhas(beneficios.preto), fosco: linhas(beneficios.fosco) },
          });
          setSalvo(true);
        } catch (e) { setErro((e as Error).message); }
        finally { setOcupado(false); }
      }} />
    </PaginaCoach>
  );
}
