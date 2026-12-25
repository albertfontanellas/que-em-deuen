import { esData, esMes } from '../domini/dates';
import { IMPORT_MAX } from '../domini/imports';
import { clauDe } from '../domini/calcul';
import type { Activitat, Cobrament, Concepte, Dades, Pagador, Tarifa, Termini } from '../domini/tipus';

export class ErrorDades extends Error {}

/** Evita desar per error identificadors personals dins d'un nom: DNI/NIE, NHC, telèfons o comptes. */
export const semblaDadaPersonal = (t: string) => /\d{6,}/.test(t.replace(/[\s.\-/]/g, ''));

type Obj = Record<string, unknown>;
function cal(ok: unknown, on: string): asserts ok {
  if (!ok) throw new ErrorDades(`Dada no vàlida: ${on}`);
}
const obj = (v: unknown, on: string): Obj => {
  cal(typeof v === 'object' && v !== null && !Array.isArray(v), on);
  return v as Obj;
};
const llista = <T>(v: unknown, on: string, f: (x: Obj, on: string) => T): T[] => {
  cal(Array.isArray(v), on);
  return v.map((x, i) => f(obj(x, `${on} ${i + 1}`), `${on} ${i + 1}`));
};
const enter = (v: unknown, min: number, max: number, on: string): number => {
  cal(typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max, on);
  return v;
};
const imp = (v: unknown, on: string) => enter(v, 0, IMPORT_MAX, `${on}, import (cèntims enters)`);
const text = (v: unknown, on: string): string => {
  cal(typeof v === 'string' && v.trim() !== '' && v.length <= 80, on);
  return v;
};
const nom = (v: unknown, on: string): string => {
  const t = text(v, `${on}, nom`);
  cal(!semblaDadaPersonal(t), `${on}, el nom sembla que conté un identificador personal`);
  return t;
};
const data = (v: unknown, on: string): string => {
  cal(esData(v), `${on}, data`);
  return v;
};
const un = <T extends string>(v: unknown, opcions: readonly T[], on: string): T => {
  cal(opcions.includes(v as T), on);
  return v as T;
};
const termini = (v: unknown, on: string): Termini => {
  const t = obj(v, `${on}, termini`);
  if (t.tipus === 'dies') return { tipus: 'dies', dies: enter(t.dies, 0, 730, `${on}, dies`) };
  cal(t.tipus === 'mes', `${on}, termini`);
  return { tipus: 'mes', mesos: enter(t.mesos, 0, 24, `${on}, mesos`), dia: t.dia === null ? null : enter(t.dia, 1, 31, `${on}, dia`) };
};
const codi = (v: unknown, on: string): string => {
  cal(typeof v === 'string' && /^\d{3,4}$/.test(v), `${on}, codi`);
  return v;
};
const exemple = (o: Obj) => (o.exemple === true ? { exemple: true as const } : {});

/** Comprova un JSON de fora i en torna una còpia neta: els camps desconeguts es descarten. */
export function validaDades(v: unknown): Dades {
  const o = obj(v, 'fitxer');
  cal(o.versio === 1, 'versió del fitxer');
  const d: Dades = {
    versio: 1,
    pagadors: llista(o.pagadors, 'pagador', (p, on): Pagador => ({
      id: text(p.id, on), nom: nom(p.nom, on), tipus: un(p.tipus, ['nomina', 'autonom', 'lloguer'], `${on}, tipus`),
      termini: p.termini === null ? null : termini(p.termini, on), ...exemple(p),
    })),
    conceptes: llista(o.conceptes, 'concepte', (c, on): Concepte => ({
      id: text(c.id, on), pagadorId: text(c.pagadorId, on), nom: nom(c.nom, on),
      tipus: un(c.tipus, ['fix', 'doble', 'unitat', 'lliure'], `${on}, tipus`),
      tarifes: llista(c.tarifes, `${on}, tarifa`, (t, o2): Tarifa => ({
        des: data(t.des, o2), import: imp(t.import, o2), ...(t.revisar === undefined ? {} : { revisar: data(t.revisar, o2) }),
      })),
      ...(c.grup === undefined ? {} : { grup: nom(c.grup, `${on}, grup`) }),
      ...(c.codis === undefined ? {} : { codis: (cal(Array.isArray(c.codis), on), c.codis.map((x) => codi(x, on))) }),
      ...(c.mesos === undefined ? {} : { mesos: (cal(Array.isArray(c.mesos), on), c.mesos.map((m) => enter(m, 1, 12, `${on}, mesos`))) }),
      ...(c.termini === undefined ? {} : { termini: termini(c.termini, on) }),
      ...(c.fi === undefined ? {} : { fi: (cal(esMes(c.fi), `${on}, últim mes`), c.fi) }),
      ...exemple(c),
    })),
    activitats: llista(o.activitats, 'activitat', (a, on): Activitat => ({
      id: text(a.id, on), data: data(a.data, on), concepteId: text(a.concepteId, on),
      quantitat: enter(a.quantitat, 1, 999, `${on}, quantitat`), import: imp(a.import, on), ...exemple(a),
    })),
    cobraments: llista(o.cobraments, 'cobrament', (c, on): Cobrament => ({
      id: text(c.id, on), data: data(c.data, on), pagadorId: text(c.pagadorId, on),
      linies: llista(c.linies, `${on}, línia`, (l, o2) => {
        const linia = {
          clau: text(l.clau, o2), brut: imp(l.brut, o2),
          assignacions: llista(l.assignacions, `${o2}, assignació`, (a, o3) => ({ partidaId: text(a.partidaId, o3), import: imp(a.import, o3) })),
        };
        cal(linia.assignacions.reduce((s, a) => s + a.import, 0) <= linia.brut, `${o2}, s'assigna més del que s'ha cobrat`);
        return linia;
      }),
      ...(c.net === undefined ? {} : { net: imp(c.net, `${on}, net`) }),
      ...(c.nomina === undefined ? {} : { nomina: llista(c.nomina, `${on}, línia de nòmina`, (l, o2) => ({
        codi: codi(l.codi, o2), nom: nom(l.nom, o2), import: enter(l.import, -IMPORT_MAX, IMPORT_MAX, `${o2}, import`),
      })) }), ...exemple(c),
    })),
  };
  for (const [que, xs] of [['pagador', d.pagadors], ['concepte', d.conceptes], ['activitat', d.activitats], ['cobrament', d.cobraments]] as const)
    cal(new Set(xs.map((x) => x.id)).size === xs.length, `hi ha un ${que} repetit`);
  const pagadors = new Set(d.pagadors.map((p) => p.id));
  const conceptes = new Map(d.conceptes.map((c) => [c.id, c]));
  const claus = new Map(d.conceptes.map((c) => [clauDe(c), c.pagadorId]));
  for (const c of d.conceptes) cal(pagadors.has(c.pagadorId), `el concepte «${c.nom}» no té pagador`);
  for (const a of d.activitats) {
    const c = conceptes.get(a.concepteId);
    cal(c && (c.tipus === 'unitat' || c.tipus === 'lliure'), `una activitat del ${a.data} no té un concepte vàlid`);
  }
  for (const c of d.cobraments) {
    cal(pagadors.has(c.pagadorId), `un cobrament del ${c.data} no té pagador`);
    for (const l of c.linies) cal(claus.get(l.clau) === c.pagadorId, `un cobrament del ${c.data} té un concepte d'un altre pagador`);
  }
  return d;
}

export function llegeixJson(t: string): Dades {
  let v: unknown;
  try {
    v = JSON.parse(t);
  } catch {
    throw new ErrorDades('El fitxer no és un JSON vàlid.');
  }
  return validaDades(v);
}
