import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fmtKz } from "@/lib/plans";
import { PrintButton } from "@/components/PrintButton";

export default async function Receipt({ params }: { params: { id: string } }) {
  const user = (await getCurrentUser())!;
  const inv = await prisma.invoice.findUnique({ where: { id: params.id } });
  if (!inv || (inv.userId !== user.id && user.role !== "ADMIN")) notFound();
  const owner = await prisma.user.findUnique({ where: { id: inv.userId } });
  return (
    <div className="mx-auto max-w-2xl">
      <div className="rounded-2xl bg-white p-10 text-slate-800 print:p-0">
        <div className="flex justify-between">
          <div><p className="text-xl font-bold">{process.env.BRAND_NAME ?? "AI Video Studio Pro"}</p><p className="text-sm text-slate-500">{process.env.COMPANY_DETAILS ?? "Luanda, Angola"}</p></div>
          <div className="text-right"><p className="text-sm text-slate-500">Recibo</p><p className="font-mono font-bold">{inv.number}</p><p className="text-sm">{inv.createdAt.toLocaleDateString("pt-AO")}</p></div>
        </div>
        <div className="mt-8 text-sm"><p className="text-slate-500">Cliente</p><p className="font-medium">{owner?.name}</p><p>{owner?.email}</p></div>
        <table className="mt-8 w-full text-sm"><tbody>
          <tr className="border-b"><td className="py-3">{inv.description}</td><td className="py-3 text-right font-medium">{fmtKz(inv.amountCents / 100)}</td></tr>
          <tr><td className="py-3 font-bold">Total pago</td><td className="py-3 text-right text-lg font-bold">{fmtKz(inv.amountCents / 100)}</td></tr>
        </tbody></table>
        <p className="mt-8 text-xs text-slate-500">Pagamento via {inv.provider === "proxypay" ? "referência Multicaixa" : inv.provider === "stripe" ? "cartão" : "Multicaixa Express / transferência"}. Documento comprovativo de pagamento; a fatura fiscal certificada AGT é emitida separadamente.</p>
      </div>
      <PrintButton />
    </div>
  );
}
