import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import type { Estat as EstatPartida } from '../domini/calcul';
import type { Dades } from '../domini/tipus';

export interface Context {
  dades: Dades;
  avui: string;
  /** Desa un canvi i, si hi ha missatge, l'ensenya amb l'opció de desfer. */
  muta: (f: (d: Dades) => Dades, missatge?: string) => Promise<boolean>;
}

export const nouId = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export const posa = <T extends { id: string }>(xs: T[], x: T): T[] =>
  xs.some((y) => y.id === x.id) ? xs.map((y) => (y.id === x.id ? x : y)) : [...xs, x];

const ICONES: Record<string, string> = {
  cobrat: 'M5 12.5l4.5 4.5L19 7.5',
  pendent: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18',
  'cobrat de menys': 'M12 5v13M6.5 12.5L12 18l5.5-5.5',
  endarrerit: 'M12 5v9M12 18.5v.01',
  mes: 'M5 6h14M5 12h14M5 18h8',
  apuntar: 'M12 5v14M5 12h14',
  cobraments: 'M4 7h16v10H4zM4 11h16',
  configuracio: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 6v4M9 14v4',
  esquerra: 'M14.5 6L8.5 12l6 6',
  dreta: 'M9.5 6l6 6-6 6',
  tanca: 'M6 6l12 12M18 6L6 18',
};
export const Icona = ({ nom }: { nom: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="icona"><path d={ICONES[nom]} /></svg>
);

export const Etiqueta = ({ estat }: { estat: EstatPartida }) => (
  <span className={`etiqueta e-${estat.replace(/ /g, '-')}`}><Icona nom={estat} />{estat}</span>
);

export function Camp({ nom, ajuda, children }: { nom: string; ajuda?: ReactNode; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="camp">
      <label htmlFor={id}>{nom}</label>
      {children(id)}
      {ajuda && <p className="ajuda">{ajuda}</p>}
    </div>
  );
}

export function Import({ id, valor, canvia, etiqueta, placeholder = '0,00' }: {
  id?: string; valor: string; canvia: (v: string) => void; etiqueta?: string; placeholder?: string;
}) {
  return (
    <span className="import">
      <input id={id} aria-label={etiqueta} inputMode="decimal" autoComplete="off" value={valor} placeholder={placeholder}
        onChange={(e) => canvia(e.target.value)} onFocus={(e) => e.target.select()} />
      <span aria-hidden="true">€</span>
    </span>
  );
}

export function Opcions<T extends string>({ nom, valor, opcions, canvia, bloquejat }: {
  nom: string; valor: T; opcions: readonly (readonly [T, string])[]; canvia: (v: T) => void; bloquejat?: boolean;
}) {
  return (
    <div className="opcions" role="group" aria-label={nom}>
      {opcions.map(([v, t]) => (
        <button key={v} type="button" aria-pressed={v === valor} disabled={bloquejat} onClick={() => canvia(v)}>{t}</button>
      ))}
    </div>
  );
}

export function Full({ titol, tanca, children }: { titol: string; tanca: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog ref={ref} className="full" aria-label={titol} onCancel={(e) => { e.preventDefault(); tanca(); }}>
      <header>
        <h2>{titol}</h2>
        <button type="button" className="rodo" aria-label="Tanca" onClick={tanca}><Icona nom="tanca" /></button>
      </header>
      {children}
    </dialog>
  );
}
