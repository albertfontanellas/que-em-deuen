import { dadesBuides } from '../domini/tipus';
import type { Dades } from '../domini/tipus';

const NOM = 'que-em-deuen';
const MAGATZEM = 'estat';

export interface Estat {
  dades: Dades;
  /** Data de l'última còpia exportada en JSON. */
  ultimaCopia: string | null;
  /** Dades d'abans de l'última importació, per poder-la desfer. */
  anterior: Dades | null;
}
export const inicial = (): Estat => ({ dades: dadesBuides(), ultimaCopia: null, anterior: null });

const obre = () =>
  new Promise<IDBDatabase>((ok, ko) => {
    const r = indexedDB.open(NOM, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(MAGATZEM);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });

export async function llegeix(): Promise<Estat> {
  const bd = await obre();
  try {
    return await new Promise((ok, ko) => {
      const r = bd.transaction(MAGATZEM).objectStore(MAGATZEM).get('tot');
      r.onsuccess = () => ok((r.result as Estat | undefined) ?? inicial());
      r.onerror = () => ko(r.error);
    });
  } finally {
    bd.close();
  }
}

/** Llegeix, canvia i desa dins d'una sola transacció: dues pestanyes obertes no es trepitgen.
 *  Només acaba bé quan les dades ja són al disc. */
export async function canvia(f: (e: Estat) => Estat): Promise<Estat> {
  const bd = await obre();
  try {
    return await new Promise((ok, ko) => {
      const tx = bd.transaction(MAGATZEM, 'readwrite');
      const m = tx.objectStore(MAGATZEM);
      let nou: Estat;
      let error: unknown;
      const r = m.get('tot');
      r.onsuccess = () => {
        try {
          nou = f((r.result as Estat | undefined) ?? inicial());
          m.put(nou, 'tot');
        } catch (e) {
          error = e;
          tx.abort();
        }
      };
      tx.oncomplete = () => ok(nou);
      tx.onabort = tx.onerror = () => ko(error ?? tx.error ?? new Error("No s'ha pogut desar"));
    });
  } finally {
    bd.close();
  }
}
