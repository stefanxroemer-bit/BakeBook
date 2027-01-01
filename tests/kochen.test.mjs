// Prüft mehrere Gerichte im Kochmodus: node tests/kochen.test.mjs   (andere Fassung: APP=/pfad/zum/ordner, Bilder: FOTOS=/ordner)
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const APP = process.env.APP || join(dirname(fileURLToPath(import.meta.url)), ".."), H = "https://kueche.test/";
const typ = { html: "text/html", js: "text/javascript", webp: "image/webp", svg: "image/svg+xml", png: "image/png" };
const br = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : {});
let ok = 0, rot = 0; const ist = (n, a, b = true) => { const g = JSON.stringify(a) === JSON.stringify(b); g ? ok++ : rot++; if (!g) console.log("FEHLER", n, "\n  ist ", JSON.stringify(a), "\n  soll", JSON.stringify(b)); };
async function auf(ls = {}, { hash = "", vp = [390, 844], dunkel } = {}) {
  const c = await br.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: true, serviceWorkers: "block", locale: "de-DE", timezoneId: "Europe/Berlin", colorScheme: dunkel ? "dark" : "light" });
  await c.addInitScript(o => { if (localStorage.t0) return; localStorage.t0 = 1; for (const k in o) localStorage.setItem(k, JSON.stringify(o[k])); }, ls);
  await c.route("**/*", async r => { const u = new URL(r.request().url()); if (u.origin + "/" !== H) return r.abort(); const f = u.pathname.slice(1) || "index.html"; try { await r.fulfill({ body: await readFile(join(APP, f)), contentType: typ[f.split(".").pop()] || "text/plain" }); } catch { await r.fulfill({ status: 404, body: "" }); } });
  const p = await c.newPage(); p.fehler = []; p.on("pageerror", e => p.fehler.push(e.message)); await p.goto(H + hash); await p.waitForTimeout(250); return p;
}
const zu = async p => { ist("keine JS-Fehler", p.fehler, []); await p.context().close(); };
const koche = async (p, id) => { await p.evaluate(i => { location.hash = "r-" + i; }, id); await p.waitForTimeout(120); await p.click("#los"); await p.waitForTimeout(150); };
const tipp = async (p, s) => { await p.click(s); await p.waitForTimeout(200); };
const schritt = p => p.textContent(".kk p"), titel = p => p.textContent("#kt"), hash = p => p.evaluate(() => location.hash), st = p => p.evaluate(() => JSON.parse(localStorage.getItem("rk-timers"))), reiter = p => p.$$eval(".gerichte button", l => l.map(b => b.lastChild.textContent));
const foto = async (p, n) => process.env.FOTOS && p.screenshot({ path: join(process.env.FOTOS, n + ".png") });
const C = "kakao-haselnuss-crumble", F = "feldsalat-birne-walnuss", W = "walnuss-schalotten-dressing", O = "orangen-reduktion", M = "schokomousse-obauer";

{ // Ein Gericht wie bisher, dann zwei und vier
  const p = await auf(); await koche(p, C);
  ist("ein Gericht: keine Reiter", await p.$(".gerichte"), null); await tipp(p, "#kw"); await tipp(p, "#kw"); ist("Schritt 3", await schritt(p), "Schritt 3 von 4"); await tipp(p, "#timer");
  await koche(p, F); ist("zwei Reiter", (await reiter(p)).length, 2); await tipp(p, "#kw"); ist("Feldsalat 2/7", (await reiter(p))[1], "2/7"); ist("Crumble Restzeit im Reiter", /^3\/4 · 1[23]:\d\d$/.test((await reiter(p))[0]), true); ist("Timer nicht doppelt", await p.isHidden("#andere"), true);
  await foto(p, "zwei");
  const tiefeVor = await p.evaluate(() => history.length); await tipp(p, `[data-topf="${C}"]`); ist("Crumble noch bei 3", await schritt(p), "Schritt 3 von 4"); ist("Adresse", await hash(p), "#koch-" + C); await tipp(p, `[data-topf="${F}"]`); ist("Feldsalat noch bei 2", await schritt(p), "Schritt 2 von 7"); ist("Verlauf wächst nicht", await p.evaluate(() => history.length), tiefeVor);
  await koche(p, W); await koche(p, O); ist("vier Reiter", (await reiter(p)).length, 4); await foto(p, "vier");
  ist("Reiter groß genug, aber flach", await p.$$eval(".gerichte button", l => l.every(b => b.offsetHeight >= 48 && b.offsetHeight <= 90 && b.offsetWidth >= 48 && b.scrollWidth <= b.clientWidth)), true); ist("nichts ragt seitlich raus", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await p.reload(); await p.waitForTimeout(250); ist("nach Neuladen vier", (await st(p)).l.map(x => x.id + x.i), [C + 2, F + 1, W + 0, O + 0]); ist("Timer noch da", (await st(p)).t.length, 1);
  // fünftes Gericht
  await koche(p, M); ist("fünftes fragt", await p.textContent(".blatt h2"), "Vier Gerichte laufen schon"); await foto(p, "fuenf"); await p.click(".blatt .haupt"); await p.waitForTimeout(150); ist("alle behalten", (await st(p)).l.length, 4);
  await p.click("#los"); await p.click(`[data-raus="${C}"]`); await p.waitForTimeout(200); ist("ersetzt", (await st(p)).l.map(x => x.id), [F, W, O, M]); ist("Timer vom ersetzten weg", (await st(p)).t.length, 0); ist("Mousse offen", await hash(p), "#koch-" + M);
  // direkter Aufruf bei vollem Platz
  await p.evaluate(i => { location.hash = "koch-" + i; }, C); await p.waitForTimeout(200); ist("voll: Rezept statt Kochmodus", await hash(p), "#r-" + C);
  // Startseite
  await p.evaluate(() => { location.hash = "home"; }); await p.waitForTimeout(150); ist("vier Karten", (await p.$$(".weiter")).length, 4); await foto(p, "start"); await tipp(p, `[data-ende="${W}"]`); ist("drei Karten", (await p.$$(".weiter")).length, 3); await tipp(p, "#hinweis button"); ist("Rückgängig", (await st(p)).l.map(x => x.id), [F, W, O, M]);
  await zu(p);
}
{ // Zurück verlässt den Kochmodus
  const p = await auf(); await koche(p, C); await tipp(p, "#kx"); await koche(p, F); await tipp(p, `[data-topf="${C}"]`); await p.goBack(); await p.waitForTimeout(150); ist("Zurück raus aus Kochmodus", await hash(p), "#r-" + F); await zu(p);
}
{ // Fertig, Rückgängig, Bewertung am Ende
  const s = { "rk-timers": { c: { id: C, i: 3 }, l: [{ id: C, i: 3 }, { id: W, i: 2 }], f: [], t: [] } }, p = await auf(s); await p.click(`[data-go="koch-${C}"]`); await p.waitForTimeout(150); const zahl = id => p.evaluate(i => (JSON.parse(localStorage.getItem("bakebook3")).cooked || {})[i] || 0, id);
  await tipp(p, "#kw"); ist("nächstes Gericht offen", await hash(p), "#koch-" + W); ist("keine Bewertung dazwischen", await p.$(".blatt"), null); ist("gezählt", await zahl(C), 1); await foto(p, "fertig"); await tipp(p, "#hinweis button"); ist("Rückgängig: zurück bei Crumble", [await hash(p), await schritt(p), await zahl(C)], ["#koch-" + C, "Schritt 4 von 4", 0]);
  await tipp(p, "#kw"); await p.reload(); await p.waitForTimeout(200); await tipp(p, "#kw"); await p.waitForTimeout(300); ist("zwei zu bewerten", (await p.$$(".sb")).length, 2); await foto(p, "bewerten"); await p.click(`[data-st="${C}"][data-n="4"]`); await p.click("#bok"); await p.waitForTimeout(150);
  ist("Bewertung gespeichert", await p.evaluate(() => JSON.parse(localStorage.getItem("bakebook3")).rateLog), { [C]: [4] }); ist("leer danach", (await st(p)).l, []); await zu(p);
}
{ // Ein Gericht allein fertig: Bewertung wie bisher
  const p = await auf(); await koche(p, W); await tipp(p, "#kw"); await tipp(p, "#kw"); await tipp(p, "#kw"); await p.waitForTimeout(300); ist("alte Bewertung", [await p.textContent(".blatt h2"), (await p.$$(".sterne button")).length, await hash(p)], ["Guten Appetit!", 5, "#r-" + W]); await zu(p);
}
{ // Alter Speicher bis v6.7.1, Timer gehört zu einem zweiten Gericht
  const p = await auf({ "rk-timers": { c: { id: F, i: 3 }, t: [{ key: C + ":2", label: "Kakao-Haselnuss-Crumble: Backen", end: Date.now() + 3e5, paused: false, left: 780, done: false, step: 2 }] } }); ist("alter Stand", (await p.$$eval(".weiter", l => l.map(x => x.textContent.trim()))).map(x => x.match(/Schritt.*/)[0]), ["Schritt 4 von 7", "Schritt 3 von 4"]); await zu(p);
  const q = await auf({ "rk-timers": { c: { id: F, i: 3 }, t: [] } }); ist("nur eins: Karte wie bisher", (await q.textContent(".weiter")).trim(), "WeiterkochenFeldsalat mit Birne, Walnuss und Schalotten, Schritt 4 von 7"); await zu(q);
}
{ // Timer läuft ab, während ein anderes Gericht offen ist
  const p = await auf({ "rk-timers": { c: { id: F, i: 3 }, l: [{ id: C, i: 3 }, { id: F, i: 3 }], f: [], t: [{ key: C + ":2", label: "Kakao-Haselnuss-Crumble: Backen", end: Date.now() + 2500, paused: false, left: 780, done: false, step: 2 }] } }, { hash: "#koch-" + F }); await p.waitForSelector("#azum", { timeout: 6000 }); ist("Reiter meldet", (await reiter(p))[0], "Zeit um"); await tipp(p, "#azum"); ist("Zum Schritt", [await hash(p), await schritt(p)], ["#koch-" + C, "Schritt 3 von 4"]); await foto(p, "zeitum"); ist("Zeit um lesbar", await p.$eval(".gerichte .um", b => getComputedStyle(b).backgroundColor !== getComputedStyle(b).color && getComputedStyle(b).backgroundColor !== "rgb(255, 255, 255)")); ist("Feldsalat unverändert", (await st(p)).l[1], { id: F, i: 3 });
  await tipp(p, `[data-topf="${C}"]`); ist("aktiver Reiter öffnet Blatt", await p.textContent(".blatt h2"), "Kakao-Haselnuss-Crumble"); await tipp(p, "#gende"); ist("beendet", [(await st(p)).l.length, await hash(p)], [1, "#koch-" + F]); await tipp(p, "#hinweis button"); ist("wieder da", [(await st(p)).l.length, await hash(p)], [2, "#koch-" + C]); await zu(p);
}
{ // Gäste-Menü: Alles kochen mit Portionen
  const menu = { items: [C, F, W, O, M].map(id => ({ id, p: 9 })), guests: 9, date: "", time: "19:00" }, p = await auf({ bakebook3: { menu, shop: [], ratings: {}, portions: {} } }, { hash: "#gaeste" }); await foto(p, "gaeste"); await tipp(p, "#gkochen");
  ist("vier angehakt", (await p.$$('[data-mk][aria-checked="true"]')).length, 4); ist("fünf zur Wahl", (await p.$$("[data-mk]")).length, 5); await foto(p, "auswahl"); const rest = await p.$('[data-mk][aria-checked="false"]'); await rest.click(); ist("fünf gesperrt", await p.isDisabled("#mkja"), true); await p.click(`[data-mk="${M}"]`); ist("vier geht", (await p.textContent("#mkja")), "4 Gerichte kochen"); await tipp(p, "#mkja");
  ist("vier laufen", (await st(p)).l.length, 4); ist("Portionen übernommen", await p.evaluate(i => JSON.parse(localStorage.getItem("bakebook3")).portions[i], F), 9); ist("abgewähltes nicht dabei", (await st(p)).l.some(x => x.id === M), false);
  const g = await p.evaluate(i => { location.hash = "koch-" + i; const r = BY_ID[i]; return factor(r); }, F); ist("Faktor 9/6", g, 1.5);
  await p.evaluate(() => { location.hash = "gaeste"; }); await p.waitForTimeout(150); await tipp(p, "#gkochen"); ist("Platz voll", [await p.isDisabled("#mkja"), await p.textContent("#mkja")], [true, "Es laufen schon 4 Gerichte"]); await zu(p);
}
for (const [n, vp, dunkel] of [["klein", [360, 640], false], ["nacht", [390, 844], true], ["tablet", [1024, 768], false]]) {
  const p = await auf({ "rk-timers": { c: { id: O, i: 1 }, l: [{ id: C, i: 2 }, { id: F, i: 3 }, { id: "rote-bete-ziegenkaese", i: 0 }, { id: O, i: 1 }], f: [], t: [{ key: C + ":2", label: "Crumble: Backen", end: Date.now() + 74e4, paused: false, left: 780, done: false, step: 2 }, { key: O + ":1", label: "Orangen: Einkochen", end: 0, paused: true, left: 300, done: false, step: 1 }, { key: F + ":1", label: "Feldsalat: Walnüsse rösten", end: Date.now() - 9e3, paused: false, left: 480, done: true, ok: true, step: 1 }] } }, { hash: "#koch-" + O, vp, dunkel }); await foto(p, n);
  ist(n + ": Lesefläche bleibt", await p.$eval(".mitte", e => e.clientHeight >= 180), true); ist(n + ": kein Überlauf", await p.$$eval(".gerichte button", l => l.every(b => b.scrollWidth <= b.clientWidth)), true); await zu(p);
}
console.log(`${ok} Prüfungen ok, ${rot} Fehler`); await br.close(); process.exit(rot ? 1 : 0);
