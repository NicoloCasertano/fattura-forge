# Fattura Forge

Pipeline per **generare fatture pro forma** (`.docx`, `.pdf`, `.xlsx`) in modo dinamico a partire da **ordini di pagamento** ricevuti in vari formati, con storage su **PostgreSQL** e **agenti markdown** che lanciano e supervisionano gli script.

Scritta in **JavaScript** puro (Node.js, ESM). Script piccoli e veloci, una responsabilità ciascuno.

---

## A cosa serve

Ricevi ordini di pagamento da clienti in formati diversi e disordinati (PDF, Word, Excel, CSV). Devi: leggerli, archiviarli in modo strutturato, e produrre per ognuno una fattura pro forma pulita nei tre formati. Questo progetto automatizza tutto il giro.

## Come funziona — i 3 step

```
┌──────────────────────────────┐
│ STEP 1 — Arriva l'ordine      │   uno o più file:
│                              │   .pdf  .docx  .xlsx  .csv
└──────────────┬───────────────┘
               ▼
┌──────────────────────────────┐
│ STEP 2 — Lettura + DB         │   src/parse/ingest.js
│                              │   estrae i dati e li scrive in
│                              │   PostgreSQL (ordini + righe)
└──────────────┬───────────────┘
               ▼
┌──────────────────────────────┐
│ STEP 3 — JSON → documenti     │   src/db/load.js  → JSON con totali
│                              │   src/generate/*.js → docx + pdf + xlsx
│                              │   gli agenti md supervisionano la qualità
└──────────────────────────────┘
```

1. **Arriva l'ordine di pagamento** (anche più di uno) in `pdf`, `docx`, `xlsx` o `csv`.
2. **Vengono lette le informazioni e messe nel database PostgreSQL** — testata ordine, dati cliente e righe (descrizione, quantità, prezzo, IVA).
3. **Le informazioni vengono inviate in JSON agli script JavaScript** che generano i documenti pro forma; gli **agenti md** lanciano gli script e supervisionano il lavoro (validano input e quadratura dei totali).

---

## Struttura del progetto

```
fattura-forge/
├── db/
│   ├── schema.sql        # 3 tabelle: ordini_pagamento, righe_ordine, documenti_generati
│   └── seed.sql          # dati di esempio
├── src/
│   ├── parse/
│   │   ├── readers.js    # lettori a basso livello pdf/docx/xlsx/csv
│   │   └── ingest.js     # STEP 1-2: file → JSON → PostgreSQL
│   ├── db/
│   │   ├── pool.js       # connessione PostgreSQL
│   │   ├── init.js       # crea tabelle (--seed per i dati esempio)
│   │   ├── save.js       # salva ordine (transazionale, idempotente)
│   │   └── load.js       # carica ordine come JSON con totali calcolati
│   ├── generate/
│   │   ├── format.js     # helper valuta/date
│   │   ├── docx.js       # genera .docx  (libreria docx)
│   │   ├── pdf.js        # genera .pdf   (pdf-lib, puro JS)
│   │   ├── xlsx.js       # genera .xlsx  (exceljs)
│   │   └── index.js      # STEP 3: JSON → tre formati
│   └── pipeline.js       # orchestratore end-to-end (+ modalità --demo)
├── agents/
│   ├── ingest-agent.md       # supervisiona l'ingestione
│   ├── generate-agent.md     # supervisiona la generazione e la quadratura
│   └── supervisor-agent.md   # orchestra l'intera pipeline
├── data/samples/             # ordine di esempio (CSV)
└── output/                   # qui finiscono i documenti generati
```

---

## Gli agenti markdown

In `agents/` ci sono tre agenti scaricabili in formato **subagent Claude Code** (frontmatter `name` / `description` / `tools`). Non sostituiscono gli script: li **lanciano e li controllano**.

| Agente | Ruolo |
|--------|-------|
| `fattura-ingest`     | lancia il parser, valida i dati estratti, segnala campi sospetti |
| `fattura-generate`   | lancia la generazione, verifica che i totali quadrino nei 3 formati |
| `fattura-supervisor` | orchestra tutto, produce il report finale del lotto |

Per usarli con Claude Code copia i file in `~/.claude/agents/` (globali) o `.claude/agents/` (di progetto).

---

## Avvio rapido

### Prova senza database (demo)

Genera subito i tre documenti da un ordine di esempio in memoria — utile per vedere l'output senza installare PostgreSQL:

```bash
npm install
npm run demo
# → output/proforma_ORD-2026-0001.docx / .pdf / .xlsx
```

### Pipeline reale (con PostgreSQL)

```bash
npm install
cp .env.example .env          # imposta la connessione e i dati emittente
createdb fattura_forge        # crea il database
npm run db:init               # crea le tabelle
# (opzionale) node src/db/init.js --seed   # carica dati di esempio

# lancia la pipeline su uno o più file
node src/pipeline.js data/samples/ordine_esempio.csv
```

### Comandi singoli

```bash
npm run ingest -- file1.pdf file2.xlsx     # solo STEP 1-2
node src/generate/index.js 1 docx,pdf,xlsx # solo STEP 3 per l'ordine #1
```

---

## Formato dei file di input

**CSV / XLSX** — colonne (intestazione, case-insensitive):

```
numero_ordine, cliente_nome, cliente_piva, cliente_indirizzo, cliente_email,
descrizione, quantita, prezzo_unitario, aliquota_iva
```

I dati di testata (cliente, numero) si ripetono su ogni riga oppure stanno sulla prima.

**PDF / DOCX** — estrazione euristica. Etichette riconosciute: `Numero ordine:`, `Cliente:`, `P.IVA:`, `Indirizzo:`, `Email:`. Le righe articolo nel formato `descrizione | quantita | prezzo | iva`.

---

## Calcolo dei totali

Per ogni riga: `imponibile = quantità × prezzo_unitario`, `IVA = imponibile × aliquota / 100`.
Totale documento = somma imponibili + somma IVA. Tutti gli importi arrotondati a 2 decimali.

> I documenti prodotti sono **pro forma**: privi di valore fiscale.

## Dipendenze

`pg` (PostgreSQL) · `docx` · `pdf-lib` · `exceljs` · `mammoth` (lettura docx) · `pdf-parse` (lettura pdf) · `csv-parse`.

## Licenza

MIT
