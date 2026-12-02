// Aufruf: node --test test/pruefung.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { offenePosten } from "../pruefung.js";

test("Startplan: jede Packung geht genau auf", () => {
  const plan = JSON.parse(readFileSync(new URL("../plan.json", import.meta.url)));
  assert.deepEqual(offenePosten(plan), []);
});

test("meldet Reste und Fehlmengen", () => {
  const plan = { einkauf: [
    { artikel: "Milch", menge: 1000, einheit: "ml", verwendung: [{ mahlzeit: "Sa", menge: 600 }] },
    { artikel: "Eier", menge: 6, einheit: "Stück", verwendung: [{ mahlzeit: "So", menge: 7 }] },
    { artikel: "Basilikum", menge: 1, einheit: "Topf", verwendung: [{ mahlzeit: "Di", menge: 0.25 }, { mahlzeit: "Fr", menge: 0.75 }] },
  ] };
  assert.deepEqual(offenePosten(plan), ["Milch: 400 ml übrig", "Eier: 1 Stück zu wenig"]);
});
