import type { Centims } from './tipus';

/** Límit prudent perquè les sumes siguin sempre enters exactes. */
export const IMPORT_MAX = 1_000_000_000;

/** Llegeix «1.234,56», «1234.56» o «1234» i torna cèntims enters; null si no s'entén.
 *  L'iPhone en anglès pot escriure el decimal amb punt: un punt amb 1 o 2 xifres al darrere és decimal,
 *  i amb 3 és separador de milers. */
export function llegeixImport(text: string): Centims | null {
  const t = text.replace(/[\s€\u00a0\u202f]/g, '');
  const m =
    /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(t) ??
    /^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/.exec(t);
  if (!m) return null;
  const c = Number(m[1]!.replace(/[.,]/g, '')) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  return c <= IMPORT_MAX ? c : null;
}

export function formatImport(c: Centims, opcions: { signe?: boolean; euro?: boolean } = {}): string {
  const abs = Math.abs(c);
  const enters = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+$)/g, '.');
  const signe = c < 0 ? '−' : opcions.signe && c > 0 ? '+' : '';
  return `${signe}${enters},${String(abs % 100).padStart(2, '0')}${opcions.euro === false ? '' : '\u00a0€'}`;
}
