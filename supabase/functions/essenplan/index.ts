// Edge Function „essenplan“: einzige Stelle, die den Plan ändern darf.
// Secrets (Supabase → Edge Functions → Secrets): ANTHROPIC_API_KEY, ESSENPLAN_CODE.
// SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY stellt Supabase selbst bereit.
import Anthropic from "npm:@anthropic-ai/sdk@1";
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

class Nutzerfehler extends Error {}

// deno-lint-ignore no-explicit-any
type Plan = any;

// Gleiche Rechnung wie pruefung.js auf der Website.
function offenePosten(plan: Plan): string[] {
  return plan.einkauf.flatMap((a: Plan) => {
    const summe = a.verwendung.reduce((s: number, v: Plan) => s + v.menge, 0);
    const rest = Math.round((a.menge - summe) * 1000) / 1000;
    return rest === 0 ? [] : [`${a.artikel}: ${rest > 0 ? rest + " " + a.einheit + " übrig" : -rest + " " + a.einheit + " zu wenig"}`];
  });
}

function istPlan(p: Plan): boolean {
  return !!p && Array.isArray(p.tage) && p.tage.length === 7 && Array.isArray(p.einkauf) && Array.isArray(p.tipps) &&
    p.tage.every((t: Plan) => t?.mittag?.text !== undefined && t?.abend?.text !== undefined) &&
    p.einkauf.every((a: Plan) => typeof a?.menge === "number" && Array.isArray(a?.verwendung));
}

const mahlzeit = {
  type: "object",
  additionalProperties: false,
  required: ["text", "kueche", "portionen", "rest"],
  properties: {
    text: { type: "string", description: "Name des Gerichts, kurz" },
    kueche: { type: "string", enum: ["deutsch", "italienisch", "andere"] },
    portionen: { type: "integer", description: "2 oder 4 (4 = Rest wird am nächsten Tag Mittagessen)" },
    rest: { type: "boolean", description: "true, wenn es die Reste vom Vorabend sind" },
  },
};

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["antwort", "plan"],
  properties: {
    antwort: { type: "string", description: "1–3 kurze Sätze auf Deutsch: was du geändert hast" },
    plan: {
      type: "object",
      additionalProperties: false,
      required: ["titel", "untertitel", "tage", "tipps", "einkauf"],
      properties: {
        titel: { type: "string" },
        untertitel: { type: "string" },
        tage: {
          type: "array",
          description: "Genau 7 Tage, Montag bis Sonntag",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["tag", "fleisch", "mittag", "abend"],
            properties: {
              tag: { type: "string" },
              fleisch: { type: "string", description: "Fleisch im Abendessen, z. B. „Hackfleisch“, sonst leer" },
              mittag: mahlzeit,
              abend: mahlzeit,
            },
          },
        },
        tipps: { type: "array", items: { type: "string" } },
        einkauf: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["bereich", "artikel", "menge", "einheit", "gekauft", "verwendung"],
            properties: {
              bereich: { type: "string", enum: ["Fleisch", "Gemüse", "Obst", "Kühlregal", "Brot", "Trocken und Dosen"] },
              artikel: { type: "string", description: "mit Packungsgröße, z. B. „Zwiebeln, 1-kg-Netz“" },
              menge: { type: "number" },
              einheit: { type: "string" },
              gekauft: { type: "boolean" },
              verwendung: {
                type: "array",
                items: {
                  type: "object",
                  additionalProperties: false,
                  required: ["mahlzeit", "menge"],
                  properties: {
                    mahlzeit: { type: "string", description: "z. B. „Mo Abend“" },
                    menge: { type: "number" },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};

const SYSTEM = `Du pflegst den Wochen-Essenplan von Lydia und Michele (2 Personen). Sie schreiben dir Wünsche, du gibst den ganzen geänderten Plan zurück.

Feste Regeln, solange der Wunsch nichts anderes sagt:
- Nur Mittag- und Abendessen, Montag bis Sonntag.
- Deutsche und italienische Hausmannskost, nichts Ökomäßiges (kein Quinoa, keine Bowls, kein Tofu).
- Wenig Fleisch, und dann nur Hackfleisch, Hähnchen oder Gulasch.
- Keine Aubergine – Michele mag keine gebratene.
- Nichts darf übrig bleiben: Plane mit üblichen Packungsgrößen deutscher Supermärkte. Jede Packung der Einkaufsliste muss genau aufgebraucht werden: die Summe von „verwendung.menge“ ist gleich „menge“. Lose Ware (Tomaten, Möhren, Äpfel) genau in der gebrauchten Stückzahl.
- Die Gerichte sollen sich ergänzen: Zutaten über mehrere Gerichte verteilen, abends gern 4 Portionen kochen, die Reste sind am nächsten Tag das Mittagessen.
- Haltbarkeit beachten: Hackfleisch am Kauftag verarbeiten, Fleisch für später einfrieren, geöffnete Packungen in 1–3 Tagen aufbrauchen.
- Vorrat steht nicht auf der Einkaufsliste: Öl, Butter, Mehl, Zucker, Salz, Pfeffer, Gewürze, Gemüsebrühe, Tomatenmark, Knoblauch.

Ein ausdrücklicher Wunsch geht vor diesen Regeln (z. B. „diese Woche einmal Fisch“).
Ändere nur, was der Wunsch verlangt, und was dadurch an Einkaufsliste, Tipps und Untertitel mit angepasst werden muss. Alles andere bleibt wörtlich gleich.
Bei Artikeln, die gleich bleiben, übernimmst du „gekauft“ unverändert. Neue Artikel haben gekauft = false.
Mahlzeiten in „verwendung“ heißen „Mo Mittag“, „Mo Abend“, „Di Mittag“ … „So Abend“.
Ist ein Wunsch unklar oder hat nichts mit dem Essenplan zu tun, gib den Plan unverändert zurück und erkläre es in „antwort“.`;

const anthropic = new Anthropic(); // liest ANTHROPIC_API_KEY

async function umplanen(plan: Plan, wunsch: string): Promise<{ plan: Plan; antwort: string }> {
  // deno-lint-ignore no-explicit-any
  const messages: any[] = [{
    role: "user",
    content: `Aktueller Plan:\n${JSON.stringify(plan)}\n\nWunsch:\n${wunsch}`,
  }];
  for (let versuch = 1; ; versuch++) {
    const r = await anthropic.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM,
      messages,
    });
    if (r.stop_reason === "refusal") throw new Nutzerfehler("Diesen Wunsch hat die KI abgelehnt. Formuliere ihn bitte anders.");
    if (r.stop_reason === "max_tokens") throw new Error("Die Antwort der KI war zu lang.");
    const block = r.content.find((b) => b.type === "text");
    if (!block || block.type !== "text") throw new Error("Die KI hat keinen Plan geliefert.");
    const out = JSON.parse(block.text);
    if (!istPlan(out.plan)) throw new Error("Die KI hat einen unvollständigen Plan geliefert.");
    const fehlt = offenePosten(out.plan);
    if (!fehlt.length || versuch === 2) return out;
    // Ein zweiter Versuch, wenn Packungen nicht genau aufgehen
    messages.push(
      { role: "assistant", content: r.content },
      { role: "user", content: `Diese Artikel gehen nicht genau auf: ${fehlt.join("; ")}. Korrigiere Mengen, Packungsgrößen oder Verwendung, sodass jede Packung genau leer wird. Gib wieder den ganzen Plan zurück.` },
    );
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ fehler: "Nur POST." }, 405);
  try {
    const e = await req.json();
    const code = Deno.env.get("ESSENPLAN_CODE");
    if (!code || e.code !== code) return json({ fehler: "Falscher Zugangscode." }, 401);
    if (e.aktion === "pruefen") return json({ ok: true });

    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: zeile, error } = await db.from("essenplan").select("daten, vorher").eq("id", "plan").maybeSingle();
    if (error) throw error;
    const alt = zeile?.daten ?? e.basis; // beim allerersten Speichern kommt der Startplan von der Website
    if (!istPlan(alt)) throw new Nutzerfehler("Es gibt noch keinen gültigen Plan.");

    let neu: Plan, antwort = "", vorher: Plan = alt;
    switch (e.aktion) {
      case "abhaken": {
        neu = structuredClone(alt);
        const artikel = neu.einkauf[e.index];
        if (!artikel) throw new Nutzerfehler("Diesen Artikel gibt es nicht mehr.");
        artikel.gekauft = !!e.gekauft;
        vorher = zeile?.vorher ?? null; // Abhaken soll „Rückgängig“ nicht überschreiben
        break;
      }
      case "mahlzeit": {
        neu = structuredClone(alt);
        const tag = neu.tage[e.tag];
        const text = typeof e.text === "string" ? e.text.trim() : "";
        if (!tag || !["mittag", "abend"].includes(e.art) || !text || text.length > 300) throw new Nutzerfehler("Ungültige Eingabe.");
        tag[e.art].text = text;
        break;
      }
      case "prompt": {
        const wunsch = typeof e.text === "string" ? e.text.trim() : "";
        if (!wunsch || wunsch.length > 2000) throw new Nutzerfehler("Schreib einen Wunsch mit höchstens 2000 Zeichen.");
        ({ plan: neu, antwort } = await umplanen(alt, wunsch));
        break;
      }
      case "rueckgaengig": {
        if (!zeile?.vorher) throw new Nutzerfehler("Es gibt nichts zum Rückgängigmachen.");
        neu = zeile.vorher; // nochmal drücken stellt die Änderung wieder her
        break;
      }
      default:
        throw new Nutzerfehler("Unbekannte Aktion.");
    }

    const { error: fehler } = await db.from("essenplan")
      .upsert({ id: "plan", daten: neu, vorher, geaendert: new Date().toISOString() });
    if (fehler) throw fehler;
    return json({ daten: neu, antwort, fehlt: offenePosten(neu) });
  } catch (err) {
    if (err instanceof Nutzerfehler) return json({ fehler: err.message }, 400);
    console.error(err);
    return json({ fehler: "Da ist etwas schiefgelaufen. Versuch es gleich nochmal." }, 500);
  }
});
