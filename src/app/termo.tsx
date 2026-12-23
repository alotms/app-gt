import { useState } from 'react';
import { Redirect, router } from 'expo-router';
import { useApp } from '../lib/contexto.tsx';
import { registrarConsentimento, sair } from '../lib/dados.ts';
import { agendarLembretes, estadoPermissao } from '../lib/notificacoes.ts';
import { minhasPreferenciasNotificacao } from '../lib/dados.ts';
import { Botao, Carregando, Cartao, Tela, TelaErro, Texto, Titulo } from '../ui/base.tsx';

// Termo de consentimento e política de privacidade do App GT (LGPD, Lei 13.709/2018).
// Controladora: GT Brandt Team (Campo Grande/MS). Revisão jurídica é etapa pré-lançamento (ver LEIA-ME).
const SECOES: Array<[string, string]> = [
  ['Quem trata seus dados',
    'A GT Brandt Team, de Campo Grande/MS, é a controladora dos dados tratados no App GT. Para falar sobre privacidade, use o WhatsApp oficial da equipe ou a tela Privacidade e lembretes do app.'],
  ['Dados de cadastro',
    'Nome, e-mail (usado no login por código, sem senha), WhatsApp, tema do app, plano contratado, dia de vencimento, datas de início, fim e pagamento do plano e status do acompanhamento (ativa, pausada ou cancelada).'],
  ['Dados de saúde (sensíveis, com seu consentimento)',
    'Peso, notas de treino, dieta, sono e energia, quantidade de treinos na semana, textos que você escreve no Feedback Day, etapas do protocolo (calorias, macros e foco do treino definidos pela equipe) e as fotos corporais de avaliação (frente, lado e costas) que você envia. Esses são dados pessoais sensíveis de saúde, tratados somente com o seu consentimento, para ajustar seu treino e sua dieta.'],
  ['SOS e pedidos',
    'Quando você usa o SOS Anti-Recaída ou o Fale com a GT, guardamos a situação escolhida — que pode envolver TPM/ciclo menstrual, ansiedade, doença, dor ou lesão —, o protocolo de 7 dias e os dias marcados, além dos pedidos de conversa, aula presencial, avaliação presencial e renovação. Em caso de doença, dor ou lesão, o app sempre orienta seguir o seu médico; o App GT não faz diagnóstico nem substitui atendimento de saúde.'],
  ['Pagamentos e plano',
    'Guardamos os pagamentos registrados pela equipe (data, competência e valor), vencimentos, desconto concedido e pedidos de renovação. Não há pagamento dentro do app e não guardamos dados de cartão. Valores são tratados com a equipe pelo WhatsApp.'],
  ['Uso do app e aparelho',
    'Sequência de semanas, nível, pontos do ciclo, treinos marcados, suas preferências de lembrete e, se você ativar as notificações, o token de notificação do aparelho. Não usamos seus dados para publicidade e não vendemos dados.'],
  ['Para quê usamos',
    'Prestar o acompanhamento online: ajustar treino e dieta, avaliar suas fotos, calcular sequência, nível e Fatura da Identidade, responder Feedback Days e pedidos, lembrar do Feedback Day (se você ativar), gerenciar plano, vencimento e renovação, e manter a segurança da sua conta.'],
  ['Quem vê',
    'Somente você e a equipe da GT Brandt Team (coaches). Suas fotos ficam em pasta privada, acessadas por links temporários de curta duração; observações internas da equipe e preços internos não são exibidos para você nem para outras alunas. Nenhuma outra aluna vê seus dados.'],
  ['Operadores (empresas que processam por nós)',
    'Supabase (banco de dados, login e armazenamento privado das fotos, em servidores na região de São Paulo), Resend (envio do e-mail com o código de entrada) e WhatsApp/Meta (quando você toca para falar com a equipe, a mensagem pronta abre no seu WhatsApp e passa a seguir também os termos do WhatsApp). Esses operadores tratam os dados apenas para viabilizar o serviço.'],
  ['Por quanto tempo guardamos',
    'Enquanto seu acompanhamento estiver ativo e pelo prazo necessário para cumprir obrigações legais e comprovar o serviço. Ao excluir sua conta pelo app, seus dados e fotos são apagados, ressalvados registros que a lei exija manter.'],
  ['Seus direitos',
    'Você pode, a qualquer momento e gratuitamente: confirmar se tratamos seus dados; acessar seus dados; corrigir dados incompletos ou desatualizados; pedir anonimização, bloqueio ou eliminação de dados desnecessários; pedir a portabilidade; saber com quem compartilhamos; e retirar este consentimento. Para exercer, fale com a equipe no WhatsApp ou use a tela Privacidade e lembretes.'],
  ['Retirar o consentimento e excluir a conta',
    'Na tela Privacidade e lembretes você pode retirar o consentimento — o app para de tratar seus dados de saúde e volta a pedir este termo — e também excluir sua conta e todos os seus dados de forma definitiva, incluindo as fotos. Excluir a conta não cancela seu plano com a GT; para isso, fale com a equipe.'],
  ['Segurança',
    'Login por código enviado ao seu e-mail, regras de acesso por aluna no banco de dados, fotos em armazenamento privado com links temporários e chaves secretas fora do app. Nenhum sistema é 100% inviolável; se houver incidente relevante com seus dados, você será comunicada.'],
  ['Se não concordar',
    'Sem o consentimento para os dados de saúde, não conseguimos prestar o acompanhamento pelo app. Você pode tocar em "Não concordo" para sair sem ativar, e falar com a equipe sobre outras formas de acompanhamento.'],
];

export default function Termo() {
  const app = useApp();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  if (app.carregando) return <Carregando />;
  if (app.erro) return <TelaErro mensagem={app.erro} onRetry={() => { void app.recarregar(); }} />;
  if (!app.aluno || !app.config) return <Redirect href="/" />;

  async function aceitar() {
    setOcupado(true); setErro(null);
    try {
      await registrarConsentimento(app.aluno!, app.config!.versao_termo);
      // Lembrete padrão já agenda se a permissão já estiver concedida;
      // pedir a permissão fica para a tela Privacidade e lembretes, com explicação.
      try {
        if ((await estadoPermissao()) === 'granted') {
          await agendarLembretes(await minhasPreferenciasNotificacao(app.aluno!.id));
        }
      } catch { /* lembrete é opcional e não trava a entrada */ }
      await app.recarregar();
      router.replace('/');
    } catch (e) { setErro((e as Error).message); setOcupado(false); }
  }

  async function recusar() {
    setOcupado(true); setErro(null);
    try {
      await sair();
      await app.recarregar();
      router.replace('/entrar');
    } catch (e) { setErro((e as Error).message); setOcupado(false); }
  }

  return (
    <Tela>
      <Titulo>Antes de começar</Titulo>
      <Texto mudo>
        Para acompanhar sua evolução, o App GT guarda dados seus — incluindo dados de saúde e fotos corporais.
        Leia com calma: é o termo de consentimento e a política de privacidade do app.
      </Texto>
      <Cartao>
        {SECOES.map(([titulo, texto]) => (
          <Texto key={titulo} tamanho={14}>
            <Texto forte tamanho={14}>{titulo}. </Texto>{texto}
          </Texto>
        ))}
      </Cartao>
      <Texto mudo tamanho={12}>Versão do termo: {app.config.versao_termo} · GT Brandt Team, Campo Grande/MS.</Texto>
      <Botao titulo="Li e concordo" onPress={aceitar} ocupado={ocupado} />
      <Botao titulo="Não concordo" tipo="secundario" onPress={recusar} ocupado={ocupado} />
      {erro ? <Texto style={{ color: '#ff6b6b' }}>{erro}</Texto> : null}
    </Tela>
  );
}
