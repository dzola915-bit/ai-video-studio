import { LegalPage } from "@/components/LegalPage";
export const metadata = { title: "Política de privacidade" };
export default function Page() {
  return (
    <LegalPage title="Política de privacidade">
      <p>Tratamos os seus dados pessoais em conformidade com a <b>Lei n.º 22/11 de 17 de Junho (Lei da Protecção de Dados Pessoais de Angola)</b> e, para utilizadores na União Europeia, com o <b>RGPD</b>.</p>
      <h2>Dados recolhidos</h2>
      <ul><li>Conta: nome, email, telefone (opcional), palavra-passe cifrada (bcrypt).</li><li>Conteúdos: imagens enviadas, descrições, vídeos gerados.</li><li>Pagamentos: encomendas, montantes, referências. Não armazenamos dados de cartão.</li><li>Técnicos: registos de erros e de segurança.</li></ul>
      <h2>Finalidades</h2>
      <ul><li>Prestar o serviço de geração de vídeo e gerir a sua conta e pagamentos.</li><li>Prevenir fraude e abusos.</li><li>Enviar notificações de serviço e, só com o seu consentimento, comunicações comerciais.</li></ul>
      <h2>Subcontratantes</h2>
      <p>Para gerar os vídeos, as suas descrições e imagens são transmitidas de forma segura a fornecedores de IA (ex.: fal.ai, Replicate, Runway), que atuam apenas para executar o pedido. As suas imagens <b>nunca são públicas</b> e <b>nunca são usadas para treinar modelos</b> por nós.</p>
      <h2>Conservação</h2>
      <ul><li>Imagens não utilizadas: apagadas automaticamente após 30 dias.</li><li>Vídeos: até os apagar ou eliminar a conta.</li><li>Dados de faturação: o período exigido pela lei fiscal.</li></ul>
      <h2>Os seus direitos</h2>
      <p>Acesso, retificação, portabilidade (exportação JSON no seu perfil), apagamento (eliminação de conta no seu perfil), oposição ao marketing. Para qualquer pedido: contacte o suporte. Pode apresentar reclamação à Agência de Protecção de Dados (APD) de Angola.</p>
    </LegalPage>
  );
}
