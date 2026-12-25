import { calcula, clauDe, falta, resumMes } from './calcul';
import { diaDelMes, nomMes } from './dates';
import { buscaHipotesis, pecesDe, textHipotesi } from './hipotesis';
import { formatImport, llegeixImport } from './imports';
import type { Assignacio, Centims, Cobrament, Concepte, Dades, LiniaCobrament, LiniaNomina } from './tipus';

export interface TextPdf { x: number; y: number; text: string }
export interface Nomina { mes: string; linies: LiniaNomina[]; total: Centims }
export class ErrorNomina extends Error {}

const importAmbSigne = (t: string): Centims | null => {
  const s = t.trim();
  if (!/^-?[\d.]+,\d{2}$/.test(s)) return null;
  const c = llegeixImport(s.replace('-', ''));
  return c === null ? null : s.startsWith('-') ? -c : c;
};

/** Treu d'una pàgina de nòmina només el mes, les línies de meritacions i el total.
 *  La resta (nom, DNI, compte…) no surt mai d'aquí. Torna null si la pàgina no és la bona. */
export function llegeixNomina(textos: TextPdf[]): Nomina | null {
  const ts = textos.filter((t) => t.text.trim());
  const periode = ts.map((t) => /DEL DIA \d{2}\.(\d{2}) AL \d{2}\.(\d{2})\.(\d{2})/.exec(t.text)).find(Boolean);
  const dalt = ts.find((t) => /I\. MERITACIONS/.test(t.text));
  const baix = ts.find((t) => /TOTAL MERITAT/.test(t.text));
  if (!periode || !dalt || !baix) return null;
  const mes = `20${periode[3]}-${periode[2]}`;
  const total = ts.filter((t) => t.x > baix.x && Math.abs(t.y - baix.y) < 6).map((t) => importAmbSigne(t.text)).find((c) => c !== null);
  if (total === undefined || total === null) throw new ErrorNomina("No he trobat el total de la nòmina. No s'ha desat res.");

  const linies: LiniaNomina[] = [];
  for (const codi of ts.filter((t) => /^\d{3,4}$/.test(t.text.trim()) && t.y < dalt.y && t.y > baix.y + 6)) {
    const fila = ts.filter((t) => Math.abs(t.y - codi.y) < 3 && t.x > codi.x).sort((a, b) => a.x - b.x);
    const imp = importAmbSigne(fila.at(-1)?.text ?? '');
    const nom = fila[0]?.text.trim();
    if (imp === null || !nom || fila.length < 2) continue;
    linies.push({ codi: codi.text.trim(), nom: nom.slice(0, 80), import: imp });
  }
  // Si no suma el mateix que el paper, no s'ha llegit bé: val més no dir res que dir-ho malament.
  if (!linies.length || linies.reduce((a, l) => a + l.import, 0) !== total) {
    throw new ErrorNomina("Les línies que he llegit no sumen el total de la nòmina. No s'ha desat res.");
  }
  return { mes, linies, total };
}

/** Sou i complements que surten cada mes. */
const FIXES = ['100', '140', '155', '166', '201', '208', '210'];
const PAGA = '410';

function concepteDe(d: Dades, pagadorId: string, codi: string, mes: string): Concepte | undefined {
  const cs = d.conceptes.filter((c) => c.pagadorId === pagadorId);
  const apres = cs.find((c) => c.codis?.includes(codi));
  if (apres) return apres;
  if (codi === PAGA) return cs.find((c) => c.tipus === 'doble' && c.mesos?.includes(Number(mes.slice(5))));
  if (FIXES.includes(codi)) {
    const fixos = cs.filter((c) => c.tipus === 'fix');
    return fixos.length === 1 ? fixos[0] : undefined;
  }
  return cs.find((c) => (c.grup ?? c.nom).startsWith(`${codi} `));
}

export interface Analisi {
  cobrament: Cobrament;
  /** Ja hi havia un cobrament d'aquest pagador i mes, que se substituirà. */
  substitueix: boolean;
  falta: Centims;
  /** Coses que no es poden comprovar perquè no hi ha res apuntat. */
  sensComprovar: string[];
  punts: { estat: 'be' | 'falta' | 'info'; text: string; hipotesis: string[] }[];
  /** Línies que no corresponen a cap concepte de l'app. */
  altres: LiniaNomina[];
  /** Conceptes apuntats que encara no se sap amb quin codi surten. */
  perAprendre: Concepte[];
}

export const ambCobrament = (d: Dades, c: Cobrament): Dades => ({
  ...d,
  cobraments: [...d.cobraments.filter((x) => !(x.id === c.id || (x.pagadorId === c.pagadorId && x.data.slice(0, 7) === c.data.slice(0, 7)))), c],
});

export function analitza(d: Dades, pagadorId: string, n: Nomina, avui: string, id: string): Analisi {
  const data = diaDelMes(n.mes, null);
  const previ = d.cobraments.find((c) => c.pagadorId === pagadorId && c.data.startsWith(n.mes));
  const sense = { ...d, cobraments: d.cobraments.filter((c) => c !== previ) };
  const obertes = calcula(sense, avui, n.mes).partides.filter((p) => p.pagadorId === pagadorId);

  const sumes = new Map<string, Centims>();
  const altres: LiniaNomina[] = [];
  for (const l of n.linies) {
    const c = concepteDe(d, pagadorId, l.codi, n.mes);
    if (c && l.import > 0) sumes.set(clauDe(c), (sumes.get(clauDe(c)) ?? 0) + l.import);
    else if (l.import > 0) altres.push(l);
  }
  const linies: LiniaCobrament[] = [...sumes].map(([clau, brut]) => {
    // El que sobra d'aquest mes pot ser d'una activitat anterior que encara no s'havia cobrat.
    const assignacions: Assignacio[] = [];
    let queda = brut;
    const ps = obertes.filter((p) => p.clau === clau && !p.esGrup && p.activitats.length && p.mesCobrament <= n.mes);
    for (const p of [...ps.filter((x) => x.mesCobrament === n.mes), ...ps.filter((x) => x.mesCobrament < n.mes)]) {
      const part = Math.min(queda, falta(p));
      if (part > 0) assignacions.push({ partidaId: p.id, import: part });
      queda -= part;
    }
    return { clau, brut, assignacions };
  });
  const cobrament: Cobrament = { id: previ?.id ?? id, data, pagadorId, linies, nomina: n.linies };

  const nou = ambCobrament(d, cobrament);
  const r = calcula(nou, avui, n.mes);
  const resum = resumMes(nou, r, n.mes).find((x) => x.pagador.id === pagadorId)!;
  const punts: Analisi['punts'] = [];
  const sensComprovar: string[] = [];

  for (const p of resum.partides) {
    const dif = p.esperat - p.cobrat;
    if (dif === 0) punts.push({ estat: 'be', text: `${p.nom}: ${formatImport(p.cobrat)}, correcte`, hipotesis: [] });
    else {
      punts.push({
        estat: dif > 0 ? 'falta' : 'info',
        text: p.cobrat === 0
          ? `${p.nom}: esperaves ${formatImport(p.esperat)} i no hi surt`
          : `${p.nom}: esperaves ${formatImport(p.esperat)} i n'hi ha ${formatImport(p.cobrat)}`,
        hipotesis: p.esGrup && p.cobrat > 0 ? buscaHipotesis(pecesDe(nou, p), dif).map(textHipotesi) : [],
      });
    }
  }
  for (const s of resum.senseApuntar) {
    const grup = d.conceptes.find((c) => clauDe(c) === s.clau && c.grup);
    if (!grup) {
      punts.push({ estat: 'info', text: `${s.nom}: ${formatImport(s.import)}`, hipotesis: [] });
      continue;
    }
    sensComprovar.push(`La nòmina paga ${formatImport(s.import)} de «${s.nom}», però no en tens cap d'apuntada.`);
    const peces = d.conceptes.filter((c) => clauDe(c) === s.clau && c.tarifes.length).map((c) => ({ nom: c.nom, unitari: c.tarifes.at(-1)!.import, apuntades: 0 }));
    const hipotesis = buscaHipotesis(peces, -s.import).map((h) => `podrien ser ${h.sobren.map((x) => `${x.n} × ${x.nom}`).join(' + ')}`);
    punts.push({ estat: 'info', text: `${s.nom}: ${formatImport(s.import)}.${hipotesis.length ? '' : ' Cap combinació dels teus preus ho explica.'}`, hipotesis });
  }
  // Sense res apuntat ni pagat tampoc es pot dir que tot quadra: potser falta apuntar-ho.
  for (const clau of new Set(d.conceptes.filter((c) => c.pagadorId === pagadorId && c.grup).map(clauDe))) {
    const nom = d.conceptes.find((c) => clauDe(c) === clau)!.grup!;
    if (!resum.partides.some((p) => p.clau === clau) && !resum.senseApuntar.some((s) => s.clau === clau)) {
      sensComprovar.push(`La nòmina no paga «${nom}», i tampoc en tens cap d'apuntada.`);
    }
  }

  // Sou i complements: es comparen amb l'última nòmina llegida.
  const anterior = d.cobraments.filter((c) => c !== previ && c.pagadorId === pagadorId && c.nomina && c.data < data).sort((a, b) => a.data.localeCompare(b.data)).at(-1);
  if (anterior) {
    const mesAnt = nomMes(Number(anterior.data.slice(5, 7)));
    for (const codi of FIXES) {
      const abans = anterior.nomina!.find((l) => l.codi === codi);
      const ara = n.linies.find((l) => l.codi === codi);
      if (abans?.import === ara?.import) continue;
      const nom = (ara ?? abans)!.nom;
      punts.push({
        estat: (ara?.import ?? 0) < (abans?.import ?? 0) ? 'falta' : 'info', hipotesis: [],
        text: !ara ? `${nom}: aquest mes no hi és (al ${mesAnt}, ${formatImport(abans!.import)})` : `${nom}: ara ${formatImport(ara.import)}, abans ${abans ? formatImport(abans.import) : 'no hi era'}`,
      });
    }
  }

  return {
    cobrament, substitueix: !!previ, falta: resum.falta, sensComprovar, punts, altres,
    perAprendre: altres.length
      ? d.conceptes.filter((c) => c.pagadorId === pagadorId && c.tipus === 'unitat' && !c.grup && !c.codis?.length && !/^\d{3,4} /.test(c.nom)
        && obertes.some((p) => p.clau === c.id && p.mesCobrament <= n.mes && falta(p) > 0))
      : [],
  };
}
