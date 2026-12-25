const dos = (n: number) => String(n).padStart(2, '0');

/** Data local d'avui, sense passar per UTC. */
export const avuiLocal = (d = new Date()) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;

export const mesDe = (data: string) => data.slice(0, 7);

export function sumaMesos(mes: string, n: number): string {
  const total = Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5, 7)) - 1 + n;
  return `${String(Math.floor(total / 12)).padStart(4, '0')}-${dos((total % 12) + 1)}`;
}

export function sumaDies(data: string, n: number): string {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const diesDelMes = (mes: string) => new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate();

export const diaDelMes = (mes: string, dia: number | null) => {
  const max = diesDelMes(mes);
  return `${mes}-${dos(dia === null ? max : Math.min(dia, max))}`;
};

export function esData(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const m = Number(v.slice(5, 7));
  const d = Number(v.slice(8));
  return m >= 1 && m <= 12 && d >= 1 && d <= diesDelMes(mesDe(v));
}

export const esMes = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

const MESOS = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'];
export const nomMes = (m: number) => MESOS[m - 1] ?? '';
export const titolMes = (mes: string) => `${nomMes(Number(mes.slice(5, 7)))} ${mes.slice(0, 4)}`;
export const dataCurta = (data: string) => `${Number(data.slice(8))}/${Number(data.slice(5, 7))}/${data.slice(0, 4)}`;
/** «al març», «a l'abril». */
export const alMes = (t: string) => (/^[aeiou]/.test(t) ? `a l'${t}` : `al ${t}`);
