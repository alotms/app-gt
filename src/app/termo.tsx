import { useState } from 'react';
import { Redirect, router } from 'expo-router';
import { useApp } from '../lib/contexto.tsx';
import { registrarConsentimento } from '../lib/dados.ts';
import { Botao, Carregando, Cartao, Tela, Texto, Titulo } from '../ui/base.tsx';

// Termo de consentimento LGPD. TEXTO PROVISÓRIO: precisa ser revisado por um advogado antes do piloto.
export default function Termo() {
  const app = useApp();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  if (app.carregando) return <Carregando />;
  if (!app.aluno || !app.config) return <Redirect href="/" />;

  async function aceitar() {
    setOcupado(true); setErro(null);
    try { await registrarConsentimento(app.aluno!, app.config!.versao_termo); await app.recarregar(); router.replace('/'); }
    catch (e) { setErro((e as Error).message); setOcupado(false); }
  }

  return (
    <Tela>
      <Titulo>Antes de começar</Titulo>
      <Texto mudo>Para acompanhar sua evolução, o App GT guarda alguns dados seus. Alguns são dados de saúde, e por isso pedimos seu consentimento.</Texto>
      <Cartao>
        <Texto forte>O que guardamos</Texto>
        <Texto>Notas de treino, dieta, sono e energia, peso, treinos marcados, mensagens e pedidos que você envia pelo app.</Texto>
        <Texto forte>Para quê</Texto>
        <Texto>Ajustar seu treino e sua dieta, calcular sua sequência, seu nível e sua Fatura, e te dar suporte.</Texto>
        <Texto forte>Quem vê</Texto>
        <Texto>Só você e a equipe da GT Brandt Team. Não vendemos nem compartilhamos seus dados.</Texto>
        <Texto forte>Seus direitos</Texto>
        <Texto>Você pode pedir para ver, corrigir ou apagar seus dados a qualquer momento, inclusive pelo próprio app.</Texto>
      </Cartao>
      <Texto mudo tamanho={12}>Versão do termo: {app.config.versao_termo} · texto em rascunho, aguardando revisão do advogado antes do piloto.</Texto>
      <Botao titulo="Li e concordo" onPress={aceitar} ocupado={ocupado} />
      {erro ? <Texto style={{ color: '#ff6b6b' }}>{erro}</Texto> : null}
    </Tela>
  );
}
