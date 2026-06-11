// Helper di formattazione condivisi tra i generatori.
export const eur = (n, valuta = 'EUR') =>
  new Intl.NumberFormat('it-IT', { style: 'currency', currency: valuta }).format(n);

export const dataIt = (d) =>
  new Intl.DateTimeFormat('it-IT').format(d instanceof Date ? d : new Date(d));

export const numeroProForma = (ordine) => `PF/${ordine.numero_ordine}`;
