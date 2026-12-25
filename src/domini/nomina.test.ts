import { describe, expect, it } from 'vitest';
import { analitza, ambCobrament, llegeixNomina } from './nomina';
import type { TextPdf } from './nomina';
import { calcula, deutes } from './calcul';
import type { Dades } from './tipus';

// Nòmina inventada amb la mateixa forma que la real.
const pagina = (linies: [string, string, string][], total: string, mes = '03'): TextPdf[] => [
  { x: 10, y: 700, text: 'NOM INVENTAT 12345678Z' },
  { x: 300, y: 600, text: `PERIODE DE LIQUIDACIO DEL DIA 01.${mes} AL 31.${mes}.26` },
  { x: 52, y: 513, text: 'I. MERITACIONS' },
  ...linies.flatMap(([c, n, i], k) => [
    { x: 63, y: 472 - 14 * k, text: c }, { x: 111, y: 472 - 14 * k, text: n },
    { x: 365, y: 472 - 14 * k, text: '10.00' }, { x: 495, y: 472 - 14 * k, text: i }]),
  { x: 63, y: 200, text: '19' },
  { x: 306, y: 48.3, text: 'A. TOTAL MERITAT' }, { x: 490, y: 47, text: total },
];
const seg = { tipus: 'mes' as const, mesos: 1, dia: null };
const dades = (): Dades => ({
  versio: 1,
  pagadors: [{ id: 'h', nom: 'Hospital', tipus: 'nomina', termini: { tipus: 'mes', mesos: 0, dia: null } }],
  conceptes: [
    { id: 'base', pagadorId: 'h', nom: 'Nòmina base', tipus: 'fix', tarifes: [{ des: '2026-03-01', import: 150000 }] },
    { id: 'lab', pagadorId: 'h', nom: 'Laborable', tipus: 'unitat', grup: '400 Guàrdies', termini: seg, tarifes: [{ des: '2026-01-01', import: 50010 }] },
    { id: 'fest', pagadorId: 'h', nom: 'Festiva', tipus: 'unitat', grup: '400 Guàrdies', termini: seg, tarifes: [{ des: '2026-01-01', import: 80020 }] },
    { id: 'peq', pagadorId: 'h', nom: 'PEQ', tipus: 'unitat', termini: seg, tarifes: [{ des: '2026-01-01', import: 70000 }] },
  ],
  activitats: [
    { id: '1', data: '2026-02-03', concepteId: 'lab', quantitat: 1, import: 50010 },
    { id: '2', data: '2026-02-08', concepteId: 'fest', quantitat: 1, import: 80020 },
  ],
  cobraments: [],
});
const FIX: [string, string, string][] = [['100', 'SALARI BASE', '1.000,00'], ['155', 'C DOCENCIA', '500,00']];
const RED: [string, string, string] = ['592', 'REDUCCIO DL 3/2010', '-100,00'];

describe('llegir la nòmina', () => {
  it('agafa mes, línies i total, i res del que és personal', () => {
    const n = llegeixNomina(pagina([...FIX, RED], '1.400,00'))!;
    expect(n).toEqual({ mes: '2026-03', total: 140000, linies: [
      { codi: '100', nom: 'SALARI BASE', import: 100000 }, { codi: '155', nom: 'C DOCENCIA', import: 50000 }, { codi: '592', nom: 'REDUCCIO DL 3/2010', import: -10000 }] });
    expect(JSON.stringify(n)).not.toContain('12345678');
  });
  it('si no suma el total, no la dona per bona', () => {
    expect(() => llegeixNomina(pagina(FIX, '1.500,01'))).toThrow(/no sumen/);
  });
  it('una pàgina que no és de nòmina torna null', () => {
    expect(llegeixNomina([{ x: 1, y: 1, text: 'hola' }])).toBeNull();
  });
});

describe('comparar la nòmina amb el que has apuntat', () => {
  const llegeix = (ls: [string, string, string][], total: string, mes?: string) => llegeixNomina(pagina(ls, total, mes))!;
  it('tot quadra', () => {
    const a = analitza(dades(), 'h', llegeix([...FIX, ['400', 'GUARDIES.', '1.300,30'], RED], '2.700,30'), '2026-04-02', 'n');
    expect(a).toMatchObject({ falta: 0, sensComprovar: [], altres: [] });
    expect(a.punts.every((p) => p.estat === 'be')).toBe(true);
  });
  it('falta una guàrdia, i el deute queda desat', () => {
    const d = dades();
    const a = analitza(d, 'h', llegeix([...FIX, ['400', 'GUARDIES.', '800,20'], RED], '2.200,20'), '2026-03-28', 'n');
    expect(a.falta).toBe(50010);
    expect(a.punts.find((p) => p.estat === 'falta')!.hipotesis[0]).toBe("no t'han pagat 1 × Laborable");
    expect(deutes(calcula(ambCobrament(d, a.cobrament), '2026-03-28')).total).toBe(50010);
  });
  it('sense guàrdies apuntades no diu que tot quadra', () => {
    const d = { ...dades(), activitats: [] };
    const a = analitza(d, 'h', llegeix([...FIX, ['400', 'GUARDIES.', '1.300,30'], RED], '2.700,30'), '2026-04-02', 'n');
    expect(a.sensComprovar).toHaveLength(1);
    expect(a.punts.find((p) => p.hipotesis.length)!.hipotesis[0]).toBe('podrien ser 1 × Laborable + 1 × Festiva');
    expect(analitza(d, 'h', llegeix(FIX, '1.500,00'), '2026-04-02', 'n').sensComprovar).toHaveLength(1);
  });
  it('el PEQ: primer pregunta quina línia és i després la reconeix', () => {
    const d = dades();
    d.activitats.push({ id: '3', data: '2026-02-10', concepteId: 'peq', quantitat: 1, import: 70000 });
    const n = llegeix([...FIX, ['400', 'GUARDIES.', '1.300,30'], ['7001', 'LINIA NOVA', '700,00'], RED], '3.400,30');
    const a = analitza(d, 'h', n, '2026-04-02', 'n');
    expect(a).toMatchObject({ falta: 70000, altres: [{ codi: '7001' }], perAprendre: [{ id: 'peq' }] });
    d.conceptes[3]!.codis = ['7001'];
    expect(analitza(d, 'h', n, '2026-04-02', 'n')).toMatchObject({ falta: 0, altres: [], perAprendre: [] });
  });
  it('avisa si un complement desapareix, i tornar a llegir un mes no el duplica', () => {
    const d = dades();
    const mar = analitza(d, 'h', llegeix([...FIX, ['400', 'GUARDIES.', '1.300,30']], '2.800,30'), '2026-05-02', 'n1');
    const d2 = ambCobrament(d, mar.cobrament);
    const abr = analitza(d2, 'h', llegeix([FIX[0]!], '1.000,00', '04'), '2026-05-02', 'n2');
    expect(abr.punts.some((p) => p.text.startsWith('C DOCENCIA: aquest mes no hi és'))).toBe(true);
    const altre = analitza(d2, 'h', llegeix([...FIX, ['400', 'GUARDIES.', '1.300,30']], '2.800,30'), '2026-05-02', 'n3');
    expect(altre.substitueix).toBe(true);
    expect(ambCobrament(d2, altre.cobrament).cobraments).toHaveLength(1);
  });
});
