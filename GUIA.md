# Com provar-la i instal·lar-la

## Al Mac
1. Obre el Terminal en aquesta carpeta.
2. El primer cop: `npm install`
3. `npm run build` i després `npm run preview`
4. Obre l'adreça que surt, normalment http://localhost:4173
5. A **Configuració**, toca **Importa una còpia (JSON)** i tria `privat/preus-hospital.json`,
   o bé **Prova amb dades d'exemple**.
6. Per aturar-la: `Ctrl + C` al Terminal.

Les dades del Mac i les de l'iPhone són independents. Per passar-les d'un a l'altre, exporta i importa el JSON.

## A l'iPhone (en anglès)
Cal una adreça HTTPS. Amb GitHub Pages:

1. Crea un repositori buit a GitHub. Amb el pla gratuït, ha de ser públic.
2. Publica-hi el contingut de `dist` (no la carpeta `privat`, que git ja ignora).
3. Al repositori: **Settings → Pages → Deploy from a branch** i tria la branca on és `dist`.
4. Obre l'adreça amb **Safari** a l'iPhone.
5. Toca **Share** (quadrat amb fletxa amunt) → **Add to Home Screen** → activa **Open as Web App**, si surt → **Add**.
6. Obre-la des de la icona nova. Fes-ho **abans** d'entrar dades: la pestanya de Safari i l'app no comparteixen dades.
7. Passa't `preus-hospital.json` per AirDrop i desa'l a **Files**. A l'app: **Configuració → Importa una còpia (JSON)**.
8. Prova-la en **Airplane Mode** per veure que funciona sense connexió.

## Còpies de seguretat
Si esborres la icona de l'iPhone, perds les dades. Un cop al mes: **Configuració → Exporta una còpia (JSON)** → **Save to Files**.

## Comprovar una nòmina
1. A **Apuntar**, entra les guàrdies i els PEQ del mes anterior.
2. A **Mes**, toca **Comprova una nòmina (PDF)** i tria el PDF des de **Files**.
3. Llegeix la resposta i toca **Desa la nòmina**.
