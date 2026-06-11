-- Schema relazionale PostgreSQL per la pipeline fatture pro forma.
-- 3 tabelle: ordini di pagamento (testata) -> righe ordine -> documenti generati.

CREATE TABLE IF NOT EXISTS ordini_pagamento (
    id              BIGSERIAL PRIMARY KEY,
    numero_ordine   TEXT        NOT NULL,
    data_ordine     DATE        NOT NULL DEFAULT CURRENT_DATE,
    cliente_nome    TEXT        NOT NULL,
    cliente_piva    TEXT,
    cliente_indirizzo TEXT,
    cliente_email   TEXT,
    valuta          TEXT        NOT NULL DEFAULT 'EUR',
    file_origine    TEXT,                         -- nome file da cui e' stato letto
    formato_origine TEXT,                         -- pdf | docx | xlsx | csv
    stato           TEXT        NOT NULL DEFAULT 'importato', -- importato | generato | errore
    creato_il       TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (numero_ordine, cliente_nome)
);

CREATE TABLE IF NOT EXISTS righe_ordine (
    id              BIGSERIAL PRIMARY KEY,
    ordine_id       BIGINT      NOT NULL REFERENCES ordini_pagamento(id) ON DELETE CASCADE,
    descrizione     TEXT        NOT NULL,
    quantita        NUMERIC(12,3) NOT NULL DEFAULT 1,
    prezzo_unitario NUMERIC(12,2) NOT NULL DEFAULT 0,
    aliquota_iva    NUMERIC(5,2)  NOT NULL DEFAULT 22,  -- percentuale
    -- imponibile riga calcolato a runtime: quantita * prezzo_unitario
    posizione       INT         NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS documenti_generati (
    id              BIGSERIAL PRIMARY KEY,
    ordine_id       BIGINT      NOT NULL REFERENCES ordini_pagamento(id) ON DELETE CASCADE,
    tipo            TEXT        NOT NULL,          -- docx | pdf | xlsx
    percorso_file   TEXT        NOT NULL,
    totale          NUMERIC(12,2) NOT NULL,
    generato_il     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_righe_ordine_ordine ON righe_ordine(ordine_id);
CREATE INDEX IF NOT EXISTS idx_documenti_ordine    ON documenti_generati(ordine_id);
