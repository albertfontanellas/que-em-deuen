# Què em deuen?

App personal que respon una sola pregunta: **«què he fet i què em deuen?»**
Parla sempre en català, a la interfície i a la conversa.

## Regles que no es poden trencar
- L'app **no endevina ingressos**: els calcula a partir de l'activitat apuntada i els compara amb el que s'ha cobrat.
- Compara **sempre en brut**. No calcula IRPF ni net. El net només es desa si l'usuari l'escriu.
- Els imports són **cèntims enters**, mai decimals. Els textos es converteixen amb `llegeixImport`, sense `parseFloat`.
- No es demanen ni es desen noms de pacients, NHC, DNI ni números de compte. Per això **no hi ha cap camp de notes**.
- Les dades es queden al dispositiu. Sense servidor, comptes, analítiques, bancs ni peticions a fora (ho bloqueja la CSP).
- Res no és «endarrerit» abans que venci el termini.
- Les combinacions de guàrdies són **sempre una hipòtesi** i s'han de presentar així.
- Si falta una dada, es pregunta o es mostra com a «per configurar». No s'inventa.
- El codi pot ser públic: **cap import real, nòmina ni dada personal al repositori**. Van a `privat/`, que git ignora.
  Els tests i les dades d'exemple fan servir imports inventats.

## Com funciona el càlcul (`src/domini`)
- **Partida**: una cosa que s'ha de cobrar. Ve d'un fix mensual, d'una paga doble o d'activitat apuntada.
- Els conceptes amb el mateix **grup** (p. ex. «400 Guàrdies») es comparen sumats, en una sola partida per mes d'activitat.
- El mes de la pantalla és el mes **en què toca cobrar**: a la nòmina de març hi ha les guàrdies de febrer.
- Un cobrament té línies. Cada línia s'assigna a partides concretes; si no se n'indica cap, va a les que vencen el mateix mes.
- **Nòmina en PDF** (`nomina.ts`, `pdf.ts`): es llegeix al dispositiu i només en surten codi, nom i import de cada línia.
  Si les línies no sumen el «TOTAL MERITAT», es rebutja. Si no hi ha guàrdies apuntades, no es diu mai «tot quadra».
- A les nòmines es compara abans de la reducció del 5% (línies 592 i similars), que l'app no calcula.
- Estats: `pendent`, `cobrat`, `cobrat de menys`, `endarrerit`. Una nòmina curta és «cobrat de menys» de seguida;
  a la resta, un cobrament parcial és «pendent» fins que venç el termini.

## Tecnologia
React, TypeScript, Vite, IndexedDB i PWA. `npm test`, `npm run build`, `npm run dev`.

## Manera de treballar
- Primer el càlcul amb tests, després la pantalla.
- Commits petits, en local. No es fa push si l'usuari no ho demana.
- El que queda fora de la versió 1 és a `IDEES.md`: no es programa.
