// Prüft, ob jede Packung der Einkaufsliste genau aufgebraucht wird.
// Dieselbe Rechnung steht in supabase/functions/essenplan/index.ts – bei Änderungen beide anpassen.
export function offenePosten(plan) {
  return plan.einkauf.flatMap((a) => {
    const summe = a.verwendung.reduce((s, v) => s + v.menge, 0);
    const rest = Math.round((a.menge - summe) * 1000) / 1000;
    return rest === 0 ? [] : [`${a.artikel}: ${rest > 0 ? rest + " " + a.einheit + " übrig" : -rest + " " + a.einheit + " zu wenig"}`];
  });
}
