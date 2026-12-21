import { useEffect, useState } from 'react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../../lib/contexto.tsx';
import { aceitarConvite } from '../../lib/dados.ts';
import { Botao, Carregando, Tela, Texto, Titulo } from '../../ui/base.tsx';

// Link pessoal do convite: appgt://convite/<token> (ou https://<domínio>/convite/<token> na web).
export default function Convite() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const app = useApp();
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState(false);

  useEffect(() => {
    if (app.carregando || !app.logado || app.aluno || feito) return;
    aceitarConvite(String(token)).then(async () => { setFeito(true); await app.recarregar(); router.replace('/'); })
      .catch(e => setErro((e as Error).message));
  }, [app.carregando, app.logado, app.aluno, token, feito]);

  if (app.carregando) return <Carregando />;
  if (!app.logado) return <Redirect href={{ pathname: '/entrar', params: { convite: String(token) } }} />;
  if (app.aluno) return <Redirect href="/" />;
  return (
    <Tela>
      <Titulo>Ativando seu convite</Titulo>
      {erro ? (
        <>
          <Texto>{erro}</Texto>
          <Texto mudo>Peça um novo link à equipe GT pelo WhatsApp.</Texto>
          <Botao titulo="Voltar" tipo="secundario" onPress={() => router.replace('/')} />
        </>
      ) : <Texto mudo>Só um instante…</Texto>}
    </Tela>
  );
}
