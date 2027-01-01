/* Römers Küche – Offline-Speicher
   Bei jeder neuen App-Version VERSION hochzählen, dann holen sich alle Geräte die neue Fassung. */
const VERSION = "rk-2027-01-01b";
const CORE = [
  "./",
  "./index.html",
  "./lib/supabase.js",
  "./manifest.webmanifest",
  "./favicon.svg",
  "./favicon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];

/* Zeichnungen: eigener Speicher, damit sie nicht bei jeder Version neu laden.
   Wird ein Bild ausgetauscht, hier die Zahl erhöhen. Neue Rezepte: id ergänzen. */
const BILDER = "rk-bilder-1";
const REZEPTE = ["taste-artischocke-parmaschinken", "taste-rehruecken-pastinake-trauben", "taste-sellerie-apfel-walnuss", "taste-wildente-orange-ingwer", "taste-dorade-avocado-beurre-blanc", "taste-brownie-salzkaramell-kirschen", "feldsalat-birne-walnuss", "walnuss-schalotten-dressing", "orangen-reduktion", "kakao-haselnuss-crumble", "lasagne-spinat-ricotta", "lasagne-klassisch", "lasagne-vegetarisch", "aglio-e-olio", "amerikanische-pancakes", "apfelrotkohl", "arrabbiata", "balsamico-dressing", "baskischer-cheesecake-san-sebasti-n", "beef-rendang", "buldak-ramen", "bulgogi", "buta-no-shogayaki", "cacio-e-pepe", "caesar-dressing", "carbonara", "carnitas-pulled-pork", "chicken-teriyaki", "coq-au-vin", "crepes", "egg-drop-soup", "frische-eierpasta", "galbi-jjim", "gebratener-reis-mit-ei", "geschmorte-short-ribs-mit-kartoffelpueree", "gyoza", "gyudon", "honig-senf", "huenkar-begendi", "izgara-koefte", "japanisches-curry", "joghurt-kraeuter", "kaiserschmarrn", "kalte-fermentation", "karaage", "karniyarik", "kartoffelkloesse-halb-und-halb", "kasseler-braten-mit-sauerkraut", "kimchi-jjigae", "klassische-vinaigrette", "koenigsberger-klopse", "lahmacun", "linseneintopf-mit-mettwurst", "maistortillas", "menemen", "mercimek-corbasi", "miso-suppe", "mousse-au-chocolat", "new-york-cookies", "nikujaga", "okonomiyaki", "onigiri-fuellung-lachs-shiozake", "onigiri-fuellung-okaka", "onigiri-fuellung-shiitake-kombu", "onigiri-fuellung-teriyaki-haehnchen", "onigiri-fuellung-tuna-mayo", "onigiri-reis-grundrezept", "ossobuco-alla-milanese", "oyakodon", "pad-kra-pao", "pad-thai-mit-haehnchen", "parmigiana-di-melanzane", "pasta-gruenkohl-salsiccia-bohnen", "pfannkuchen-klassisch", "pizza-napoletana-langzeitfuehrung", "pizza-ny-style", "pizzasosse-marinara", "pizzasosse-napoletana", "pollo-wuerz-haehnchen", "poolish-vorteig", "puttanesca", "ragu-bolognese", "reibekuchen-rheinisch", "rheinischer-sauerbraten", "rindergulasch", "rinderrouladen", "rotes-thai-curry-mit-haehnchen", "saltimbocca-alla-romana", "schokomousse-obauer", "schweinebraten-mit-kruste", "short-rib-lasagne", "shrimp-gegrillte-garnelen", "steak-tartare", "sticky-toffee-pudding-mit-kaffee-toffee-sauce", "stretch-fold", "tacos-al-pastor", "tahini-dressing", "teigtemperatur-unter-24-c", "tiramisu", "tom-kha-gai", "tom-yum-goong", "tonkatsu", "veggie-avocado-und-bohnen", "weissbrot-focaccia", "weizentortillas", "wildschweinfilet-mit-pfeffersosse", "yakisoba"];
async function bilderHolen(){
  const c = await caches.open(BILDER);
  for (const id of REZEPTE) for (const u of ["./bilder/klein/" + id + ".webp", "./bilder/" + id + ".webp"])
    try { if (!await c.match(u)) await c.add(u); } catch (e) { return; } // offline: beim nächsten Start weiter
}
self.addEventListener("message", e => { if (e.data === "bilder") e.waitUntil(bilderHolen()); });

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== "rk-fonts" && k !== BILDER).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Google Fonts: einmal laden, dann aus dem Speicher
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open("rk-fonts").then(c => c.match(req).then(hit => hit || fetch(req).then(res => { c.put(req, res.clone()); return res; }))));
    return;
  }
  if (url.origin !== location.origin) return;

  // App-Seite: zuerst Netz ohne Browser-Cache (immer neueste Version), offline aus dem Speicher
  if (req.mode === "navigate" || url.pathname.endsWith("/index.html")) {
    e.respondWith(
      fetch(req.url, {cache: "no-store"}).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put("./index.html", copy)); return res; })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Zeichnungen: einmal laden, dann aus dem Speicher
  if (url.pathname.includes("/bilder/")) {
    e.respondWith(caches.open(BILDER).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }

  // Icons und Manifest: zuerst Speicher
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});

// Timer-Alarm: Tippen auf die Benachrichtigung öffnet die App beim richtigen Rezept
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then(list => {
    for (const c of list) { if ("focus" in c) { c.navigate && c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
