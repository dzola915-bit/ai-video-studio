"use client";
export function PrintButton() {
  return <button onClick={() => window.print()} className="btn-ghost mt-4 print:hidden">🖨️ Imprimir / guardar PDF</button>;
}
