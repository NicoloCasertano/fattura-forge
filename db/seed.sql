-- Dati di esempio per provare la pipeline senza ingestione file.
INSERT INTO ordini_pagamento (numero_ordine, cliente_nome, cliente_piva, cliente_indirizzo, cliente_email, formato_origine, file_origine)
VALUES ('ORD-2026-0001', 'Beta Costruzioni S.p.A.', 'IT09876543210', 'Corso Italia 22, 10100 Torino (TO)', 'acquisti@beta.example', 'seed', 'seed.sql')
ON CONFLICT (numero_ordine, cliente_nome) DO NOTHING;

INSERT INTO righe_ordine (ordine_id, descrizione, quantita, prezzo_unitario, aliquota_iva, posizione)
SELECT o.id, r.descrizione, r.quantita, r.prezzo, r.iva, r.pos
FROM ordini_pagamento o
CROSS JOIN (VALUES
    ('Consulenza progettuale', 10, 80.00, 22, 1),
    ('Sviluppo software',      25, 65.00, 22, 2),
    ('Canone manutenzione',     1, 1200.00, 22, 3)
) AS r(descrizione, quantita, prezzo, iva, pos)
WHERE o.numero_ordine = 'ORD-2026-0001'
ON CONFLICT DO NOTHING;
