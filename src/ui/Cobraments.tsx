import { useMemo, useState } from 'react';
import { calcula, clauDe, falta, nomClau } from '../domini/calcul';
import type { Partida } from '../domini/calcul';
import { alMes, dataCurta, diaDelMes, mesDe, sumaMesos, titolMes } from '../domini/dates';
import { formatImport, llegeixImport } from '../domini/imports';
import type { Cobrament, Dades, LiniaCobrament, Pagador } from '../domini/tipus';
import type { Pestanya } from './App';
import { LlegeixNomina } from './Nomina';
import { Camp, Full, Icona, Import, Opcions, nouId, posa } from './comu';
import type { Context } from './comu';

const total = (c: Cobrament) => c.linies.reduce((a, l) => a + l.brut, 0);
const text = (c: number) => formatImport(c, { euro: false });

export function Cobraments({ ctx, ves }: { ctx: Context; ves: (p: Pestanya) => void }) {
  const { dades } = ctx;
  const [obert, setObert] = useState<Cobrament | 'nou' | null>(null);
  const pagables = dades.pagadors.filter((p) => dades.conceptes.some((c) => c.pagadorId === p.id));
  if (!pagables.length) {
    return (
      <section className="buit">
        <h1>Cobraments</h1>
        <p>Abans d'apuntar què has cobrat, cal un pagador amb algun concepte.</p>
        <button type="button" className="principal" onClick={() => ves('configuracio')}>Configura'l</button>
      </section>
    );
  }
  const llista = [...dades.cobraments].reverse().sort((a, b) => b.data.localeCompare(a.data));
  return (
    <>
      <h1>Què has cobrat?</h1>
      <LlegeixNomina ctx={ctx} />
      <button type="button" className="secundari" onClick={() => setObert('nou')}><Icona nom="apuntar" />Apunta un cobrament a mà</button>
      <section className="llista">
        <ul>
          {llista.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => setObert(c)}>
                <span>
                  {dades.pagadors.find((p) => p.id === c.pagadorId)?.nom}
                  <small>{dataCurta(c.data)} · {c.linies.map((l) => nomClau(dades, l.clau)).join(', ')}</small>
                </span>
                <b>{formatImport(total(c))}</b>
              </button>
            </li>
          ))}
        </ul>
        {!llista.length && <p className="res">Encara no has apuntat cap cobrament.</p>}
      </section>
      {obert && (
        <Full titol={obert === 'nou' ? 'Nou cobrament' : 'Edita el cobrament'} tanca={() => setObert(null)}>
          <Formulari key={obert === 'nou' ? 'nou' : obert.id} ctx={ctx} pagadors={pagables} original={obert === 'nou' ? undefined : obert} fet={() => setObert(null)} />
        </Full>
      )}
    </>
  );
}

/** La nòmina porta data de final de mes: si la del mes passat encara no quadra, es proposa aquella. */
const dataInicial = (d: Dades, p: Pagador, avui: string) => {
  const passat = sumaMesos(mesDe(avui), -1);
  const falten = calcula(d, avui).partides.some((x) => x.pagadorId === p.id && x.mesCobrament === passat && falta(x) > 0);
  return p.tipus === 'nomina' && falten ? diaDelMes(passat, null) : avui;
};

function Formulari({ ctx, pagadors, original, fet }: { ctx: Context; pagadors: Pagador[]; original?: Cobrament; fet: () => void }) {
  const { dades, avui, muta } = ctx;
  const [pagadorId, setPagadorId] = useState(original?.pagadorId ?? pagadors[0]!.id);
  const pagador = pagadors.find((p) => p.id === pagadorId)!;
  const [data, setData] = useState(original?.data ?? dataInicial(dades, pagador, avui));
  const [net, setNet] = useState(original?.net === undefined ? '' : text(original.net));
  /** Imports escrits, per partida. */
  const [valors, setValors] = useState<Record<string, string>>(() =>
    Object.fromEntries(original?.linies.flatMap((l) => l.assignacions.map((a) => [a.partidaId, text(a.import)])) ?? []),
  );
  /** Línies que no surten de cap partida. */
  const [extres, setExtres] = useState<{ clau: string; valor: string }[]>(() =>
    original?.linies.flatMap((l) => {
      const resta = l.brut - l.assignacions.reduce((a, b) => a + b.import, 0);
      return resta > 0 ? [{ clau: l.clau, valor: text(resta) }] : [];
    }) ?? [],
  );
  const [desant, setDesant] = useState(false);

  const mes = mesDe(data);
  // Què queda per cobrar sense comptar aquest mateix cobrament.
  const partides = useMemo(() => {
    const sense = { ...dades, cobraments: dades.cobraments.filter((c) => c.id !== original?.id) };
    return calcula(sense, avui, mes > mesDe(avui) ? mes : undefined).partides.filter((p) => p.pagadorId === pagadorId);
  }, [dades, original, avui, mes, pagadorId]);
  const visibles = partides.filter((p) => valors[p.id] || (falta(p) > 0 && p.mesActivitat <= mes && (pagador.tipus !== 'nomina' || p.mesCobrament <= mes)));
  const ara = visibles.filter((p) => p.mesCobrament === mes);
  const altres = visibles.filter((p) => p.mesCobrament !== mes);
  const claus = [...new Map(dades.conceptes.filter((c) => c.pagadorId === pagadorId).map((c) => [clauDe(c), c.grup ?? c.nom]))];

  const escrits = [
    ...partides.flatMap((p) => (valors[p.id] ? [{ clau: p.clau, valor: valors[p.id]!, partidaId: p.id as string | null }] : [])),
    ...extres.filter((x) => x.valor).map((x) => ({ ...x, partidaId: null })),
  ].map((x) => ({ ...x, brut: llegeixImport(x.valor) }));
  const suma = escrits.reduce((a, x) => a + (x.brut ?? 0), 0);
  const netCents = net ? llegeixImport(net) : undefined;
  const malament = escrits.some((x) => x.brut === null) || netCents === null;
  const valid = !malament && suma > 0 && data <= avui;

  const desa = async () => {
    if (!valid || desant) return;
    setDesant(true);
    const linies = new Map<string, LiniaCobrament>();
    for (const x of escrits) {
      if (!x.brut) continue;
      const l = linies.get(x.clau) ?? { clau: x.clau, brut: 0, assignacions: [] };
      l.brut += x.brut;
      if (x.partidaId) l.assignacions.push({ partidaId: x.partidaId, import: x.brut });
      linies.set(x.clau, l);
    }
    const c: Cobrament = {
      id: original?.id ?? nouId(), data, pagadorId, linies: [...linies.values()],
      ...(netCents === undefined || netCents === null ? {} : { net: netCents }), ...(original?.nomina ? { nomina: original.nomina } : {}), ...(original?.exemple ? { exemple: true as const } : {}),
    };
    const ok = await muta((d) => ({ ...d, cobraments: posa(d.cobraments, c) }), `Cobrament de ${formatImport(suma)} desat`);
    setDesant(false);
    if (ok) fet();
  };

  const fila = (p: Partida) => (
    <li key={p.id} className="fila">
      <span>{p.nom}<small>{p.activitats.length && !p.esGrup ? `fet el ${dataCurta(p.activitats[0]!.data)}` : p.esGrup ? `fetes ${alMes(titolMes(p.mesActivitat))}` : titolMes(p.mesCobrament)}</small></span>
      <Import etiqueta={`Brut cobrat, ${p.nom}, ${titolMes(p.mesActivitat)}`} valor={valors[p.id] ?? ''} canvia={(v) => setValors({ ...valors, [p.id]: v })} />
      <button type="button" className="quadra" onClick={() => setValors({ ...valors, [p.id]: text(falta(p)) })} disabled={falta(p) === 0}>
        {formatImport(falta(p))}
      </button>
    </li>
  );

  return (
    <form className="formulari" onSubmit={(e) => { e.preventDefault(); void desa(); }}>
      {pagadors.length > 1 && <Opcions nom="Pagador" valor={pagadorId} opcions={pagadors.map((p) => [p.id, p.nom] as const)} bloquejat={!!original}
        canvia={(id) => { setPagadorId(id); setData(dataInicial(dades, pagadors.find((p) => p.id === id)!, avui)); setValors({}); setExtres([]); setNet(''); }} />}
      <Camp nom="Data de cobrament">{(id) => <input id={id} type="date" value={data} max={avui} onChange={(e) => e.target.value && setData(e.target.value)} />}</Camp>
      {visibles.length > 0 && <p className="ajuda">Si l'import del botó és el mateix que hi ha a la nòmina, toca'l. Si no, escriu el de la nòmina.</p>}
      {!visibles.length && <p className="ajuda">No hi ha res previst fins a aquesta data. Si has cobrat alguna cosa, afegeix-la aquí sota.</p>}
      {ara.length > 0 && <><h3>Toca cobrar {alMes(titolMes(mes))}</h3><ul className="files">{ara.map(fila)}</ul></>}
      {altres.length > 0 && <><h3>Altres mesos sense cobrar</h3><ul className="files">{altres.map(fila)}</ul></>}
      {extres.length > 0 && <h3>Altres conceptes</h3>}
      <ul className="files">
        {extres.map((x, i) => (
          <li key={i} className="fila">
            <select aria-label="Concepte cobrat" value={x.clau} onChange={(e) => setExtres(extres.map((y, k) => (k === i ? { ...y, clau: e.target.value } : y)))}>
              {claus.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
            <Import etiqueta="Brut cobrat" valor={x.valor} canvia={(v) => setExtres(extres.map((y, k) => (k === i ? { ...y, valor: v } : y)))} />
            <button type="button" className="rodo" aria-label="Treu la línia" onClick={() => setExtres(extres.filter((_, k) => k !== i))}><Icona nom="tanca" /></button>
          </li>
        ))}
      </ul>
      <details className="mes-opcions" open={!visibles.length || net !== '' || undefined}>
      <summary>Més opcions</summary>
      {pagador.tipus === 'nomina' && <p className="ajuda">Escriu sempre el brut de la columna «Totals», abans de la reducció del 5%.</p>}
      <button type="button" className="secundari" onClick={() => setExtres([...extres, { clau: claus[0]![0], valor: '' }])}>Afegeix un altre concepte</button>
      <Camp nom="Net rebut (opcional)" ajuda="Només es desa. No es compara mai.">{(id) => <Import id={id} valor={net} canvia={setNet} placeholder="" />}</Camp>
      </details>
      {malament && <p className="avis">Hi ha un import que no entenc. Escriu-lo així: 123,45</p>}
      {data > avui && <p className="avis">La data no pot ser futura.</p>}
      <button className="principal" disabled={!valid || desant}>Desa {suma > 0 && formatImport(suma)}</button>
      {original && (
        <button type="button" className="perill" onClick={() => void muta((d) => ({ ...d, cobraments: d.cobraments.filter((c) => c.id !== original.id) }), 'Cobrament esborrat').then((ok) => ok && fet())}>
          Esborra
        </button>
      )}
    </form>
  );
}
