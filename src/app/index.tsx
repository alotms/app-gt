import { Linking } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useApp } from '../lib/contexto.tsx';
import { Botao, Carregando, Tela, TelaErro, Texto, Titulo } from '../ui/base.tsx';
import { sair, WHATSAPP_GT_PADRAO } from '../lib/dados.ts';
import { linkWhatsApp, primeiroNome } from '../regras/regras.ts';

// Porta de entrada: decide para onde o aluno vai.
export default function Inicio() {
  const app = useApp();
  if (app.carregando) return <Carregando />;
  if (app.erro) return <TelaErro mensagem={app.erro} onRetry={() => { void app.recarregar(); }} />;
  if (!app.logado) return <Redirect href="/entrar" />;
  if (app.coach) return <Redirect href="/coach" />;
  if (!app.aluno) {
    return (
      <Tela>
        <Titulo>Falta o seu convite</Titulo>
        <Texto mudo>Seu login funcionou, mas ainda não está ligado a um cadastro da GT. Abra o link de convite que a equipe mandou no seu WhatsApp.</Texto>
        <Botao titulo="Pedir o link à equipe" onPress={() => { void Linking.openURL(linkWhatsApp(app.config?.whatsapp || WHATSAPP_GT_PADRAO, 'Oi, equipe GT! Entrei no App GT, mas meu login ainda não está ligado ao meu cadastro. Podem me mandar o link de convite?')); }} />
        <Botao titulo="Sair" tipo="secundario" onPress={async () => { await sair(); await app.recarregar(); }} />
      </Tela>
    );
  }
  if (app.aluno.status !== 'ativa') {
    const pausada = app.aluno.status === 'pausada';
    return (
      <Tela>
        <Titulo>{pausada ? 'Seu acesso está pausado' : 'Seu acesso foi encerrado'}</Titulo>
        <Texto mudo>
          {pausada
            ? `Oi, ${primeiroNome(app.aluno.nome)}. Seu acompanhamento está pausado no momento, então o app fica em espera — seus dados e sua história continuam guardados. Quando quiser voltar, fala com a equipe que a gente retoma de onde parou.`
            : `Oi, ${primeiroNome(app.aluno.nome)}. Seu acompanhamento foi encerrado, então o app não está mais ativo. Se quiser voltar ou falar dos seus dados, chama a equipe no WhatsApp.`}
        </Texto>
        <Botao titulo="Falar com a equipe GT" onPress={() => { void Linking.openURL(linkWhatsApp(app.config?.whatsapp || WHATSAPP_GT_PADRAO, `Oi, equipe GT! Sou ${primeiroNome(app.aluno!.nome)} e quero falar sobre meu acesso ao App GT.`)); }} />
        <Botao titulo="Privacidade e meus dados" tipo="secundario" onPress={() => router.push('/privacidade')} />
        <Botao titulo="Sair" tipo="secundario" onPress={async () => { await sair(); await app.recarregar(); }} />
      </Tela>
    );
  }
  if (!app.consentiu) return <Redirect href="/termo" />;
  return <Redirect href="/inicio" />;
}
