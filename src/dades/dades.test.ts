import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { calcula, deutes } from '../domini/calcul';
import { dadesBuides } from '../domini/tipus';
import { aCsv } from './csv';
import { afegeixExemple, dadesExemple, teExemple, treuExemple } from './exemple';
import { canvia, llegeix } from './magatzem';
import { llegeixJson, validaDades } from './valida';

const AVUI = '2026-10-20';

it('exportar i importar torna exactament les mateixes dades', () => {
  const d = dadesExemple(AVUI);
  expect(llegeixJson(JSON.stringify(d))).toEqual(d);
});

it('rebutja decimals, referències trencades, identificadors i fitxers estranys', () => {
  const d = () => structuredClone(dadesExemple(AVUI));
  const trenca = (f: (x: ReturnType<typeof d>) => void) => () => { const x = d(); f(x); validaDades(x); };
  expect(trenca((x) => { x.activitats[0]!.import = 10.5; })).toThrow(/cèntims/);
  expect(trenca((x) => { x.activitats[0]!.concepteId = 'no'; })).toThrow(/concepte vàlid/);
  expect(trenca((x) => { x.conceptes[0]!.nom = 'Pacient 12345678Z'; })).toThrow(/identificador/);
  expect(trenca((x) => { x.cobraments[0]!.data = '2026-02-30'; })).toThrow(/data/);
  expect(trenca((x) => { x.pagadors.push(x.pagadors[0]!); })).toThrow(/repetit/);
  expect(() => llegeixJson('hola')).toThrow(/JSON/);
  expect(() => llegeixJson('{"versio":2}')).toThrow(/versió/);
});

it('descarta camps desconeguts', () => {
  const d = structuredClone(dadesExemple(AVUI));
  Object.assign(d.activitats[0]!, { notes: 'text' });
  expect(JSON.stringify(validaDades(d))).not.toContain('notes');
});

it('el CSV porta coma decimal i no deixa passar fórmules', () => {
  const d = dadesExemple(AVUI);
  d.conceptes[0]!.nom = '=1+1;x';
  const csv = aCsv(d);
  expect(csv).toContain('activitat;2026-09-21;Hospital (exemple);Localitzable laborable;1;300,50;');
  expect(csv).toContain(`"'=1+1;x"`);
});

it("l'exemple es pot esborrar sense tocar la resta, i ensenya un deute tot l'any", () => {
  const d = dadesBuides();
  d.pagadors.push({ id: 'meu', nom: 'Meu', tipus: 'autonom', termini: null });
  const ple = afegeixExemple(d, AVUI);
  expect(teExemple(ple)).toBe(true);
  expect(treuExemple(ple)).toEqual(d);
  for (let m = 1; m <= 12; m++) {
    const avui = `2026-${String(m).padStart(2, '0')}-20`;
    const x = dadesExemple(avui);
    expect(validaDades(x)).toEqual(x);
    // Guàrdia mal pagada (300) + resta de la cirurgia (300) + dos lloguers (1.400).
    expect(deutes(calcula(x, avui)).total).toBe(200000);
  }
});

it('desa a IndexedDB; dos canvis alhora no es perden i un error no desa res', async () => {
  const p = (id: string) => ({ id, nom: id, tipus: 'autonom' as const, termini: null });
  const afegeix = (id: string) => canvia((e) => ({ ...e, dades: { ...e.dades, pagadors: [...e.dades.pagadors, p(id)] } }));
  await Promise.all([afegeix('a'), afegeix('b')]);
  await expect(canvia(() => { throw new Error('ai'); })).rejects.toThrow('ai');
  expect((await llegeix()).dades.pagadors.map((x) => x.id).sort()).toEqual(['a', 'b']);
});
