import { useState } from 'react';
import { calRevisar, importProposat, tarifaVigent } from '../domini/calcul';
import { dataCurta, mesDe, sumaDies, titolMes } from '../domini/dates';
import { formatImport, llegeixImport } from '../domini/imports';
import type { Activitat, Concepte } from '../domini/tipus';
import type { Pestanya } from './App';
import { Camp, Full, Icona, Import, nouId, posa } from './comu';
import type { Context } from './comu';

const text = (c: number | null) => (c === null ? '' : formatImport(c, { euro: false }));

export function Apuntar({ ctx, ves }: { ctx: Context; ves: (p: Pestanya) => void }) {
  const { dades } = ctx;
  const [edita, setEdita] = useState<Activitat | null>(null);
  const conceptes = dades.conceptes.filter((c) => c.tipus === 'unitat' || c.tipus === 'lliure');
  if (!conceptes.length) {
    return (
      <section className="buit">
        <h1>Apuntar activitat</h1>
        <p>Encara no hi ha cap concepte per apuntar, com ara una guàrdia o una visita.</p>
        <button type="button" className="principal" onClick={() => ves('configuracio')}>Crea'n un</button>
      </section>
    );
  }
  const nom = new Map(dades.conceptes.map((c) => [c.id, c.nom]));
  const activitats = [...dades.activitats].reverse().sort((a, b) => b.data.localeCompare(a.data));
  const mesos = [...new Set(activitats.map((a) => mesDe(a.data)))];
  return (
    <>
      <h1>Què has fet?</h1>
      <Formulari ctx={ctx} />
      {mesos.map((m) => (
        <section key={m} className="llista">
          <h2>{titolMes(m)}</h2>
          <ul>
            {activitats.filter((a) => mesDe(a.data) === m).map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => setEdita(a)}>
                  <span>{nom.get(a.concepteId)}{a.quantitat > 1 && ` × ${a.quantitat}`}<small>{dataCurta(a.data)}</small></span>
                  <b>{formatImport(a.import)}</b>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {edita && (
        <Full titol="Edita l'activitat" tanca={() => setEdita(null)}>
          <Formulari key={edita.id} ctx={ctx} original={edita} fet={() => setEdita(null)} />
        </Full>
      )}
    </>
  );
}

function Formulari({ ctx, original, fet }: { ctx: Context; original?: Activitat; fet?: () => void }) {
  const { dades, avui, muta } = ctx;
  const [data, setData] = useState(original?.data ?? avui);
  const [concepteId, setConcepteId] = useState(original?.concepteId ?? '');
  const [quantitat, setQuantitat] = useState(original?.quantitat ?? 1);
  const [imp, setImp] = useState(original ? text(original.import) : '');
  const [aMa, setAMa] = useState(!!original);
  const [desant, setDesant] = useState(false);

  // Els que fas servir més sovint, primer.
  const us = new Map<string, number>();
  dades.activitats.slice(-40).forEach((a) => us.set(a.concepteId, (us.get(a.concepteId) ?? 0) + 1));
  const conceptes = dades.conceptes
    .filter((c) => (c.tipus === 'unitat' || c.tipus === 'lliure') && (!c.fi || c.fi >= mesDe(data) || c.id === original?.concepteId))
    .sort((a, b) => (us.get(b.id) ?? 0) - (us.get(a.id) ?? 0));
  const concepte = conceptes.find((c) => c.id === concepteId);

  const proposa = (c: Concepte | undefined, d: string, q: number, forca = false) => {
    if (c && (forca || !aMa)) setImp(text(importProposat(c, d, q)));
  };
  const tria = (c: Concepte) => {
    const q = c.tipus === 'lliure' ? 1 : quantitat;
    setConcepteId(c.id);
    setQuantitat(q);
    setAMa(false);
    proposa(c, data, q, true);
  };
  const posaData = (d: string) => { if (d) { setData(d); proposa(concepte, d, quantitat); } };
  const posaQuantitat = (q: number) => { setQuantitat(q); proposa(concepte, data, q); };

  const cents = llegeixImport(imp);
  const tarifa = concepte ? tarifaVigent(concepte, data) : null;
  const valid = concepte && cents !== null && cents > 0 && data <= avui;
  const desa = async () => {
    if (!valid || desant) return;
    setDesant(true);
    const a: Activitat = { ...original, id: original?.id ?? nouId(), data, concepteId, quantitat, import: cents };
    const ok = await muta((d) => ({ ...d, activitats: posa(d.activitats, a) }), `${concepte.nom}: ${formatImport(cents)}`);
    setDesant(false);
    if (!ok) return;
    if (fet) return fet();
    setConcepteId('');
    setQuantitat(1);
    setImp('');
    setAMa(false);
  };

  const ahir = sumaDies(avui, -1);
  return (
    <form className="formulari" onSubmit={(e) => { e.preventDefault(); void desa(); }}>
      <div className="dates">
        <button type="button" aria-pressed={data === avui} onClick={() => posaData(avui)}>Avui</button>
        <button type="button" aria-pressed={data === ahir} onClick={() => posaData(ahir)}>Ahir</button>
        <input type="date" aria-label="Data de l'activitat" value={data} max={avui} onChange={(e) => posaData(e.target.value)} />
      </div>
      <div className="conceptes" role="group" aria-label="Concepte">
        {conceptes.map((c) => (
          <button key={c.id} type="button" aria-pressed={c.id === concepteId} onClick={() => tria(c)}>
            {c.nom}{dades.pagadors.length > 1 && <small>{dades.pagadors.find((p) => p.id === c.pagadorId)?.nom}</small>}
          </button>
        ))}
      </div>
      {concepte && (
        <>
          <div className="parella">
            {concepte.tipus === 'unitat' && (
              <div className="camp">
                <span className="nom">Quantitat</span>
                <div className="pas">
                  <button type="button" aria-label="Una menys" disabled={quantitat <= 1} onClick={() => posaQuantitat(quantitat - 1)}>−</button>
                  <output aria-live="polite">{quantitat}</output>
                  <button type="button" aria-label="Una més" disabled={quantitat >= 999} onClick={() => posaQuantitat(quantitat + 1)}>+</button>
                </div>
              </div>
            )}
            <Camp nom="Import brut total">{(id) => <Import id={id} valor={imp} canvia={(v) => { setImp(v); setAMa(true); }} />}</Camp>
          </div>
          {aMa && tarifa && cents !== tarifa.import * quantitat && (
            <button type="button" className="enllac" onClick={() => { setAMa(false); proposa(concepte, data, quantitat, true); }}>
              Torna a la tarifa: {formatImport(tarifa.import * quantitat)}
            </button>
          )}
          {concepte.tipus === 'unitat' && !tarifa && <p className="ajuda">No hi ha cap tarifa vigent en aquesta data. Escriu l'import.</p>}
          {calRevisar(tarifa, data) && <p className="avis">Aquesta tarifa és del {dataCurta(tarifa!.des)}. Revisa si ha canviat.</p>}
          {data > avui && <p className="avis">La data no pot ser futura.</p>}
          {imp !== '' && cents === null && <p className="avis">No entenc aquest import. Escriu-lo així: 123,45</p>}
          <button className="principal" disabled={!valid || desant}><Icona nom="cobrat" />{original ? 'Desa els canvis' : 'Apunta'}</button>
        </>
      )}
      {original && (
        <button type="button" className="perill" onClick={() => void muta((d) => ({ ...d, activitats: d.activitats.filter((a) => a.id !== original.id) }), 'Activitat esborrada').then((ok) => ok && fet?.())}>
          Esborra
        </button>
      )}
    </form>
  );
}
