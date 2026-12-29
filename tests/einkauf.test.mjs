// Prüft Einkaufsliste und Abgleich mit dem Familienorganizer: ORG=/pfad/familienorganizer node tests/einkauf.test.mjs
// Beide Apps laufen unter ihrer echten Adresse, der Datenbank-Server ist nachgebaut. Alle Daten sind erfunden.
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const KU = join(dirname(fileURLToPath(import.meta.url)), ".."), ORG = process.env.ORG || join(KU, "../familienorganizer"), H = "https://stefanxroemer-bit.github.io";
const typ = { html: "text/html", js: "text/javascript", svg: "image/svg+xml", png: "image/png", webp: "image/webp", woff2: "font/woff2" };
const br = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : {});
const db = { shopping_items: [], todos: [] }; let down = false, pwOk = true, n = 0;
const jwt = (o) => ["{}", JSON.stringify(o), "x"].map((s) => Buffer.from(s).toString("base64url")).join(".");
const sess = { access_token: jwt({ exp: 4e9, sub: "u" }), refresh_token: "r", token_type: "bearer", expires_at: 4e9, expires_in: 1e9, user: { id: "u", email: "a@example.org" } };
const KONTO = { ft_url: "https://abc.supabase.co", ft_key: "sb_test", "sb-abc-auth-token": JSON.stringify(sess) };
async function handle(route) {
  const q = route.request(), u = new URL(q.url()), m = q.method(), t = u.pathname.split("/").pop(), id = u.searchParams.get("id") || "";
  const ok = (b, status = 200) => route.fulfill({ status, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "content-type": "application/json" }, body: JSON.stringify(b) }).catch(() => {});
  if (down) return route.abort(); if (m === "OPTIONS") return ok({});
  if (u.pathname.endsWith("/token")) return pwOk ? ok(sess) : ok({ code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" }, 400);
  if (u.pathname.startsWith("/auth/")) return ok({}); if (!db[t]) return ok({}, 404);
  if (m === "GET") return ok(db[t]);
  if (m === "POST") { for (const r of [].concat(q.postDataJSON())) if (!db[t].some((x) => x.id === r.id)) db[t].push({ done: false, done_at: null, ...r }); return ok([], 201); }
  if (m === "PATCH") { const l = db[t].filter((x) => id === "eq." + x.id); l.forEach((x) => Object.assign(x, q.postDataJSON())); return ok(l); }
  if (m === "DELETE") { db[t] = db[t].filter((x) => !id.includes(x.id)); return ok([]); }
}
async function geraet(ls = {}, vp = [390, 844]) {
  const c = await br.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: true, serviceWorkers: "block", locale: "de-DE", permissions: ["clipboard-read", "clipboard-write"] });
  await c.addInitScript((o) => { if (localStorage.t) return; localStorage.t = 1; for (const k in o) localStorage.setItem(k, o[k]); }, ls);
  await c.route("**/*", async (r) => { const u = new URL(r.request().url()); if (u.hostname === "abc.supabase.co") return handle(r); if (u.origin !== H) return r.abort();
    const p = u.pathname, d = p.startsWith("/BakeBook/") ? KU : ORG, f = p.replace(/^\/[^/]+\//, "") || "index.html"; try { r.fulfill({ body: await readFile(join(d, f)), contentType: typ[f.split(".").pop()] || "text/plain" }); } catch { r.fulfill({ status: 404 }); } });
  return c;
}
const fehler = []; const auf = async (c, pfad) => { const p = await c.newPage(); p.on("pageerror", (e) => fehler.push(pfad + ": " + e.message)); await p.goto(H + pfad); await p.waitForTimeout(700); return p; };
const S = (p) => p.evaluate(() => JSON.parse(localStorage.bakebook3)); const w = (p, t = 800) => p.waitForTimeout(t);
const ok = (a, m) => { console.log(a ? "ok    " + m : "FEHLT " + m); if (!a) n++; };
const namen = () => db.shopping_items.filter((x) => !x.done).map((x) => x.name).sort();
const los = async (p) => { await p.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); }); await w(p); };

/* 1. Umstieg von 6.2, Gänge */
const altS = { shop: [{ id: 1.5, name: "Butter (für die Béchamel)", a: 50, u: "g", from: ["Klassische Lasagne"], p: {}, done: false }, { id: 2.5, name: "Butter", a: 100, u: "g", from: [], done: false }, { id: 3.5, name: "Backpapier", a: 0, u: "", from: [], done: false }, { id: 4, name: "Milch", a: 0, u: "", done: true, from: [] }, { id: 5, name: "Äpfel", a: 0, u: "", from: [], done: false }] };
const h1 = await geraet({ bakebook3: JSON.stringify(altS) }); let p = await auf(h1, "/BakeBook/#einkauf");
ok(JSON.stringify(await p.$$eval("#ekl h2", (l) => l.map((x) => x.textContent))) === JSON.stringify(["Obst & Gemüse", "Kühlregal", "Drogerie & Haushalt", "Im Wagen"]), "alte Liste nach Gängen sortiert");
ok(/Butter\s*150 g/.test(await p.innerText("#ekl")), "alte Butter-Zeilen zusammengezählt");
/* 2. Verbinden mit Code und Login, Tablet daneben */
db.shopping_items.push({ id: "11111111-1111-4111-8111-111111111111", name: "Butter", done: false, created_at: "2026-12-01T00:00:00Z", done_at: null }, { id: "22222222-2222-4222-8222-222222222222", name: "🍌 Bananen", done: false, created_at: "2026-12-01T00:00:01Z", done_at: null });
const tab = await geraet({ ...KONTO }, [1280, 800]), T = await auf(tab, "/Familienorganizer/#einkaufen");
await T.evaluate(() => { document.querySelector("#kuecheCode").click(); }); await w(T, 200); const code = await T.evaluate(() => navigator.clipboard.readText()); ok(code === "https://abc.supabase.co sb_test", "Code aus dem Organizer");
await p.click("#famv"); await p.fill("#famc", code); await p.fill("#famm", "a@example.org"); await p.fill("#famp", "erfunden"); pwOk = false; await p.click("#famja"); await w(p);
ok(/stimmt nicht/.test(await p.innerText("#famfehl")), "falsches Passwort wird gemeldet"); pwOk = true; await p.screenshot({ path: "/tmp/dialog.png" }); await p.click("#famja"); await w(p, 1200);
ok(JSON.stringify(namen()) === JSON.stringify(["Backpapier", "Butter (150 g)", "Äpfel", "🍌 Bananen"]), "erstes Verbinden führt zusammen: " + namen());
ok(!(await p.innerText("#ekl")).includes("Milch"), "Abgehaktes von hier kommt nicht mit");
/* 3. Beide Richtungen */
await los(T); ok(/Butter\s*150 g/.test(await T.innerText("#sfList")), "Tablet zeigt Artikel vom Handy");
const gh = await p.$$eval("#ekl h2", (l) => l.map((x) => x.textContent)), gt = (await T.$$eval("#sfList .aisle", (l) => l.map((x) => x.textContent))); ok(JSON.stringify(gh) === JSON.stringify(gt), "gleiche Gänge auf beiden: " + gt);
await T.fill("#sfInput", "Kaffee"); await T.keyboard.press("Enter"); await w(T); await los(p); ok((await p.innerText("#ekl")).includes("Kaffee"), "Handy zeigt Artikel vom Tablet");
await p.click('.haken:has-text("Kaffee")'); await w(p, 1000); await los(T); ok(await T.locator('#sfList .item[aria-pressed="true"]', { hasText: "Kaffee" }).count() === 1, "Haken vom Handy kommt aufs Tablet");
/* 4. Rezept drauf, Rückgängig lässt Fremdes stehen */
const vorher = namen().join("|"); await p.evaluate(() => { location.hash = "r-lasagne-klassisch"; }); await w(p, 400); await p.click("#aufliste"); await w(p, 900);
const but = namen().find((x) => x.startsWith("Butter")); ok(but !== "Butter (150 g)" && namen().length > 10, "Rezept auf Familienliste, Butter addiert: " + but); ok(!namen().some((x) => /wasser/i.test(x)), "kein Wasser auf der Liste");
db.shopping_items.push({ id: "33333333-3333-4333-8333-333333333333", name: "Von Kiara", done: false, created_at: new Date().toISOString(), done_at: null }); await los(p);
await p.click("#hinweis button"); await w(p, 900); ok(namen().join("|") === [...vorher.split("|"), "Von Kiara"].sort().join("|"), "Rückgängig nimmt nur das Rezept zurück: " + namen());
await p.click("#aufliste"); await w(p, 900); await los(T); await T.screenshot({ path: "/tmp/tablet.png" }); await p.evaluate(() => { location.hash = "einkauf"; }); await w(p); await p.screenshot({ path: "/tmp/handy.png", fullPage: true });
/* 5. Offline, Neustart, Nachholen */
down = true; await p.fill("#neuart", "Zahnpasta"); await p.keyboard.press("Enter"); await w(p, 9000); ok(/gemerkt/.test(await p.innerText("#famz")), "ohne Server gemerkt: " + await p.innerText("#famz"));
await p.reload(); await w(p); ok((await p.innerText("#ekl")).includes("Zahnpasta"), "nach Neustart noch da"); down = false; await p.reload(); await w(p, 1500); ok(namen().includes("Zahnpasta"), "später nachgeholt");
/* 6. Ohne Login nie leeren */
const anz = (await S(p)).shop.length; await p.evaluate(() => { localStorage.removeItem("sb-abc-auth-token"); }); const vor = db.shopping_items.length; await p.reload(); await w(p, 1200);
ok((await S(p)).shop.length === anz && db.shopping_items.length === vor && /Anmeldung/.test(await p.innerText("#famz")), "abgelaufene Anmeldung löscht nichts");
await p.click("#famz"); await p.fill("#famm", "a@example.org"); await p.fill("#famp", "erfunden"); await p.click("#famja"); await w(p, 1200); ok(/gleich/.test(await p.innerText("#famz")) && db.shopping_items.length === vor, "neu anmelden, nichts doppelt");
/* 7. Tablet: Küche im Organizer */
await T.evaluate(() => { location.hash = "kochen"; }); await w(T, 1500); const f = T.frames().find((x) => x.url().includes("BakeBook")); await f.click('[data-go="einkauf"]'); await w(T, 400); ok(await T.evaluate(() => document.body.classList.contains("m-shop")), "Einkauf in der Küche öffnet die Familienliste");
/* 8. Android: Organizer im selben Browser angemeldet, ein Tipper genügt */
const an = await geraet({ ...KONTO }), A = await auf(an, "/BakeBook/#einkauf"); await A.click("#famv"); ok(await A.$("#famp") === null, "schon angemeldet: kein Passwort nötig"); await A.click("#famja"); await w(A, 1200); ok((await A.innerText("#ekl")).includes("Zahnpasta"), "zweites Handy hat die Liste");
await A.click('.haken:has-text("Zahnpasta")'); await w(A, 1000); await A.click("#erl"); await w(A, 900); ok(!db.shopping_items.some((x) => x.name === "Zahnpasta"), "Erledigte löschen wirkt überall");
await los(p); ok(!(await p.innerText("#ekl")).includes("Zahnpasta"), "auch auf dem ersten Handy");
/* 9. Trennen */
const v9 = db.shopping_items.length; await A.click("#mehr"); await A.click("text=Familienliste trennen"); await w(A); await A.fill("#neuart", "Nur hier"); await A.keyboard.press("Enter"); await w(A); ok(db.shopping_items.length === v9 && await A.evaluate(() => !!localStorage["sb-abc-auth-token"]), "getrennt, Organizer bleibt angemeldet");
ok(!fehler.length, "keine Skriptfehler " + fehler); console.log(n ? n + " Fehler" : "Alles bestanden"); await br.close(); process.exit(n ? 1 : 0);
