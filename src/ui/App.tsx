import { useCallback, useEffect, useRef, useState } from 'react';
import { canvia, llegeix } from '../dades/magatzem';
import type { Estat } from '../dades/magatzem';
import { avuiLocal } from '../domini/dates';
import type { Dades } from '../domini/tipus';
import { Apuntar } from './Apuntar';
import { Cobraments } from './Cobraments';
import { Configuracio } from './Configuracio';
import { Icona } from './comu';
import { Mes } from './Mes';

const PESTANYES = [['mes', 'Mes'], ['apuntar', 'Apuntar'], ['cobraments', 'Cobraments'], ['configuracio', 'Configuració']] as const;
export type Pestanya = (typeof PESTANYES)[number][0];

export function App() {
  const [estat, setEstat] = useState<Estat | null>(null);
  const [error, setError] = useState('');
  const [pestanya, setPestanya] = useState<Pestanya>('mes');
  const [avis, setAvis] = useState<{ text: string; desfes?: () => void } | null>(null);
  const [avui, setAvui] = useState(avuiLocal);
  const rellotge = useRef(0);

  useEffect(() => {
    const carrega = () => {
      if (document.visibilityState === 'hidden') return;
      // L'app pot quedar oberta dies: la data i les dades es refresquen en tornar-hi.
      setAvui(avuiLocal());
      llegeix().then(setEstat, () => setError("No s'han pogut llegir les dades d'aquest dispositiu."));
    };
    carrega();
    document.addEventListener('visibilitychange', carrega);
    return () => document.removeEventListener('visibilitychange', carrega);
  }, []);

  const mostra = useCallback((text: string, desfes?: () => void) => {
    clearTimeout(rellotge.current);
    setAvis({ text, desfes });
    rellotge.current = window.setTimeout(() => setAvis(null), 6000);
  }, []);

  const desa = useCallback(async (f: (e: Estat) => Estat): Promise<boolean> => {
    try {
      setEstat(await canvia(f));
      void navigator.storage?.persist?.().catch(() => false);
      return true;
    } catch {
      mostra("No s'ha pogut desar. Torna-ho a provar.");
      return false;
    }
  }, [mostra]);

  const muta = useCallback(async (f: (d: Dades) => Dades, missatge?: string) => {
    let abans: Dades | null = null;
    const ok = await desa((e) => { abans = e.dades; return { ...e, dades: f(e.dades) }; });
    if (ok && missatge) mostra(missatge, () => void desa((e) => ({ ...e, dades: abans! })).then((b) => b && setAvis(null)));
    return ok;
  }, [desa, mostra]);

  if (error) return <main><p className="avis" role="alert">{error}</p></main>;
  if (!estat) return <main aria-busy="true" />;
  const ctx = { dades: estat.dades, avui, muta };
  return (
    <>
      <main key={pestanya}>
        {pestanya === 'mes' && <Mes ctx={ctx} estat={estat} ves={setPestanya} />}
        {pestanya === 'apuntar' && <Apuntar ctx={ctx} ves={setPestanya} />}
        {pestanya === 'cobraments' && <Cobraments ctx={ctx} ves={setPestanya} />}
        {pestanya === 'configuracio' && <Configuracio ctx={ctx} estat={estat} desa={desa} mostra={mostra} />}
      </main>
      <div className="torrada" role="status">
        {avis && <p><span>{avis.text}</span>{avis.desfes && <button type="button" onClick={avis.desfes}>Desfés</button>}</p>}
      </div>
      <nav aria-label="Pantalles">
        {PESTANYES.map(([id, t]) => (
          <button key={id} type="button" aria-current={pestanya === id ? 'page' : undefined} onClick={() => { setPestanya(id); scrollTo(0, 0); }}>
            <Icona nom={id} />{t}
          </button>
        ))}
      </nav>
    </>
  );
}
