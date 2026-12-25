import { diaDelMes, mesDe, sumaDies, sumaMesos } from '../domini/dates';
import type { Dades } from '../domini/tipus';

/** Dades inventades, sempre relatives a avui, marcades amb `exemple` per poder-les esborrar. */
export function dadesExemple(avui: string): Dades {
  const m = (n: number) => sumaMesos(mesDe(avui), n);
  const e = { exemple: true as const };
  const des = `${m(-2)}-01`;
  const antic = `${m(-3)}-01`;
  const G = 'g:ex-h:400 Guàrdies';
  const guardia = (id: string, nom: string, imp: number) => ({
    id, pagadorId: 'ex-h', nom, tipus: 'unitat' as const, grup: '400 Guàrdies',
    tarifes: [{ des: antic, import: imp }], termini: { tipus: 'mes' as const, mesos: 1, dia: null }, ...e,
  });
  const a = (id: string, data: string, concepteId: string, imp: number, quantitat = 1) => ({ id: `ex-${id}`, data, concepteId, quantitat, import: imp, ...e });
  return {
    versio: 1,
    pagadors: [
      { id: 'ex-h', nom: 'Hospital (exemple)', tipus: 'nomina', termini: { tipus: 'mes', mesos: 0, dia: null }, ...e },
      { id: 'ex-c', nom: 'Clínica (exemple)', tipus: 'autonom', termini: { tipus: 'dies', dies: 30 }, ...e },
      { id: 'ex-l', nom: 'Lloguer (exemple)', tipus: 'lloguer', termini: { tipus: 'mes', mesos: 0, dia: 5 }, ...e },
    ],
    conceptes: [
      { id: 'ex-fix', pagadorId: 'ex-h', nom: 'Nòmina fixa', tipus: 'fix', tarifes: [{ des, import: 300000 }], ...e },
      { id: 'ex-doble', pagadorId: 'ex-h', nom: 'Paga doble', tipus: 'doble', mesos: [6, 12], tarifes: [{ des, import: 250000 }], ...e },
      guardia('ex-lab', 'Guàrdia laborable', 50000),
      guardia('ex-fest', 'Guàrdia festiva', 80000),
      guardia('ex-loc', 'Localitzable laborable', 30050),
      { id: 'ex-cir', pagadorId: 'ex-c', nom: 'Cirurgia privada', tipus: 'lliure', tarifes: [], ...e },
      { id: 'ex-vis', pagadorId: 'ex-c', nom: 'Visita', tipus: 'unitat', tarifes: [{ des: antic, import: 6000 }], ...e },
      { id: 'ex-llo', pagadorId: 'ex-l', nom: 'Lloguer mensual', tipus: 'fix', tarifes: [{ des, import: 70000 }], ...e },
    ],
    activitats: [
      a('1', `${m(-3)}-08`, 'ex-lab', 50000), a('2', `${m(-3)}-19`, 'ex-loc', 30050),
      a('3', `${m(-2)}-04`, 'ex-lab', 100000, 2), a('4', `${m(-2)}-15`, 'ex-fest', 80000),
      a('5', `${m(-1)}-07`, 'ex-lab', 50000), a('6', `${m(-1)}-21`, 'ex-loc', 30050),
      a('7', `${m(-2)}-10`, 'ex-cir', 90000), a('8', sumaDies(avui, -6), 'ex-vis', 24000, 4),
    ],
    cobraments: [
      { id: 'ex-n1', data: diaDelMes(m(-2), null), pagadorId: 'ex-h', ...e, linies: [
        { clau: 'ex-fix', brut: 300000, assignacions: [] }, { clau: G, brut: 80050, assignacions: [] },
        ...([6, 12].includes(Number(m(-2).slice(5))) ? [{ clau: 'ex-doble', brut: 250000, assignacions: [] }] : []) ] },
      // Una festiva pagada com a laborable: 300 € menys.
      { id: 'ex-n2', data: diaDelMes(m(-1), null), pagadorId: 'ex-h', ...e, linies: [
        { clau: 'ex-fix', brut: 300000, assignacions: [] }, { clau: G, brut: 150000, assignacions: [] },
        ...([6, 12].includes(Number(m(-1).slice(5))) ? [{ clau: 'ex-doble', brut: 250000, assignacions: [] }] : []) ] },
      { id: 'ex-c1', data: `${m(-1)}-06`, pagadorId: 'ex-c', ...e, linies: [{ clau: 'ex-cir', brut: 60000, assignacions: [{ partidaId: 'a:ex-7', import: 60000 }] }] },
      { id: 'ex-l1', data: `${m(-2)}-03`, pagadorId: 'ex-l', ...e, linies: [{ clau: 'ex-llo', brut: 70000, assignacions: [] }] },
    ],
  };
}

const treu = <T extends { exemple?: true }>(xs: T[]) => xs.filter((x) => !x.exemple);
export const teExemple = (d: Dades) => [d.pagadors, d.conceptes, d.activitats, d.cobraments].some((xs) => xs.some((x) => x.exemple));

export function treuExemple(d: Dades): Dades {
  // El que s'hagi apuntat a mà sobre un pagador o concepte d'exemple també s'esborra: sense ells no té sentit.
  const pagadors = treu(d.pagadors);
  const p = new Set(pagadors.map((x) => x.id));
  const conceptes = treu(d.conceptes).filter((x) => p.has(x.pagadorId));
  const c = new Set(conceptes.map((x) => x.id));
  return {
    versio: 1, pagadors, conceptes,
    activitats: treu(d.activitats).filter((x) => c.has(x.concepteId)),
    cobraments: treu(d.cobraments).filter((x) => p.has(x.pagadorId)),
  };
}

export const afegeixExemple = (d: Dades, avui: string): Dades => {
  const net = treuExemple(d);
  const x = dadesExemple(avui);
  return {
    versio: 1, pagadors: [...net.pagadors, ...x.pagadors], conceptes: [...net.conceptes, ...x.conceptes],
    activitats: [...net.activitats, ...x.activitats], cobraments: [...net.cobraments, ...x.cobraments],
  };
};
