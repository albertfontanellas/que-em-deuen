import { useMemo, useRef, useState } from 'react';
import { ErrorNomina, analitza, ambCobrament } from '../domini/nomina';
import type { Nomina } from '../domini/nomina';
import { titolMes } from '../domini/dates';
import { formatImport } from '../domini/imports';
import { Full, Icona, Opcions, nouId } from './comu';
import type { Context } from './comu';

/** Botó per triar el PDF i pantalla amb la resposta. */
export function LlegeixNomina({ ctx }: { ctx: Context }) {
  const [nomina, setNomina] = useState<Nomina | null>(null);
  const [error, setError] = useState('');
  const [llegint, setLlegint] = useState(false);
  const fitxer = useRef<HTMLInputElement>(null);
  const pagadors = ctx.dades.pagadors.filter((p) => p.tipus === 'nomina');
  if (!pagadors.length) return null;

  const obre = async (f: File | undefined) => {
    if (!f) return;
    setError('');
    setLlegint(true);
    try {
      const { nominaDePdf } = await import('../dades/pdf');
      setNomina(await nominaDePdf(f));
    } catch (e) {
      setError(e instanceof ErrorNomina ? e.message : "No s'ha pogut llegir la nòmina. Torna-ho a provar.");
    }
    setLlegint(false);
    if (fitxer.current) fitxer.current.value = '';
  };
  return (
    <>
      <button type="button" className="principal" disabled={llegint} onClick={() => fitxer.current?.click()}>
        <Icona nom="cobraments" />{llegint ? 'Llegint…' : 'Comprova una nòmina (PDF)'}
      </button>
      <input ref={fitxer} type="file" accept="application/pdf,.pdf" hidden aria-label="PDF de la nòmina" onChange={(e) => void obre(e.target.files?.[0])} />
      {error && <p className="avis" role="alert">{error}</p>}
      {nomina && (
        <Full titol={`Nòmina: ${titolMes(nomina.mes)}`} tanca={() => setNomina(null)}>
          <Resposta key={nomina.mes} ctx={ctx} nomina={nomina} pagadors={pagadors.map((p) => [p.id, p.nom] as const)} fet={() => setNomina(null)} />
        </Full>
      )}
    </>
  );
}

function Resposta({ ctx, nomina, pagadors, fet }: { ctx: Context; nomina: Nomina; pagadors: (readonly [string, string])[]; fet: () => void }) {
  const { avui, muta } = ctx;
  const [pagadorId, setPagadorId] = useState(pagadors[0]![0]);
  const [id] = useState(nouId);
  /** Codi triat per a cada concepte nou; '' = no hi surt. */
  const [apres, setApres] = useState<Record<string, string>>({});
  const [desant, setDesant] = useState(false);
  const dades = useMemo(() => ({
    ...ctx.dades,
    conceptes: ctx.dades.conceptes.map((c) => (apres[c.id] ? { ...c, codis: [apres[c.id]!] } : c)),
  }), [ctx.dades, apres]);
  const a = useMemo(() => analitza(dades, pagadorId, nomina, avui, id), [dades, pagadorId, nomina, avui, id]);
  const pregunta = a.perAprendre.find((c) => apres[c.id] === undefined);

  const desa = async () => {
    if (desant) return;
    setDesant(true);
    const ok = await muta((d) => ambCobrament({
      ...d, conceptes: d.conceptes.map((c) => (apres[c.id] ? { ...c, codis: [apres[c.id]!] } : c)),
    }, a.cobrament), 'Nòmina desada');
    setDesant(false);
    if (ok) fet();
  };

  if (pregunta) {
    return (
      <div className="formulari">
        <h3 className="gran">Quina línia és «{pregunta.nom}»?</h3>
        <p className="ajuda">Només t'ho preguntaré un cop. El proper mes ja ho sabré.</p>
        {a.altres.map((l) => (
          <button key={l.codi} type="button" className="secundari tria" onClick={() => setApres({ ...apres, [pregunta.id]: l.codi })}>
            <span>{l.nom}</span><b>{formatImport(l.import)}</b>
          </button>
        ))}
        <button type="button" className="enllac" onClick={() => setApres({ ...apres, [pregunta.id]: '' })}>No hi surt</button>
      </div>
    );
  }
  const be = a.falta === 0 && !a.sensComprovar.length && !a.punts.some((p) => p.estat === 'falta');
  return (
    <div className="formulari">
      {pagadors.length > 1 && <Opcions nom="Pagador" valor={pagadorId} opcions={pagadors} canvia={setPagadorId} />}
      <div className={`veredicte ${a.falta ? 'v-falta' : be ? 'v-be' : 'v-info'}`} role="status">
        <strong>{a.falta ? `Falten ${formatImport(a.falta)}` : be ? 'Tot quadra' : a.sensComprovar.length ? 'No ho puc comprovar' : 'Hi ha un canvi'}</strong>
        {a.sensComprovar.map((t) => <p key={t}>{t} Si en vas fer, apunta-les i torna a passar la nòmina.</p>)}
      </div>
      <ul className="punts">
        {a.punts.map((p, i) => (
          <li key={i} className={`p-${p.estat}`}>
            <Icona nom={p.estat === 'be' ? 'cobrat' : p.estat === 'falta' ? 'endarrerit' : 'mes'} />
            <div>
              {p.text}
              {p.hipotesis.length > 0 && <div className="hipotesi">Hipòtesi, a comprovar:<ul>{p.hipotesis.map((h) => <li key={h}>{h}</li>)}</ul></div>}
            </div>
          </li>
        ))}
      </ul>
      {a.altres.length > 0 && (
        <details className="mes-opcions">
          <summary>També has cobrat ({a.altres.length})</summary>
          <ul>{a.altres.map((l, i) => <li key={i} className="altra"><span>{l.nom}</span><b>{formatImport(l.import)}</b></li>)}</ul>
        </details>
      )}
      <p className="ajuda">Tot és en brut, abans de la reducció del 5% i de l'IRPF. El PDF no es desa.</p>
      <button type="button" className="principal" disabled={desant} onClick={() => void desa()}>{a.substitueix ? 'Substitueix la que ja tenies' : 'Desa la nòmina'}</button>
    </div>
  );
}
