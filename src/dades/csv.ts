import { nomClau } from '../domini/calcul';
import { formatImport } from '../domini/imports';
import type { Dades } from '../domini/tipus';

const camp = (v: string) => {
  // Un text que comença així, l'Excel el podria executar com a fórmula.
  const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
const n = (c?: number) => (c === undefined ? '' : formatImport(c, { euro: false }).replace(/\./g, ''));

/** CSV amb «;» i coma decimal, com l'esperen l'Excel i el Numbers en català. */
export function aCsv(d: Dades): string {
  const pagador = new Map(d.pagadors.map((p) => [p.id, p.nom]));
  const concepte = new Map(d.conceptes.map((c) => [c.id, c]));
  const files = [
    ...d.activitats.map((a) => {
      const c = concepte.get(a.concepteId);
      return ['activitat', a.data, pagador.get(c?.pagadorId ?? '') ?? '', c?.nom ?? '', String(a.quantitat), n(a.import), ''];
    }),
    ...d.cobraments.flatMap((c) =>
      // El net és de tot el cobrament: només a la primera línia, perquè no se sumi dues vegades.
      c.linies.map((l, i) => ['cobrament', c.data, pagador.get(c.pagadorId) ?? '', nomClau(d, l.clau), '', n(l.brut), i === 0 ? n(c.net) : '']),
    ),
  ].sort((a, b) => a[1]!.localeCompare(b[1]!));
  return '\ufeff' + [['tipus', 'data', 'pagador', 'concepte', 'quantitat', 'import_brut', 'net'], ...files].map((f) => f.map(camp).join(';')).join('\r\n') + '\r\n';
}
