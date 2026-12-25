import { describe, expect, it } from 'vitest';
import { calcula, deutes, importProposat, resumMes, tarifaVigent } from './calcul';
import { buscaHipotesis, pecesDe, textHipotesi } from './hipotesis';
import type { Activitat, Cobrament, Dades, LiniaCobrament } from './tipus';

// Imports inventats.
const G = 'g:h:400 Guàrdies';
const base = (): Dades => ({
  versio: 1,
  pagadors: [
    { id: 'h', nom: 'Hospital', tipus: 'nomina', termini: { tipus: 'mes', mesos: 0, dia: null } },
    { id: 'c', nom: 'Clínica', tipus: 'autonom', termini: { tipus: 'dies', dies: 30 } },
    { id: 's', nom: 'Sense termini', tipus: 'autonom', termini: null },
  ],
  conceptes: [
    { id: 'fix', pagadorId: 'h', nom: 'Fix', tipus: 'fix', tarifes: [{ des: '2026-01-01', import: 300000 }] },
    { id: 'doble', pagadorId: 'h', nom: 'Paga', tipus: 'doble', mesos: [6, 12], tarifes: [{ des: '2026-01-01', import: 250050 }] },
    ...([['lab', 'Laborable', 50010], ['fest', 'Festiva', 80020], ['loc', 'Localitzable', 30030]] as const).map(([id, nom, imp]) => ({
      id, pagadorId: 'h', nom, tipus: 'unitat' as const, grup: '400 Guàrdies',
      tarifes: [{ des: '2026-01-01', import: imp }], termini: { tipus: 'mes' as const, mesos: 1, dia: null },
    })),
    { id: 'cir', pagadorId: 'c', nom: 'Cirurgia', tipus: 'lliure', tarifes: [] },
    { id: 'vis', pagadorId: 's', nom: 'Visita', tipus: 'lliure', tarifes: [] },
  ],
  activitats: [],
  cobraments: [],
});
const act = (id: string, data: string, concepteId: string, imp: number, quantitat = 1): Activitat => ({ id, data, concepteId, quantitat, import: imp });
const cob = (id: string, data: string, pagadorId: string, ...linies: [string, number, LiniaCobrament['assignacions']?][]): Cobrament => ({
  id, data, pagadorId, linies: linies.map(([clau, brut, assignacions = []]) => ({ clau, brut, assignacions })),
});
const guardiesFebrer = () => [act('1', '2026-02-03', 'lab', 100020, 2), act('2', '2026-02-15', 'fest', 80020), act('3', '2026-02-20', 'loc', 30030)];
const TOTAL = 210070;
const mes = (d: Dades, m: string, avui: string, pagador = 'h') =>
  resumMes(d, calcula(d, avui, m), m).find((x) => x.pagador.id === pagador)!;

describe('esperat contra cobrat', () => {
  it('mes que quadra: la nòmina de març paga el fix i les guàrdies de febrer', () => {
    const d = base();
    d.activitats = guardiesFebrer();
    d.cobraments = [cob('n', '2026-03-31', 'h', ['fix', 300000], [G, TOTAL])];
    expect(mes(d, '2026-03', '2026-04-10')).toMatchObject({ esperat: 300000 + TOTAL, cobrat: 300000 + TOTAL, diferencia: 0, falta: 0, estat: 'cobrat' });
  });

  it('guàrdia que falta: «cobrat de menys» i una hipòtesi exacta', () => {
    const d = base();
    d.activitats = guardiesFebrer();
    d.cobraments = [cob('n', '2026-03-31', 'h', ['fix', 300000], [G, TOTAL - 80020])];
    const r = mes(d, '2026-03', '2026-03-31');
    expect(r).toMatchObject({ diferencia: -80020, falta: 80020, estat: 'cobrat de menys' });
    const p = r.partides.find((x) => x.esGrup)!;
    const h = buscaHipotesis(pecesDe(d, p), p.esperat - p.cobrat);
    expect(h[0]).toMatchObject({ falten: [{ nom: 'Festiva', n: 1 }], sobren: [], canvis: 1 });
  });

  it('paga doble només els mesos indicats', () => {
    const d = base();
    expect(mes(d, '2026-05', '2026-05-10').esperat).toBe(300000);
    expect(mes(d, '2026-06', '2026-06-10').esperat).toBe(550050);
    d.cobraments = [cob('n', '2026-06-30', 'h', ['fix', 300000])];
    expect(mes(d, '2026-06', '2026-07-01')).toMatchObject({ falta: 250050, estat: 'endarrerit' });
  });

  it('cobrament parcial: pendent dins de termini, «cobrat de menys» quan venç, cobrat quan es completa', () => {
    const d = base();
    d.activitats = [act('x', '2026-03-10', 'cir', 90000)];
    d.cobraments = [cob('1', '2026-03-20', 'c', ['cir', 40000, [{ partidaId: 'a:x', import: 40000 }]])];
    expect(mes(d, '2026-04', '2026-04-09', 'c')).toMatchObject({ falta: 50000, estat: 'pendent' });
    expect(mes(d, '2026-04', '2026-04-10', 'c')).toMatchObject({ falta: 50000, estat: 'cobrat de menys' });
    d.cobraments.push(cob('2', '2026-05-02', 'c', ['cir', 50000, [{ partidaId: 'a:x', import: 50000 }]]));
    expect(mes(d, '2026-04', '2026-05-03', 'c')).toMatchObject({ falta: 0, estat: 'cobrat' });
  });

  it('cobrament endarrerit: ni el mateix dia que venç, sí l’endemà', () => {
    const d = base();
    d.activitats = [act('x', '2026-03-10', 'cir', 90000)];
    expect(mes(d, '2026-04', '2026-04-09', 'c').estat).toBe('pendent');
    expect(mes(d, '2026-04', '2026-04-10', 'c').estat).toBe('endarrerit');
    expect(deutes(calcula(d, '2026-04-09')).partides.filter((p) => p.pagadorId === 'c')).toEqual([]);
  });
});

describe('casos que podrien amagar un deute', () => {
  it('un cobrament pot cobrir diverses activitats', () => {
    const d = base();
    d.activitats = [act('x', '2026-03-10', 'cir', 90000), act('y', '2026-03-12', 'cir', 60000)];
    d.cobraments = [cob('1', '2026-05-20', 'c', ['cir', 150000, [{ partidaId: 'a:x', import: 90000 }, { partidaId: 'a:y', import: 60000 }]])];
    expect(mes(d, '2026-04', '2026-05-21', 'c')).toMatchObject({ cobrat: 150000, estat: 'cobrat' });
  });

  it('les guàrdies no surten endarrerides fins que acaba el mes següent', () => {
    const d = base();
    d.activitats = guardiesFebrer();
    const estat = (avui: string) => calcula(d, avui).partides.find((p) => p.esGrup)!.estat;
    expect(estat('2026-03-31')).toBe('pendent');
    expect(estat('2026-04-01')).toBe('endarrerit');
  });

  it('el que es cobra de més un mes no tapa el que falta en un altre', () => {
    const d = base();
    d.activitats = [act('1', '2026-02-03', 'lab', 50010), act('2', '2026-03-03', 'lab', 50010)];
    d.cobraments = [cob('a', '2026-03-31', 'h', [G, 10000]), cob('b', '2026-04-30', 'h', [G, 90000])];
    expect(mes(d, '2026-03', '2026-05-01').partides.find((p) => p.esGrup)).toMatchObject({ cobrat: 10000, estat: 'cobrat de menys' });
  });

  it('el que es cobra de més en una línia no tapa el que falta en una altra', () => {
    const d = base();
    d.cobraments = [cob('a', '2026-06-30', 'h', ['fix', 550050])];
    expect(mes(d, '2026-06', '2026-07-01')).toMatchObject({ diferencia: 0, falta: 250050, estat: 'endarrerit' });
  });

  it('un cobrament sense activitat queda visible, i no es perd si s’esborra l’activitat assignada', () => {
    const d = base();
    d.cobraments = [cob('1', '2026-03-20', 'c', ['cir', 40000, [{ partidaId: 'a:esborrada', import: 40000 }]])];
    expect(mes(d, '2026-03', '2026-03-21', 'c').senseApuntar).toMatchObject([{ import: 40000, nom: 'Cirurgia' }]);
  });

  it('sense termini configurat no hi ha mai endarreriment', () => {
    const d = base();
    d.activitats = [act('v', '2026-01-10', 'vis', 5000)];
    expect(mes(d, '2026-01', '2030-01-01', 's').estat).toBe('pendent');
  });

  it('els deutes sumen tots els mesos', () => {
    const d = base();
    d.cobraments = [cob('a', '2026-02-28', 'h', ['fix', 299999])];
    expect(deutes(calcula(d, '2026-03-15')).total).toBe(300000 + 1);
  });
});

describe('tarifes amb vigència', () => {
  it('fa servir la tarifa del dia de l’activitat', () => {
    const c = base().conceptes.find((x) => x.id === 'lab')!;
    c.tarifes.push({ des: '2027-01-01', import: 52000 });
    expect(importProposat(c, '2026-12-31', 2)).toBe(100020);
    expect(importProposat(c, '2027-01-01', 2)).toBe(104000);
    expect(tarifaVigent(c, '2025-12-31')).toBeNull();
  });

  it('el fix segueix el canvi de tarifa i s’atura a l’últim mes actiu', () => {
    const d = base();
    const fix = d.conceptes[0]!;
    fix.tarifes.push({ des: '2026-03-01', import: 310000 });
    fix.fi = '2026-04';
    const mesos = calcula(d, '2026-05-15').partides.filter((p) => p.clau === 'fix').map((p) => p.esperat);
    expect(mesos).toEqual([300000, 300000, 310000, 310000]);
  });
});

describe('hipòtesis', () => {
  const peces = [
    { nom: 'Laborable', unitari: 50010, apuntades: 2 },
    { nom: 'Festiva', unitari: 80020, apuntades: 1 },
    { nom: 'Localitzable', unitari: 30030, apuntades: 1 },
  ];
  it('distingeix una tarifa equivocada d’una guàrdia que falta encara que s’assemblin', () => {
    // Festiva − Laborable = 300,10 €; Localitzable = 300,30 €.
    expect(textHipotesi(buscaHipotesis(peces, 30010)[0]!)).toBe('apuntat 1 × Festiva, però pagat com a 1 × Laborable');
    expect(textHipotesi(buscaHipotesis(peces, 30030)[0]!)).toBe("no t'han pagat 1 × Localitzable");
  });
  it('detecta guàrdies pagades i no apuntades', () => {
    expect(textHipotesi(buscaHipotesis(peces, -50010)[0]!)).toBe("t'han pagat 1 × Laborable que no tens apuntat");
  });
  it('no diu res si cap combinació quadra al cèntim', () => {
    expect(buscaHipotesis(peces, 12345)).toEqual([]);
    expect(buscaHipotesis(peces, 0)).toEqual([]);
  });
  it('no proposa que faltin més guàrdies de les apuntades', () => {
    expect(buscaHipotesis(peces, 3 * 80020).every((h) => h.falten.every((f) => f.n <= 2))).toBe(true);
  });
});
