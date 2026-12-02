// Verbindung zum Supabase-Projekt „Essenplan Lydia“.
// Beides steht im Supabase-Dashboard unter „Project Settings → API“ (bzw. „Data API“ und „API Keys“).
// Der „anon public“-Schlüssel ist öffentlich und darf hier stehen: Lesen ist erlaubt,
// Schreiben geht nur über die Edge Function mit eurem Zugangscode.
// NIEMALS den „service_role“-Schlüssel oder den Anthropic-Schlüssel hier eintragen.
export const KONFIG = {
  url: "",         // z. B. "https://abcdefgh.supabase.co"
  schluessel: "",  // anon public key
  funktion: "essenplan",
};
