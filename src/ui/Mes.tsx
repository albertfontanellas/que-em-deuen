import { useMemo, useState } from 'react';
import type { Estat } from '../dades/magatzem';
import { calcula, deutes, falta, resumMes } from '../domini/calcul';
import type { Partida, ResumPagador } from '../domini/calcul';
import { alMes, dataCurta, mesDe, nomMes, sumaDies, sumaMesos, titolMes } from '../domini/dates';
import { buscaHipotesis, pecesDe, textHipotesi } from '../domini/hipotesis';
import { formatImport } from '../domini/imports';
import type { Dades } from '../domini/tipus';
import { Etiqueta, Icona } from './comu';
import type { Context } from './comu';
import type { Pestanya } from './App';
import { LlegeixNomina } from './Nomina';

const mesCurt = (mes: string) => nomMes(Number(mes.slice(5)));

export function Mes({ ctx, estat, ves }: { ctx: Context; estat: Estat; ves: (p: Pestanya) => void }) {
  const { dades, avui } = ctx;
  const actual = mesDe(avui);
  const [mes, setMes] = useState(actual);
  const r = useMemo(() => calcula(dades, avui, mes > actual ? mes : actual), [dades, avui, mes, actual]);
  const deute = useMemo(() => deutes(r), [r]);

  if (!dades.pagadors.length) {
    return (
      <section className="buit">
        <h1>Què he fet i què em deuen?</h1>
        <p>Primer cal dir qui et paga i per què. Pots importar un fitxer, crear els pagadors a mà o provar-ho amb dades inventades.</p>
        <button type="button" className="principal" onClick={() => ves('configuracio')}>Comença</button>
      </section>
    );
  }

  const resums = resumMes(dades, r, mes).filter((x) => x.partides.length || x.senseApuntar.length);
  const reals = [...dades.activitats, ...dades.cobraments].some((x) => !x.exemple);
  const senseCopia = reals && (!estat.ultimaCopia || estat.ultimaCopia < sumaDies(avui, -30));

  return (
    <>
      <section className={`deute ${deute.total ? 'n-deuen' : ''}`}>
        {deute.total ? (
          <>
            <h1><span>Et deuen</span> <strong>{formatImport(deute.total)}</strong></h1>
            <details>
              <summary>{deute.partides.length === 1 ? '1 cobrament per reclamar o apuntar' : `${deute.partides.length} cobraments per reclamar o apuntar`}</summary>
              <ul>
                {deute.partides.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => setMes(p.mesCobrament)}>
                      <span>{p.nom}<small>{titolMes(p.mesCobrament)} · {p.estat}</small></span>
                      <b>{formatImport(falta(p))}</b>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          </>
        ) : (
          <h1><span>Segons el que has apuntat</span> <strong>No et deuen res vençut</strong></h1>
        )}
      </section>

      <LlegeixNomina ctx={ctx} />

      <div className="mesos">
        <button type="button" className="rodo" aria-label="Mes anterior" onClick={() => setMes(sumaMesos(mes, -1))}><Icona nom="esquerra" /></button>
        <h2 aria-live="polite">{titolMes(mes)}<small>el que toca cobrar aquest mes</small></h2>
        <button type="button" className="rodo" aria-label="Mes següent" onClick={() => setMes(sumaMesos(mes, 1))}><Icona nom="dreta" /></button>
      </div>
      {mes !== actual && <button type="button" className="enllac centre" onClick={() => setMes(actual)}>Torna al mes actual</button>}

      {resums.map((x) => <Targeta key={x.pagador.id} x={x} dades={dades} />)}
      {!resums.length && <p className="res">Aquest mes no hi ha res previst ni cobrat.</p>}

      <Avisos dades={dades} />
      {senseCopia && (
        <p className="avis">
          Les dades només són en aquest dispositiu. {estat.ultimaCopia ? `L'última còpia és del ${dataCurta(estat.ultimaCopia)}.` : 'Encara no has fet cap còpia.'}{' '}
          <button type="button" className="enllac" onClick={() => ves('configuracio')}>Fes una còpia</button>
        </p>
      )}
    </>
  );
}

function Targeta({ x, dades }: { x: ResumPagador; dades: Dades }) {
  const sobra = x.diferencia + x.falta;
  return (
    <article className="targeta">
      <header><h3>{x.pagador.nom}</h3>{x.estat && <Etiqueta estat={x.estat} />}</header>
      {x.partides.length > 0 && (
        <dl className="xifres">
          <div><dt>Esperat</dt><dd>{formatImport(x.esperat)}</dd></div>
          <div><dt>Cobrat</dt><dd>{formatImport(x.cobrat)}</dd></div>
          <div><dt>Diferència</dt><dd className={x.falta && x.estat !== 'pendent' ? 'neg' : ''}>{formatImport(x.diferencia, { signe: true })}</dd></div>
        </dl>
      )}
      {x.falta > 0 && sobra > 0 && (
        <p className="nota">Falten {formatImport(x.falta)} en unes línies i sobren {formatImport(sobra)} en unes altres.</p>
      )}
      <ul className="linies">
        {x.partides.map((p) => <Linia key={p.id} p={p} dades={dades} />)}
        {x.senseApuntar.map((s, i) => (
          <li key={`${s.cobramentId}${i}`}>
            <span>{s.nom}<small>cobrat, no ho tenies apuntat</small></span>
            <span className="dreta"><b>{formatImport(s.import)}</b></span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function Linia({ p, dades }: { p: Partida; dades: Dades }) {
  const dif = p.esperat - p.cobrat;
  const mostraHipotesi = p.esGrup && p.cobrat > 0 && dif !== 0;
  const hs = useMemo(() => (mostraHipotesi ? buscaHipotesis(pecesDe(dades, p), dif) : []), [mostraHipotesi, dades, p, dif]);
  const que = p.activitats.length
    ? p.esGrup
      ? `${p.activitats.reduce((a, b) => a + b.quantitat, 0)} apuntades ${alMes(mesCurt(p.mesActivitat))}`
      : `fet el ${dataCurta(p.activitats[0]!.data)}`
    : '';
  const quan = p.estat === 'cobrat' ? '' : p.venciment ? `termini ${dataCurta(p.venciment)}` : 'termini per configurar';
  return (
    <li>
      <span>{p.nom}<small>{[que, quan].filter(Boolean).join(' · ')}</small></span>
      <span className="dreta">
        <b>{formatImport(p.cobrat)}</b>
        <small>de {formatImport(p.esperat)}</small>
        <Etiqueta estat={p.estat} />
      </span>
      {mostraHipotesi && (
        <div className="hipotesi">
          {dif > 0 ? `Falten ${formatImport(dif)}.` : `Has cobrat ${formatImport(-dif)} de més.`}{' '}
          {hs.length ? (
            <>
              Hipòtesi, a comprovar:
              <ul>{hs.map((h, i) => <li key={i}>{textHipotesi(h)}</li>)}</ul>
            </>
          ) : 'Cap combinació de guàrdies ho explica al cèntim.'}
        </div>
      )}
    </li>
  );
}

function Avisos({ dades }: { dades: Dades }) {
  const xs = [
    ...dades.pagadors
      .filter((p) => !p.termini && dades.conceptes.some((c) => c.pagadorId === p.id && !c.termini))
      .map((p) => `${p.nom}: falta el termini de cobrament. No et podré avisar si s'endarrereix.`),
    ...dades.conceptes
      .filter((c) => (c.tipus === 'fix' || c.tipus === 'doble') && !c.tarifes.length)
      .map((c) => `${c.nom}: falta l'import. No surt al total esperat.`),
  ];
  if (!xs.length) return null;
  return (
    <section className="avis">
      <h3>Per configurar</h3>
      <ul>{xs.map((t) => <li key={t}>{t}</li>)}</ul>
    </section>
  );
}
