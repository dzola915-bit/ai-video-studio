import { LegalPage } from "@/components/LegalPage";
export const metadata = { title: "Termos de utilização" };
export default function Page() {
  return (
    <LegalPage title="Termos de utilização">
      <h2>1. Serviço</h2>
      <p>A plataforma permite gerar vídeos através de inteligência artificial mediante créditos. Os resultados dependem dos modelos de IA e podem variar.</p>
      <h2>2. Créditos e pagamentos</h2>
      <ul><li>Os planos são pré-pagos por períodos de 30 dias. Os créditos do plano são creditados após confirmação do pagamento.</li><li>Uma geração só é lançada se o saldo for suficiente; em caso de falha técnica, os créditos são devolvidos automaticamente.</li><li>Pode cancelar a renovação a qualquer momento; o plano mantém-se até ao fim do período pago.</li></ul>
      <h2>3. Pessoas geradas por IA e consentimento</h2>
      <ul>
        <li>Os apresentadores dos modos “Human AI” são <b>pessoas fictícias</b>. É proibido apresentá-los como pessoas reais para enganar o público.</li>
        <li>É <b>proibido</b> enviar a foto de uma pessoa sem o seu consentimento escrito, criar vídeos de figuras públicas ou de pessoas reais identificáveis, conteúdo sexual, envolvendo menores, violento, difamatório, ou destinado a fraude/desinformação.</li>
        <li>Ao enviar uma imagem, declara deter os direitos de utilização e, se aplicável, o consentimento das pessoas visíveis. Guarde esse consentimento: poderá ser-lhe solicitado.</li>
        <li>Recomendamos indicar “Vídeo gerado por IA” nas suas publicações.</li>
      </ul>
      <h2>4. Suspensão</h2>
      <p>Contas que violem estas regras, tentem fraudar os pagamentos ou abusem do serviço podem ser suspensas sem reembolso.</p>
      <h2>5. Propriedade</h2>
      <p>Nos planos pagos, pode usar os vídeos gerados comercialmente, sob reserva das condições dos fornecedores de modelos e dos direitos de terceiros sobre as imagens que enviou.</p>
      <h2>6. Lei aplicável</h2>
      <p>Estes termos regem-se pela lei angolana. Foro: Luanda.</p>
    </LegalPage>
  );
}
