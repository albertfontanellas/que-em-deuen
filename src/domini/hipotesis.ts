import { tarifaVigent } from './calcul';
import type { Partida } from './calcul';
import type { Centims, Dades } from './tipus';

export interface Peca {
  nom: string;
  unitari: Centims;
  /** Quantes unitats hi ha apuntades. */
  apuntades: number;
}

export interface Hipotesi {
  falten: { nom: string; n: number }[];
  sobren: { nom: string; n: number }[];
  /** Com menys canvis calen, més senzilla és l'explicació. */
  canvis: number;
}

const EXTRES_MAX = 3;
const CANVIS_MAX = 7;

/** Peces possibles d'un grup: el que s'ha apuntat i les tarifes vigents dels altres conceptes. */
export function pecesDe(d: Dades, p: Partida): Peca[] {
  const peces = new Map<string, Peca>();
  const afegeix = (nom: string, unitari: Centims, n: number) => {
    if (unitari <= 0) return;
    const k = `${nom}|${unitari}`;
    const x = peces.get(k) ?? { nom, unitari, apuntades: 0 };
    x.apuntades += n;
    peces.set(k, x);
  };
  for (const a of p.activitats) {
    const nom = d.conceptes.find((c) => c.id === a.concepteId)?.nom ?? '';
    if (a.import % a.quantitat === 0) afegeix(nom, a.import / a.quantitat, a.quantitat);
    else afegeix(`${nom} (×${a.quantitat})`, a.import, 1);
  }
  const data = p.activitats.at(-1)?.data ?? `${p.mesActivitat}-01`;
  for (const c of d.conceptes) {
    if (c.grup !== p.nom || c.pagadorId !== p.pagadorId || c.tipus !== 'unitat') continue;
    const t = tarifaVigent(c, data);
    if (t) afegeix(c.nom, t.import, 0);
  }
  return [...peces.values()];
}

/** Busca combinacions que expliquin EXACTAMENT (al cèntim) `esperat − cobrat`.
 *  Una peça que falta i una que sobra alhora volen dir «pagada amb una altra tarifa». */
export function buscaHipotesis(peces: Peca[], diferencia: Centims, max = 3): Hipotesi[] {
  if (diferencia === 0) return [];
  const trobades: Hipotesi[] = [];
  const n = peces.map(() => 0);
  const prova = (i: number, resta: Centims, canvis: number) => {
    if (i === peces.length) {
      if (resta !== 0) return;
      const tria = (signe: 1 | -1) => peces.flatMap((p, k) => (n[k]! * signe > 0 ? [{ nom: p.nom, n: Math.abs(n[k]!) }] : []));
      const falten = tria(1);
      const sobren = tria(-1);
      const total = (xs: { n: number }[]) => xs.reduce((a, b) => a + b.n, 0);
      trobades.push({ falten, sobren, canvis: Math.max(total(falten), total(sobren)) });
      return;
    }
    const p = peces[i]!;
    for (let k = -EXTRES_MAX; k <= p.apuntades; k++) {
      if (canvis + Math.abs(k) > Math.max(CANVIS_MAX, 0)) continue;
      n[i] = k;
      prova(i + 1, resta - k * p.unitari, canvis + Math.abs(k));
    }
    n[i] = 0;
  };
  prova(0, diferencia, 0);
  const mida = (h: Hipotesi) => h.falten.length + h.sobren.length;
  return trobades.sort((a, b) => a.canvis - b.canvis || mida(a) - mida(b)).slice(0, max);
}

const llista = (xs: { nom: string; n: number }[]) => xs.map((x) => `${x.n} × ${x.nom}`).join(' + ');

export function textHipotesi(h: Hipotesi): string {
  if (h.falten.length && h.sobren.length) return `apuntat ${llista(h.falten)}, però pagat com a ${llista(h.sobren)}`;
  return h.falten.length ? `no t'han pagat ${llista(h.falten)}` : `t'han pagat ${llista(h.sobren)} que no tens apuntat`;
}
