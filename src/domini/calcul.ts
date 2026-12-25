import { diaDelMes, mesDe, sumaDies, sumaMesos } from './dates';
import type { Activitat, Centims, Cobrament, Concepte, Dades, Pagador, Tarifa, Termini } from './tipus';

export type Estat = 'pendent' | 'cobrat' | 'cobrat de menys' | 'endarrerit';

/** Una cosa que s'ha de cobrar. */
export interface Partida {
  id: string;
  pagadorId: string;
  clau: string;
  nom: string;
  esperat: Centims;
  cobrat: Centims;
  /** Mes en què es va fer la feina. */
  mesActivitat: string;
  /** Mes en què toca cobrar. Sense termini configurat, el mateix mes de l'activitat. */
  mesCobrament: string;
  venciment: string | null;
  estat: Estat;
  esGrup: boolean;
  activitats: Activitat[];
}

export interface SenseApuntar {
  cobramentId: string;
  data: string;
  pagadorId: string;
  clau: string;
  nom: string;
  import: Centims;
}

export interface Resultat {
  partides: Partida[];
  /** Diners cobrats que no corresponen a res apuntat. */
  senseApuntar: SenseApuntar[];
}

export const clauDe = (c: Pick<Concepte, 'id' | 'pagadorId' | 'grup'>) => (c.grup ? `g:${c.pagadorId}:${c.grup}` : c.id);

export function nomClau(d: Dades, clau: string): string {
  const c = d.conceptes.find((x) => clauDe(x) === clau);
  return c ? (c.grup ?? c.nom) : 'Concepte desconegut';
}

export function venciment(termini: Termini | null, data: string): string | null {
  if (!termini) return null;
  return termini.tipus === 'dies' ? sumaDies(data, termini.dies) : diaDelMes(sumaMesos(mesDe(data), termini.mesos), termini.dia);
}

/** Tarifa vigent en una data, o null si encara no n'hi ha cap. */
export function tarifaVigent(c: Concepte, data: string): Tarifa | null {
  let millor: Tarifa | null = null;
  for (const t of c.tarifes) if (t.des <= data && (!millor || t.des > millor.des)) millor = t;
  return millor;
}

export const importProposat = (c: Concepte, data: string, quantitat: number): Centims | null => {
  const t = tarifaVigent(c, data);
  return t ? t.import * quantitat : null;
};

export const calRevisar = (t: Tarifa | null, data: string) => !!t?.revisar && data >= t.revisar;

function estatDe(p: Omit<Partida, 'estat'>, pagador: Pagador, avui: string): Estat {
  if (p.cobrat >= p.esperat) return 'cobrat';
  const vencut = p.venciment !== null && avui > p.venciment;
  // Una nòmina ja rebuda no arribarà en més parts: si és curta, es diu de seguida.
  if (p.cobrat > 0 && (vencut || pagador.tipus === 'nomina')) return 'cobrat de menys';
  return vencut ? 'endarrerit' : 'pendent';
}

/** Calcula totes les partides fins al mes de cobrament `finsMes`, i les creua amb els cobraments. */
export function calcula(d: Dades, avui: string, finsMes = mesDe(avui)): Resultat {
  const pagadors = new Map(d.pagadors.map((p) => [p.id, p]));
  const conceptes = new Map(d.conceptes.map((c) => [c.id, c]));
  const partides = new Map<string, Omit<Partida, 'estat'>>();

  const nova = (id: string, c: Concepte, data: string, esperat: Centims): Omit<Partida, 'estat'> => {
    const v = venciment(c.termini ?? pagadors.get(c.pagadorId)!.termini, data);
    return {
      id, pagadorId: c.pagadorId, clau: clauDe(c), nom: c.grup ?? c.nom, esperat, cobrat: 0,
      mesActivitat: mesDe(data), mesCobrament: mesDe(v ?? data), venciment: v, esGrup: !!c.grup, activitats: [],
    };
  };

  const afegeix = (id: string, c: Concepte, data: string, esperat: Centims, a?: Activitat) => {
    const p = partides.get(id);
    if (!p) {
      const n = nova(id, c, data, esperat);
      if (a) n.activitats.push(a);
      partides.set(id, n);
      return;
    }
    p.esperat += esperat;
    if (a) p.activitats.push(a);
    // Dins d'un grup, el termini és el de l'última activitat: abans no es pot reclamar.
    const v = nova(id, c, data, 0);
    if (v.venciment === null) p.venciment = null;
    else if (p.venciment !== null && v.venciment > p.venciment) {
      p.venciment = v.venciment;
      p.mesCobrament = v.mesCobrament;
    }
  };

  for (const c of d.conceptes) {
    if (c.tipus !== 'fix' && c.tipus !== 'doble') continue;
    const inici = c.tarifes.map((t) => t.des).sort()[0];
    if (!inici) continue;
    for (let mes = mesDe(inici); mes <= finsMes && (!c.fi || mes <= c.fi); mes = sumaMesos(mes, 1)) {
      if (c.tipus === 'doble' && !c.mesos?.includes(Number(mes.slice(5)))) continue;
      const t = tarifaVigent(c, diaDelMes(mes, null));
      if (!t) continue;
      const id = c.grup ? `${clauDe(c)}:${mes}` : `f:${c.id}:${mes}`;
      afegeix(id, c, `${mes}-01`, t.import);
    }
  }
  for (const a of [...d.activitats].sort((x, y) => x.data.localeCompare(y.data))) {
    const c = conceptes.get(a.concepteId);
    if (!c) continue;
    afegeix(c.grup ? `${clauDe(c)}:${mesDe(a.data)}` : `a:${a.id}`, c, a.data, a.import, a);
  }

  const senseApuntar: SenseApuntar[] = [];
  const restes: { cobrament: Cobrament; clau: string; import: Centims }[] = [];
  // Primer, el que l'usuari ha assignat de manera explícita.
  for (const cobrament of d.cobraments) {
    for (const l of cobrament.linies) {
      let resta = l.brut;
      for (const as of l.assignacions) {
        const p = partides.get(as.partidaId);
        if (!p || p.clau !== l.clau) continue;
        p.cobrat += as.import;
        resta -= as.import;
      }
      if (resta > 0) restes.push({ cobrament, clau: l.clau, import: resta });
    }
  }
  // La resta va a les partides del mateix concepte que toca cobrar aquell mes. Mai a un altre mes:
  // si ho fes, una guàrdia que falta quedaria amagada.
  for (const r of restes) {
    const mes = mesDe(r.cobrament.data);
    const candidates = [...partides.values()].filter((p) => p.clau === r.clau && p.mesCobrament === mes);
    const ultima = candidates.at(-1);
    if (!ultima) {
      senseApuntar.push({
        cobramentId: r.cobrament.id, data: r.cobrament.data, pagadorId: r.cobrament.pagadorId,
        clau: r.clau, nom: nomClau(d, r.clau), import: r.import,
      });
      continue;
    }
    let queda = r.import;
    for (const p of candidates) {
      const part = Math.min(queda, Math.max(0, p.esperat - p.cobrat));
      p.cobrat += part;
      queda -= part;
    }
    ultima.cobrat += queda;
  }

  return {
    partides: [...partides.values()]
      .map((p) => ({ ...p, estat: estatDe(p, pagadors.get(p.pagadorId)!, avui) }))
      .sort((a, b) => a.mesCobrament.localeCompare(b.mesCobrament)),
    senseApuntar,
  };
}

export interface ResumPagador {
  pagador: Pagador;
  esperat: Centims;
  cobrat: Centims;
  /** cobrat − esperat. */
  diferencia: Centims;
  /** Suma del que falta, sense compensar-ho amb el que s'ha cobrat de més. */
  falta: Centims;
  estat: Estat | null;
  partides: Partida[];
  senseApuntar: SenseApuntar[];
}

const GRAVETAT: Estat[] = ['endarrerit', 'cobrat de menys', 'pendent', 'cobrat'];
export const falta = (p: Partida) => Math.max(0, p.esperat - p.cobrat);
const suma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function resumMes(d: Dades, r: Resultat, mes: string): ResumPagador[] {
  return d.pagadors.map((pagador) => {
    const partides = r.partides.filter((p) => p.pagadorId === pagador.id && p.mesCobrament === mes);
    const esperat = suma(partides.map((p) => p.esperat));
    const cobrat = suma(partides.map((p) => p.cobrat));
    return {
      pagador, esperat, cobrat, diferencia: cobrat - esperat, falta: suma(partides.map(falta)), partides,
      estat: GRAVETAT.find((e) => partides.some((p) => p.estat === e)) ?? null,
      senseApuntar: r.senseApuntar.filter((s) => s.pagadorId === pagador.id && mesDe(s.data) === mes),
    };
  });
}

/** El que ja s'hauria d'haver cobrat i no s'ha cobrat, de tots els mesos. */
export function deutes(r: Resultat): { total: Centims; partides: Partida[] } {
  const partides = r.partides.filter((p) => p.estat === 'endarrerit' || p.estat === 'cobrat de menys');
  return { total: suma(partides.map(falta)), partides };
}
