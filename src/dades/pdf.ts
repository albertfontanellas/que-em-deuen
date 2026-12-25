import { ErrorNomina, llegeixNomina } from '../domini/nomina';
import type { Nomina } from '../domini/nomina';
import urlTreballador from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

/** Llegeix el PDF dins del dispositiu. El fitxer no es desa ni s'envia enlloc. */
export async function nominaDePdf(f: File): Promise<Nomina> {
  if (f.size > 20_000_000) throw new ErrorNomina('Aquest fitxer és massa gran per ser una nòmina.');
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdf.GlobalWorkerOptions.workerSrc = urlTreballador;
  const tasca = pdf.getDocument({ data: new Uint8Array(await f.arrayBuffer()), verbosity: 0 });
  try {
    const doc = await tasca.promise.catch(() => {
      throw new ErrorNomina("No he pogut obrir aquest fitxer. Ha de ser el PDF de la nòmina, sense contrasenya.");
    });
    for (let i = 1; i <= Math.min(doc.numPages, 10); i++) {
      const { items } = await (await doc.getPage(i)).getTextContent();
      const n = llegeixNomina(items.flatMap((t) => ('str' in t ? [{ x: t.transform[4], y: t.transform[5], text: t.str }] : [])));
      if (n) return n;
    }
    throw new ErrorNomina("No hi trobo les línies de la nòmina. Pot ser que sigui una foto o un altre document.");
  } finally {
    await tasca.destroy();
  }
}
