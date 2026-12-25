/** Imports sempre en cèntims enters. Dates 'AAAA-MM-DD'. Mesos 'AAAA-MM'. */
export type Centims = number;

export type TipusPagador = 'nomina' | 'autonom' | 'lloguer';

/** `mes`: fins al dia `dia` (null = últim dia) del mes que cau `mesos` mesos després de l'activitat.
 *  `dies`: tants dies després de la data de l'activitat. */
export type Termini = { tipus: 'mes'; mesos: number; dia: number | null } | { tipus: 'dies'; dies: number };

export interface Pagador {
  id: string;
  nom: string;
  tipus: TipusPagador;
  /** null = encara per configurar: mai no sortirà com a endarrerit. */
  termini: Termini | null;
  exemple?: true;
}

export type TipusConcepte = 'fix' | 'doble' | 'unitat' | 'lliure';

export interface Tarifa {
  des: string;
  import: Centims;
  /** A partir d'aquesta data l'app demana que es revisi. */
  revisar?: string;
}

export interface Concepte {
  id: string;
  pagadorId: string;
  nom: string;
  tipus: TipusConcepte;
  /** Conceptes que el pagador paga sumats en una sola línia, p. ex. «400 Guàrdies». */
  grup?: string;
  /** Mesos (1-12) de la paga doble. */
  mesos?: number[];
  tarifes: Tarifa[];
  /** Si hi és, substitueix el termini del pagador. */
  termini?: Termini;
  /** Codis de la nòmina que corresponen a aquest concepte. */
  codis?: string[];
  /** Últim mes actiu. */
  fi?: string;
  exemple?: true;
}

export interface Activitat {
  id: string;
  data: string;
  concepteId: string;
  quantitat: number;
  /** Import total, ja multiplicat per la quantitat. */
  import: Centims;
  exemple?: true;
}

export interface Assignacio {
  partidaId: string;
  import: Centims;
}

export interface LiniaCobrament {
  /** Concepte o grup que es cobra (vegeu `clauDe`). */
  clau: string;
  brut: Centims;
  assignacions: Assignacio[];
}

/** Una línia llegida del PDF. L'import pot ser negatiu (reduccions). */
export interface LiniaNomina {
  codi: string;
  nom: string;
  import: Centims;
}

export interface Cobrament {
  id: string;
  data: string;
  pagadorId: string;
  linies: LiniaCobrament[];
  net?: Centims;
  /** Totes les línies del PDF, per comparar un mes amb l'anterior. */
  nomina?: LiniaNomina[];
  exemple?: true;
}

export interface Dades {
  versio: 1;
  pagadors: Pagador[];
  conceptes: Concepte[];
  activitats: Activitat[];
  cobraments: Cobrament[];
}

export const dadesBuides = (): Dades => ({ versio: 1, pagadors: [], conceptes: [], activitats: [], cobraments: [] });
