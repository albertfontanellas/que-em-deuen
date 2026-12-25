import { useRef, useState } from 'react';
import { aCsv } from '../dades/csv';
import { afegeixExemple, teExemple, treuExemple } from '../dades/exemple';
import type { Estat } from '../dades/magatzem';
import { inicial } from '../dades/magatzem';
import { llegeixJson, semblaDadaPersonal } from '../dades/valida';
import { clauDe } from '../domini/calcul';
import { alMes, dataCurta, mesDe, nomMes, sumaMesos, titolMes } from '../domini/dates';
import { formatImport, llegeixImport } from '../domini/imports';
import type { Concepte, Dades, Pagador, Tarifa, Termini, TipusConcepte } from '../domini/tipus';
import { Camp, Full, Icona, Import, Opcions, nouId, posa } from './comu';
import type { Context } from './comu';
import { entrega } from './entrega';

const TIPUS_PAGADOR = [['nomina', 'Nòmina'], ['autonom', 'Autònom'], ['lloguer', 'Lloguer']] as const;
const TIPUS_CONCEPTE = [['fix', 'Fix mensual'], ['doble', 'Paga doble'], ['unitat', 'Per unitat'], ['lliure', 'Import lliure']] as const;
const AJUDA: Record<TipusConcepte, string> = {
  fix: "S'espera cada mes, des de la data de la primera tarifa.",
  doble: "S'espera només els mesos que marquis.",
  unitat: "Té un preu per unitat, com una guàrdia. S'espera quan l'apuntes.",
  lliure: "Escrius l'import cada vegada. S'espera quan l'apuntes.",
};

export function textTermini(t: Termini | null): string {
  if (!t) return 'termini per configurar';
  if (t.tipus === 'dies') return `${t.dies} dies després`;
  const quan = t.mesos === 0 ? 'del mateix mes' : t.mesos === 1 ? 'del mes següent' : `al cap de ${t.mesos} mesos`;
  return `fins ${t.dia === null ? "a l'últim dia" : `al dia ${t.dia}`} ${quan}`;
}

export function Configuracio({ ctx, estat, desa, mostra }: {
  ctx: Context; estat: Estat; desa: (f: (e: Estat) => Estat) => Promise<boolean>; mostra: (t: string) => void;
}) {
  const { dades, avui, muta } = ctx;
  const [pagador, setPagador] = useState<Pagador | 'nou' | null>(null);
  const [concepte, setConcepte] = useState<Concepte | { pagadorId: string } | null>(null);
  const [importar, setImportar] = useState<Dades | null>(null);
  const [error, setError] = useState('');
  const [esborrar, setEsborrar] = useState(false);
  const fitxer = useRef<HTMLInputElement>(null);

  const exporta = async (que: 'json' | 'csv') => {
    const json = que === 'json';
    const ok = await entrega(`que-em-deuen-${avui}.${que}`, json ? JSON.stringify(dades, null, 2) : aCsv(dades), json ? 'application/json' : 'text/csv');
    if (ok && json) await desa((e) => ({ ...e, ultimaCopia: avui }));
  };
  const obreFitxer = async (f: File | undefined) => {
    setError('');
    if (!f) return;
    try {
      setImportar(llegeixJson(await f.text()));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No s'ha pogut llegir el fitxer.");
    }
    if (fitxer.current) fitxer.current.value = '';
  };

  return (
    <>
      <h1>Configuració</h1>
      {dades.pagadors.map((p) => (
        <article key={p.id} className="targeta">
          <header>
            <h3>{p.nom}<small>{TIPUS_PAGADOR.find(([t]) => t === p.tipus)![1]} · {textTermini(p.termini)}</small></h3>
            <button type="button" className="enllac" onClick={() => setPagador(p)}>Edita</button>
          </header>
          <ul className="accions">
            {dades.conceptes.filter((c) => c.pagadorId === p.id).map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setConcepte(c)}>
                  <span>{c.nom}<small>{[c.grup, TIPUS_CONCEPTE.find(([t]) => t === c.tipus)![1], c.termini && textTermini(c.termini), c.fi && `fins ${alMes(titolMes(c.fi))}`].filter(Boolean).join(' · ')}</small></span>
                  <b>{c.tarifes.length ? formatImport([...c.tarifes].sort((a, b) => a.des.localeCompare(b.des)).at(-1)!.import) : c.tipus === 'lliure' ? '' : 'per configurar'}</b>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="secundari" onClick={() => setConcepte({ pagadorId: p.id })}>Afegeix un concepte</button>
        </article>
      ))}
      <button type="button" className="principal" onClick={() => setPagador('nou')}><Icona nom="apuntar" />Nou pagador</button>

      <section className="dades">
        <h2>Les teves dades</h2>
        <p className="ajuda">Només són en aquest dispositiu. Si esborres l'app, es perden. {estat.ultimaCopia ? `Última còpia: ${dataCurta(estat.ultimaCopia)}.` : 'Encara no has fet cap còpia.'}</p>
        <button type="button" className="secundari" onClick={() => void exporta('json')}>Exporta una còpia (JSON)</button>
        <button type="button" className="secundari" onClick={() => void exporta('csv')}>Exporta per a full de càlcul (CSV)</button>
        <button type="button" className="secundari" onClick={() => fitxer.current?.click()}>Importa una còpia (JSON)</button>
        <input ref={fitxer} type="file" accept=".json,application/json" hidden aria-label="Fitxer JSON" onChange={(e) => void obreFitxer(e.target.files?.[0])} />
        {error && <p className="avis" role="alert">{error} No s'ha canviat res.</p>}
        {estat.anterior && (
          <button type="button" className="secundari" onClick={() => void desa((e) => ({ ...e, dades: e.anterior ?? e.dades, anterior: null })).then((ok) => ok && mostra('Tornes a tenir les dades anteriors'))}>
            Desfés l'última importació
          </button>
        )}
        {teExemple(dades)
          ? <button type="button" className="perill" onClick={() => void muta(treuExemple, "Dades d'exemple esborrades")}>Esborra les dades d'exemple</button>
          : <button type="button" className="secundari" onClick={() => void muta((d) => afegeixExemple(d, avui), "Dades d'exemple carregades")}>Prova amb dades d'exemple</button>}
        <button type="button" className="perill" onClick={() => setEsborrar(true)}>Esborra-ho tot i comença de zero</button>
      </section>
      {esborrar && (
        <Full titol="Esborrar-ho tot?" tanca={() => setEsborrar(false)}>
          <div className="formulari">
            <p>S'esborraran els pagadors, els preus, {dades.activitats.length} activitats i {dades.cobraments.length} cobraments d'aquest dispositiu. No es pot desfer.</p>
            <button type="button" className="principal destructiu" onClick={() => void desa(inicial).then((ok) => { if (ok) { setEsborrar(false); mostra('Tot esborrat'); } })}>Esborra-ho tot</button>
            <button type="button" className="secundari" onClick={() => setEsborrar(false)}>Cancel·la</button>
          </div>
        </Full>
      )}

      {pagador && <Full titol={pagador === 'nou' ? 'Nou pagador' : 'Edita el pagador'} tanca={() => setPagador(null)}><EditaPagador ctx={ctx} original={pagador === 'nou' ? undefined : pagador} fet={() => setPagador(null)} /></Full>}
      {concepte && <Full titol={'id' in concepte ? 'Edita el concepte' : 'Nou concepte'} tanca={() => setConcepte(null)}><EditaConcepte ctx={ctx} pagadorId={concepte.pagadorId} original={'id' in concepte ? concepte : undefined} fet={() => setConcepte(null)} /></Full>}
      {importar && (
        <Full titol="Importar aquesta còpia?" tanca={() => setImportar(null)}>
          <div className="formulari">
            <p>La còpia té {importar.pagadors.length} pagadors, {importar.conceptes.length} conceptes, {importar.activitats.length} activitats i {importar.cobraments.length} cobraments.</p>
            <p>Substituirà tot el que hi ha ara: {dades.activitats.length} activitats i {dades.cobraments.length} cobraments. Ho podràs desfer des d'aquesta pantalla.</p>
            <button type="button" className="principal" onClick={() => void desa((e) => ({ ...e, dades: importar, anterior: e.dades })).then((ok) => { if (ok) { setImportar(null); mostra('Còpia importada'); } })}>Substitueix les dades</button>
            <button type="button" className="secundari" onClick={() => setImportar(null)}>Cancel·la</button>
          </div>
        </Full>
      )}
    </>
  );
}

type FormTermini = { mode: 'cap' | 'mes' | 'dies'; mesos: string; dia: string; dies: string };
const aForm = (t: Termini | null | undefined): FormTermini => ({
  mode: t?.tipus ?? 'cap', mesos: t?.tipus === 'mes' ? String(t.mesos) : '0',
  dia: t?.tipus === 'mes' && t.dia !== null ? String(t.dia) : '', dies: t?.tipus === 'dies' ? String(t.dies) : '30',
});
const enter = (t: string, min: number, max: number) => (/^\d+$/.test(t) && Number(t) >= min && Number(t) <= max ? Number(t) : null);
/** undefined = incomplet. */
function deForm(f: FormTermini): Termini | null | undefined {
  if (f.mode === 'cap') return null;
  if (f.mode === 'dies') {
    const dies = enter(f.dies, 0, 730);
    return dies === null ? undefined : { tipus: 'dies', dies };
  }
  const dia = f.dia === '' ? null : enter(f.dia, 1, 31);
  return f.dia !== '' && dia === null ? undefined : { tipus: 'mes', mesos: Number(f.mesos), dia };
}

function CampTermini({ f, canvia, cap }: { f: FormTermini; canvia: (f: FormTermini) => void; cap: string }) {
  return (
    <div className="camp">
      <span className="nom">Termini de cobrament</span>
      <Opcions nom="Termini de cobrament" valor={f.mode} canvia={(mode) => canvia({ ...f, mode })} opcions={[['cap', cap], ['mes', 'Un dia del mes'], ['dies', 'Dies després']] as const} />
      {f.mode === 'dies' && <Camp nom="Dies des de l'activitat">{(id) => <input id={id} inputMode="numeric" value={f.dies} onChange={(e) => canvia({ ...f, dies: e.target.value })} />}</Camp>}
      {f.mode === 'mes' && (
        <div className="parella">
          <Camp nom="Mes">{(id) => (
            <select id={id} value={f.mesos} onChange={(e) => canvia({ ...f, mesos: e.target.value })}>
              <option value="0">El mateix mes</option><option value="1">El mes següent</option>
              {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} mesos després</option>)}
            </select>
          )}</Camp>
          <Camp nom="Fins al dia">{(id) => <input id={id} inputMode="numeric" placeholder="últim" value={f.dia} onChange={(e) => canvia({ ...f, dia: e.target.value })} />}</Camp>
        </div>
      )}
    </div>
  );
}

const PERSONAL = 'Sembla un DNI, un NHC, un telèfon o un compte. No el desis aquí.';

function EditaPagador({ ctx, original, fet }: { ctx: Context; original?: Pagador; fet: () => void }) {
  const [nom, setNom] = useState(original?.nom ?? '');
  const [tipus, setTipus] = useState(original?.tipus ?? 'nomina');
  const [termini, setTermini] = useState(aForm(original?.termini));
  const t = deForm(termini);
  const personal = semblaDadaPersonal(nom);
  const enUs = !!original && ctx.dades.conceptes.some((c) => c.pagadorId === original.id);
  const desa = async () => {
    if (!nom.trim() || personal || t === undefined) return;
    const p: Pagador = { ...original, id: original?.id ?? nouId(), nom: nom.trim(), tipus, termini: t };
    if (await ctx.muta((d) => ({ ...d, pagadors: posa(d.pagadors, p) }), 'Pagador desat')) fet();
  };
  return (
    <form className="formulari" onSubmit={(e) => { e.preventDefault(); void desa(); }}>
      <Camp nom="Nom">{(id) => <input id={id} value={nom} maxLength={80} autoComplete="off" onChange={(e) => setNom(e.target.value)} />}</Camp>
      {personal && <p className="avis">{PERSONAL}</p>}
      <Opcions nom="Tipus" valor={tipus} opcions={TIPUS_PAGADOR} canvia={setTipus} />
      <CampTermini f={termini} canvia={setTermini} cap="Encara no ho sé" />
      <button className="principal" disabled={!nom.trim() || personal || t === undefined}>Desa</button>
      {original && (enUs
        ? <p className="ajuda">Per esborrar-lo, primer esborra els seus conceptes.</p>
        : <button type="button" className="perill" onClick={() => void ctx.muta((d) => ({ ...d, pagadors: d.pagadors.filter((p) => p.id !== original.id) }), 'Pagador esborrat').then((ok) => ok && fet())}>Esborra</button>)}
    </form>
  );
}

function EditaConcepte({ ctx, pagadorId, original, fet }: { ctx: Context; pagadorId: string; original?: Concepte; fet: () => void }) {
  const { dades, avui, muta } = ctx;
  const [nom, setNom] = useState(original?.nom ?? '');
  const [tipus, setTipus] = useState<TipusConcepte>(original?.tipus ?? 'unitat');
  const [grup, setGrup] = useState(original?.grup ?? '');
  const [mesos, setMesos] = useState(original?.mesos ?? []);
  const [termini, setTermini] = useState(aForm(original?.termini));
  const [fi, setFi] = useState(original?.fi ?? '');
  const novaTarifa = () => ({ des: `${mesDe(avui)}-01`, valor: '', revisar: undefined as string | undefined });
  const [tarifes, setTarifes] = useState(original
    ? original.tarifes.map((t) => ({ des: t.des, valor: formatImport(t.import, { euro: false }), revisar: t.revisar }))
    : [novaTarifa()]);

  // Amb moviments, canviar el tipus o el grup deixaria cobraments sense concepte.
  const enUs = !!original && (dades.activitats.some((a) => a.concepteId === original.id) || dades.cobraments.some((c) => c.linies.some((l) => l.clau === clauDe(original))));
  const personal = semblaDadaPersonal(nom) || semblaDadaPersonal(grup);
  const plenes = tipus === 'lliure' ? [] : tarifes.filter((t) => t.valor.trim());
  const llegides = plenes.map((t) => ({ ...t, import: llegeixImport(t.valor) }));
  const repetida = new Set(plenes.map((t) => t.des)).size !== plenes.length;
  const t = deForm(termini);
  const valid = nom.trim() && !personal && t !== undefined && !repetida && llegides.every((x) => x.import !== null && x.des) && (tipus !== 'doble' || mesos.length);

  const desa = async () => {
    if (!valid) return;
    const c: Concepte = {
      id: original?.id ?? nouId(), pagadorId, nom: nom.trim(), tipus,
      tarifes: llegides.map((x): Tarifa => {
        const revisar = x.revisar ?? (tipus === 'unitat' ? `${Number(x.des.slice(0, 4)) + 1}-01-01` : undefined);
        return { des: x.des, import: x.import!, ...(revisar ? { revisar } : {}) };
      }),
      ...(grup.trim() ? { grup: grup.trim() } : {}), ...(tipus === 'doble' ? { mesos: [...mesos].sort((a, b) => a - b) } : {}),
      ...(original?.codis ? { codis: original.codis } : {}), ...(t ? { termini: t } : {}), ...(fi ? { fi } : {}), ...(original?.exemple ? { exemple: true as const } : {}),
    };
    if (await muta((d) => ({ ...d, conceptes: posa(d.conceptes, c) }), 'Concepte desat')) fet();
  };
  const canviaTarifa = (i: number, x: Partial<(typeof tarifes)[number]>) => setTarifes(tarifes.map((y, k) => (k === i ? { ...y, ...x } : y)));
  const finals = Array.from({ length: 37 }, (_, i) => sumaMesos(mesDe(avui), i - 24));
  if (fi && !finals.includes(fi)) finals.unshift(fi);

  return (
    <form className="formulari" onSubmit={(e) => { e.preventDefault(); void desa(); }}>
      <Camp nom="Nom" ajuda="No hi posis noms de pacients.">{(id) => <input id={id} value={nom} maxLength={80} autoComplete="off" onChange={(e) => setNom(e.target.value)} />}</Camp>
      <div className="camp">
        <Opcions nom="Tipus de concepte" valor={tipus} opcions={TIPUS_CONCEPTE} canvia={setTipus} bloquejat={enUs} />
        <p className="ajuda">{AJUDA[tipus]}</p>
      </div>
      {tipus === 'doble' && (
        <div className="graella" role="group" aria-label="Mesos de la paga doble">
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <button key={m} type="button" aria-label={nomMes(m)} aria-pressed={mesos.includes(m)} onClick={() => setMesos(mesos.includes(m) ? mesos.filter((x) => x !== m) : [...mesos, m])}>{nomMes(m).slice(0, 4)}</button>
          ))}
        </div>
      )}
      {tipus !== 'lliure' && (
        <div className="camp">
          <span className="nom">{tipus === 'unitat' ? 'Preu brut per unitat' : 'Import brut'}</span>
          {tarifes.map((x, i) => (
            <div key={i} className="tarifa">
              <input type="date" aria-label="Vigent des de" value={x.des} onChange={(e) => canviaTarifa(i, { des: e.target.value, revisar: undefined })} />
              <Import etiqueta="Import de la tarifa" valor={x.valor} canvia={(valor) => canviaTarifa(i, { valor })} />
              <button type="button" className="rodo" aria-label="Treu la tarifa" onClick={() => setTarifes(tarifes.filter((_, k) => k !== i))}><Icona nom="tanca" /></button>
            </div>
          ))}
          <p className="ajuda">Si el preu canvia, afegeix una tarifa nova amb la seva data. El que ja has apuntat no canvia.</p>
          {repetida && <p className="avis">Hi ha dues tarifes amb la mateixa data.</p>}
          <button type="button" className="secundari" onClick={() => setTarifes([...tarifes, novaTarifa()])}>Afegeix una tarifa</button>
        </div>
      )}
      <Camp nom="Grup (opcional)" ajuda={enUs ? 'Ja hi ha moviments: el tipus i el grup no es poden canviar.' : 'Per a conceptes que et paguen sumats en una sola línia, com «400 Guàrdies».'}>
        {(id) => <input id={id} value={grup} maxLength={80} autoComplete="off" disabled={enUs} onChange={(e) => setGrup(e.target.value)} />}
      </Camp>
      <CampTermini f={termini} canvia={setTermini} cap="El del pagador" />
      <Camp nom="Fins quan és actiu">{(id) => (
        <select id={id} value={fi} onChange={(e) => setFi(e.target.value)}>
          <option value="">Sense data de fi</option>
          {finals.map((m) => <option key={m} value={m}>{titolMes(m)}</option>)}
        </select>
      )}</Camp>
      {personal && <p className="avis">{PERSONAL}</p>}
      <button className="principal" disabled={!valid}>Desa</button>
      {original && (enUs
        ? <p className="ajuda">Té activitat o cobraments apuntats: no es pot esborrar, però li pots posar una data de fi.</p>
        : <button type="button" className="perill" onClick={() => void muta((d) => ({ ...d, conceptes: d.conceptes.filter((c) => c.id !== original.id) }), 'Concepte esborrat').then((ok) => ok && fet())}>Esborra</button>)}
    </form>
  );
}
