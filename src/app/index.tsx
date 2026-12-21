import { Redirect } from 'expo-router';
import { useApp } from '../lib/contexto.tsx';
import { Botao, Carregando, Tela, Texto, Titulo } from '../ui/base.tsx';
import { sair } from '../lib/dados.ts';

// Porta de entrada: decide para onde o aluno vai.
export default function Inicio() {
  const app = useApp();
  if (app.carregando) return <Carregando />;
  if (!app.logado) return <Redirect href="/entrar" />;
  if (app.coach) return <Redirect href="/coach" />;
  if (!app.aluno) {
    return (
      <Tela>
        <Titulo>Falta o seu convite</Titulo>
        <Texto mudo>Seu login funcionou, mas ainda não está ligado a um cadastro da GT. Abra o link de convite que a equipe mandou no seu WhatsApp.</Texto>
        <Botao titulo="Sair" tipo="secundario" onPress={async () => { await sair(); await app.recarregar(); }} />
      </Tela>
    );
  }
  if (!app.consentiu) return <Redirect href="/termo" />;
  return <Redirect href="/inicio" />;
}
