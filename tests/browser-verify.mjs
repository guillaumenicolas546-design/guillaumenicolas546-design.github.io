// Vérification navigateur de bout en bout (Playwright) : charge l'appli dans un vrai Chromium,
// branche un faux client OAuth Google (GIS) et une fausse API Drive v3, puis rejoue le parcours
// complet : connexion silencieuse, chargement des séries, tuiles avec couverture, épisode,
// lecture avec barre horloge, seek, pause/reprise, mode interactif.
// Aucune requête ne part chez Google : tout est intercepté et servi par ce script.
// Usage :
//   node tests/browser-verify.mjs                                  -> sert le dépôt local et teste http://127.0.0.1:<port>
//   node tests/browser-verify.mjs --url https://SITE [--expect-version 1.2.19] [--wait-deploy 480]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = path.resolve(HERE, '..');

// ---------- args ----------
const args = process.argv.slice(2);
function argVal(name, dflt){ const i = args.indexOf(name); return i >= 0 ? args[i+1] : dflt; }
const OPT_URL = args.includes('--url') ? argVal('--url') : null;
const EXPECT_VERSION = argVal('--expect-version', null);
const WAIT_DEPLOY = parseInt(argVal('--wait-deploy', '0'), 10);

// ---------- fausses données Drive ----------
const FOLDER_HISTOIRES = 'FOLDER_HISTOIRES';
const SERIE_LYA = 'SERIE_LYA';
const SAISON1 = 'SAISON1';
const EP01 = 'EP01';
const AUDIO_DIR = 'AUDIO_DIR';
const SERIE_JSON = 'SERIE_JSON';
const META_JSON = 'META_JSON';
const COVER_SERIE = 'COVER_SERIE';
const COVER_EP = 'COVER_EP';
const COVER_SAISON = 'COVER_SAISON';
const AUDIO_X = 'AUDIO_X';
const FOLDER = 'application/vnd.google-apps.folder';

const SERIE_DATA = { titre: 'Lya et même', categorie: 'aventure', age: 4, interactif: true, art: '🤖', gradient: ['#ffb4a2', '#ff9f6e'], resume: 'Une machine à merveilles dans le grenier.', couverture: 'cover.jpg', saisons: [{ num: 1, titre: 'La forêt de Varades' }] };
const META_DATA = { label: 'S1:E1', titre: 'Le grenier magique', type: 'interactif', duree: 600, start: 's1', nodes: {
  s1: { texte: 'Dans le grenier, une grosse boîte ronronne. Que choisis-tu ?', audio: 'audio/x.mp3', choix: [ { label: 'Une cabane', to: 'fin', ic: '⭐' } ] },
  fin: { texte: 'FIN. La machine ronronne de bonheur.', audio: 'audio/x.mp3', choix: [] }
} };

// 1x1 PNG transparent (vraie image : naturalWidth > 0)
const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

// WAV 8 bits mono 8 kHz de `seconds` de silence (vrai fichier audio décodable par Chromium)
function wavBytes(seconds){
  const rate = 8000, n = Math.floor(seconds * rate);
  const data = Buffer.alloc(n, 128);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + n, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate, 28); h.writeUInt16LE(1, 32); h.writeUInt16LE(8, 34);
  h.write('data', 36); h.writeUInt32LE(n, 40);
  return Buffer.concat([h, data]);
}
const WAV_30S = wavBytes(30);

// ---------- serveur statique local ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
function startServer(root){
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || !fs.statSync(f).isFile()){ res.writeHead(404); res.end('404'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => resolve({ srv, url: 'http://127.0.0.1:' + srv.address().port })));
}

// ---------- attente du déploiement Pages ----------
async function waitDeploy(base, version, maxSec){
  const t0 = Date.now();
  while ((Date.now() - t0) / 1000 < maxSec){
    try{
      const r = await fetch(base + '/version.txt?nocache=' + Date.now());
      const v = (await r.text()).trim();
      if (v === version){ console.log('Déploiement confirmé : version.txt en ligne = ' + v); return true; }
    }catch(e){}
    await new Promise(r => setTimeout(r, 10000));
  }
  return false;
}

// ---------- résultat ----------
const R = [];
let LAST_STEP = 'boot';
const PHASE = process.env.VERIFY_PHASE || ''; // si renseigné, le parcours s'arrête (finish) au step() de même nom
function check(name, cond){ R.push([name, !!cond]); console.log((cond ? 'PASS' : 'FAIL') + '  ' + name); }
function step(s){ LAST_STEP = s; console.log('STEP ' + s); if (PHASE && s === PHASE){ console.log('PHASE STOP at ' + s); finish(); } }

async function main(){
  const { chromium } = await import('playwright');

  let base = OPT_URL, srv = null;
  if (!base){
    const s = await startServer(ROOT);
    srv = s.srv; base = s.url;
    console.log('Serveur local : ' + base);
  }
  if (EXPECT_VERSION && WAIT_DEPLOY){
    const ok = await waitDeploy(base, EXPECT_VERSION, WAIT_DEPLOY);
    if (!ok){ console.log('version.txt en ligne toujours différent de ' + EXPECT_VERSION + ' après ' + WAIT_DEPLOY + ' s'); }
  }

  // cohérence version servie
  const html = await (await fetch(base + '/index.html?nocache=' + Date.now())).text();
  const vt = (await (await fetch(base + '/version.txt?nocache=' + Date.now())).text()).trim();
  const mVer = html.match(/APP_VERSION:\s*'([^']*)'/);
  check('version.txt (' + vt + ') == APP_VERSION servie (' + (mVer && mVer[1]) + ')', mVer && mVer[1] === vt);
  if (EXPECT_VERSION) check('version déployée == ' + EXPECT_VERSION, vt === EXPECT_VERSION);

  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 420, height: 800 } });
  const page = await ctx.newPage();
  const click = async (sel) => { step('click ' + sel); await page.click(sel); };

  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });

  // synthèse vocale en puits (ne termine jamais) : la barre doit rester pilotée par l'horloge murale
  await page.addInitScript(() => {
    window.speechSynthesis = { cancel(){}, speak(){}, pause(){}, resume(){}, getVoices(){ return []; } };
  });

  // interception de tout Google : faux GIS + fausse API Drive v3
  // (vrai navigateur = cross-origin : preflight OPTIONS + en-têtes CORS obligatoires sur chaque reponse mockée)
  const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'authorization,content-type' };
  const apiCalls = [];
  let driveBlocked = false; // test: simule Drive coupé pour prouver la restauration des covers depuis CacheStorage
  const mediaIds = [];
  await page.route('**/*', (route) => {
    const u = route.request().url();
    if (!u.includes('googleapis.com') && !u.includes('accounts.google.com')) return route.continue();
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const url = new URL(u);
    const json = (obj, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { ...CORS }, body: JSON.stringify(obj) });
    const bin = (buf, type) => route.fulfill({ status: 200, contentType: type, headers: { ...CORS }, body: buf });
    if (url.hostname === 'accounts.google.com' && url.pathname === '/gsi/client'){
      return route.fulfill({ status: 200, contentType: 'application/javascript', headers: { ...CORS }, body:
        'window.__gsi=[];window.google=window.google||{};google.accounts={oauth2:{initTokenClient:function(cfg){return{requestAccessToken:function(o){window.__gsi.push({prompt:o&&o.prompt,login_hint:o&&o.login_hint,init_hint:cfg&&cfg.login_hint});setTimeout(function(){cfg.callback({access_token:"fake-token",expires_in:3600});},20);}};}}};' });
    }
    if (url.pathname === '/oauth2/v3/userinfo') return json({ email: 'testeur@example.com', name: 'Testeur' });
    if (url.pathname === '/drive/v3/about') return json({ user: { emailAddress: 'testeur@example.com', displayName: 'Testeur' } });
    if (url.pathname.startsWith('/upload/drive/v3/files')) return json({ id: 'UPLOAD_OK', name: 'profiles.json' });
    if (url.pathname.startsWith('/drive/v3/files/') && url.searchParams.get('alt') === 'media'){
      const id = url.pathname.split('/').pop();
      mediaIds.push(id);
      if (id === SERIE_JSON) return json(SERIE_DATA);
      if (id === META_JSON) return json(META_DATA);
      if (id === COVER_SERIE || id === COVER_EP || id === COVER_SAISON) return bin(PNG_1PX, 'image/png');
      if (id === AUDIO_X) return bin(WAV_30S, 'audio/wav');
      return json({ error: { message: 'fichier inconnu ' + id } }, 404);
    }
    if (url.pathname === '/drive/v3/files'){
      if (driveBlocked) return json({ error: { message: 'Drive bloqué (test cache covers)' } }, 403);
      const q = url.searchParams.get('q') || '';
      apiCalls.push(decodeURIComponent(u));
      let files = [];
      if (q.includes("'root' in parents")) files = [{ id: FOLDER_HISTOIRES, name: 'Histoires', mimeType: FOLDER }];
      else if (q.includes("'" + FOLDER_HISTOIRES + "' in parents")) files = [{ id: SERIE_LYA, name: 'lya-et-meme', mimeType: FOLDER }];
      else if (q.includes("'" + SERIE_LYA + "' in parents")) files = [
        { id: SERIE_JSON, name: 'serie.json', mimeType: 'application/json' },
        { id: COVER_SERIE, name: 'cover.jpg', mimeType: 'image/jpeg' },
        { id: SAISON1, name: 'saison-1', mimeType: FOLDER }];
      else if (q.includes("'" + SAISON1 + "' in parents")) files = [
        { id: COVER_SAISON, name: 'cover.jpg', mimeType: 'image/jpeg' },
        { id: EP01, name: 'ep-01', mimeType: FOLDER }];
      else if (q.includes("'" + EP01 + "' in parents")) files = [
        { id: META_JSON, name: 'meta.json', mimeType: 'application/json' },
        { id: COVER_EP, name: 'cover.jpg', mimeType: 'image/jpeg' },
        { id: AUDIO_DIR, name: 'audio', mimeType: FOLDER }];
      else if (q.includes("'" + AUDIO_DIR + "' in parents")) files = [{ id: AUDIO_X, name: 'x.mp3', mimeType: 'audio/mpeg' }];
      else files = []; // appdata, Flaam, etc.
      return json({ files });
    }
    return json({ error: { message: 'endpoint non mocké: ' + u } }, 404);
  });

  // ---------- parcours ----------
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForSelector('#s-profils.on', { timeout: 15000 });
  check('écran profils au démarrage', true);
  await page.waitForTimeout(1800); // laisse la reconnexion silencieuse automatique se faire (aucun compte en localStorage à ce stade)
  check('reconnexion silencieuse tentée automatiquement au démarrage, même sans compte enregistré', apiCalls.length > 0);

  // pose un compte en localStorage puis recharge : la reconnexion silencieuse doit se lancer toute seule
  await page.evaluate(() => {
    const k = 'histoires.v1';
    let s = {}; try { s = JSON.parse(localStorage.getItem(k) || '{}'); } catch(e){}
    s.account = 'testeur@example.com'; s.needReconnect = false;
    localStorage.setItem(k, JSON.stringify(s));
  });
  await page.reload({ waitUntil: 'load' });

  // sélectionne un profil (écran s-home visible), puis attend la tuile rendue par la reconnexion silencieuse
  await page.waitForSelector('#s-profils.on', { timeout: 15000 });
  await click('[data-testid="prof-anelia"]');
  await page.waitForSelector('#s-home.on', { timeout: 5000 });

  let tileOk = true;
  try { await page.waitForSelector('[data-testid="tile-' + SERIE_LYA + '"]', { timeout: 25000 }); }
  catch(e){
    tileOk = false;
    const diag = await page.evaluate(() => (typeof runDiag === 'function') ? runDiag() : 'runDiag absent');
    String(diag).split('\n').forEach(l => console.log('DIAG ' + l));
    const dom = await page.evaluate(() => ({
      tiles: document.querySelectorAll('.tile').length,
      tileIds: [...document.querySelectorAll('.tile')].map(t => t.dataset.testid),
      carSeries: ((document.getElementById('car-series') || {}).innerHTML || '').slice(0, 300),
      ecranActif: (document.querySelector('.screen.on') || {}).id,
      seriesLen: (typeof S !== 'undefined' && S.series) ? S.series.length : 'S?',
      seriesId: (typeof S !== 'undefined' && S.series && S.series[0]) ? S.series[0].id : 'none',
      cat: (typeof S !== 'undefined') ? S.cat : '?',
      profil: (typeof S !== 'undefined') ? S.profil : '?'
    }));
    console.log('RESULT-FAIL-DOM ' + JSON.stringify(dom));
    console.log('RESULT-FAIL-API ' + apiCalls.length + ' appels: ' + apiCalls.slice(0, 20).join(' || '));
    console.log('RESULT-FAIL-JS ' + (errors.join(' | ') || '(aucune)'));
    String(diag).split('\n').forEach(l => console.log('DIAG ' + l));
  }
  check('connexion silencieuse + série Drive affichée (tuile lya-et-meme)', tileOk);
  if (!tileOk){ finish(); return; }

  // GIS : jamais de prompt=consent (aucun popup/sélecteur de compte automatique), et login_hint du compte connu après amorçage
  const gsi = await page.evaluate(() => window.__gsi || []);
  check('GIS: ' + gsi.length + ' appel(s), aucun avec prompt=consent (jamais de sélecteur de compte auto)', gsi.length > 0 && gsi.every(c => c.prompt !== 'consent'));
  check('GIS: appel silencieux avec login_hint du compte connu (testeur@example.com) dans initTokenClient et requestAccessToken', gsi.some(c => c.login_hint === 'testeur@example.com' && c.init_hint === 'testeur@example.com'));
  const acct = await page.evaluate(() => (typeof S !== 'undefined') ? S.account : '?');
  check('compte : email lu via Drive about?fields=user, S.account = ' + acct, acct === 'testeur@example.com');

  // covers persistées en CacheStorage après le chargement Drive, puis restaurées au rechargement même avec Drive coupé
  let cacheKeys = -1;
  try {
    await page.waitForFunction(async () => { try { const c = await caches.open('histoires-covers-v1'); return (await c.keys()).length >= 3; } catch(e) { return false; } }, null, { timeout: 10000, polling: 250 });
    cacheKeys = await page.evaluate(async () => { try { const c = await caches.open('histoires-covers-v1'); return (await c.keys()).length; } catch(e) { return -1; } });
  } catch(e) {}
  check('covers persistées en CacheStorage après chargement Drive (' + cacheKeys + ' entrées)', cacheKeys >= 3);
  step('covers');
  driveBlocked = true;
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#s-profils.on', { timeout: 15000 });
  await click('[data-testid="prof-anelia"]');
  await page.waitForSelector('#s-home.on', { timeout: 5000 });
  let restoredOk = false;
  try {
    await page.waitForFunction((id) => {
      const tile = document.querySelector('[data-testid="tile-' + id + '"]');
      const cov = tile && tile.querySelector('.cov');
      const bg = (cov && cov.style.backgroundImage) || '';
      return /url\(["']?(data:image|https?:)/.test(bg);
    }, SERIE_LYA, { timeout: 8000 });
    restoredOk = true;
  } catch(e) {}
  check('rechargement avec Drive bloqué : cover de la tuile restaurée depuis CacheStorage dès l\'accueil (pas de repli cartoon)', restoredOk);
  step('restored');
  driveBlocked = false;
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#s-profils.on', { timeout: 15000 });
  await click('[data-testid="prof-anelia"]');
  await page.waitForSelector('#s-home.on', { timeout: 5000 });
  await page.waitForSelector('[data-testid="tile-' + SERIE_LYA + '"]', { timeout: 25000 });

  // la tuile rend la cover en background-image d'un span .cov (pas une balise img) :
  // on extrait l'url (blob:) et on vérifie que l'image se décode vraiment
  let coverOk = false;
  try {
    await page.waitForFunction((id) => {
      const tile = document.querySelector('[data-testid="tile-' + id + '"]');
      const cov = tile && tile.querySelector('.cov');
      return !!(cov && cov.style.backgroundImage && cov.style.backgroundImage.includes('url('));
    }, SERIE_LYA, { timeout: 8000 });
    const dec = await page.evaluate(async (id) => {
      const tile = document.querySelector('[data-testid="tile-' + id + '"]');
      const cov = tile && tile.querySelector('.cov');
      const bg = (cov && cov.style.backgroundImage) || '';
      const m = bg.match(/url\(["']?(.*?)["']?\)/);
      if (!m || !m[1]) return 'pas de background-image';
      const url = m[1];
      return await new Promise((res) => {
        const im = new Image();
        im.onload = () => res('decode OK ' + im.naturalWidth + 'x' + im.naturalHeight + ' src=' + url.slice(0, 50));
        im.onerror = () => res('ERREUR decode src=' + url.slice(0, 60));
        im.src = url;
        setTimeout(() => res('timeout decode src=' + url.slice(0, 60)), 5000);
      });
    }, SERIE_LYA);
    console.log('DIAG cover-decode: ' + dec);
    coverOk = /^decode OK/.test(String(dec));
  } catch(e) { coverOk = false; }
  check('couverture de la série chargée (cover.jpg -> blob décodé)', coverOk);

  // une image par saison/thème : le dossier saison-1 porte son propre cover.jpg, taggé sur la saison et les épisodes
  const sai = await page.evaluate(() => { const s = (S.series || [])[0]; return s ? { nsai: (s.saisons || []).length, saiCover: !!(s.saisons && s.saisons[0] && s.saisons[0].coverUrl), saiTitre: (s.saisons && s.saisons[0] && s.saisons[0].titre) || '', epSaison: (s.episodes && s.episodes[0] && s.episodes[0].saison) } : null; });
  check('saison chargée depuis le serie.json + dossier saison-1 (titre « ' + (sai && sai.saiTitre) + ' »), cover de saison présente', !!sai && sai.nsai === 1 && sai.saiCover === true && sai.saiTitre === 'La forêt de Varades');
  check('cover de la saison demandée au Drive (médias servis: ' + mediaIds.join(',') + ')', mediaIds.includes(COVER_SAISON));
  check('épisode tagué saison=1', !!sai && sai.epSaison === 1);
  const ordOk = await page.evaluate(() => { const s=(S.series||[]).find(x=>x.titre&&/Lya et M/.test(x.titre)); if(!s) return {n:0, ok:false, labels:''}; const ks=(s.episodes||[]).map(e=>epTriKey(e)); let ok=ks.length>0; for(let i=1;i<ks.length;i++){ if(ks[i][0]<ks[i-1][0] || (ks[i][0]===ks[i-1][0] && ks[i][1]<ks[i-1][1])) ok=false; } return {n:ks.length, ok, labels:(s.episodes||[]).map(e=>e.label||e.titre).join(',')}; });
  check('épisodes de la série triés du 1er au dernier (' + ordOk.labels + ')', ordOk.ok && ordOk.n >= 1);
  step('serie');

  await click('[data-testid="tile-' + SERIE_LYA + '"]');
  await page.waitForSelector('#s-serie.on', { timeout: 5000 });
  check('ouverture de la série (écran s-serie)', true);
  const chipInfo = await page.evaluate((id) => ({ chips: document.querySelectorAll('#saison-chips .chip').length, eps: document.querySelectorAll('#ep-carrousel .epitem').length, tileSaison: (document.querySelector('[data-testid="tile-' + id + '"]') || { dataset: {} }).dataset.saison }), SERIE_LYA);
  check('tuile porte data-saison=1, 1 seule saison -> pas de puces, carrousel filtré (eps=' + chipInfo.eps + ')', String(chipInfo.tileSaison) === '1' && chipInfo.chips === 0 && chipInfo.eps >= 1);

  await page.waitForSelector('[data-testid="ep-' + EP01 + '"]', { timeout: 5000 });
  await click('[data-testid="ep-' + EP01 + '"]');
  await page.waitForSelector('#s-player.on', { timeout: 5000 });
  check('ouverture de l\'épisode (écran s-player)', true);

  await click('#bigbtn'); // play
  await page.waitForTimeout(1600);
  let st = await page.evaluate(() => ({ v: +document.getElementById('pbar').value, t: document.getElementById('tcur').textContent, dur: audio.duration || (typeof waBuf!=='undefined'&&waBuf?waBuf.duration:0), src: !!audio.src || (typeof waActive!=='undefined'&&waActive) }));
  check('lecture lancée : audio.src posé et durée lue (' + st.dur + ' s)', st.src && st.dur > 0);
  check('barre avance en lecture (tcur=' + st.t + ', pbar=' + st.v + ')', st.v > 0 && st.t !== '00:00');
  const tot = await page.evaluate(() => ({ ttot: document.getElementById('ttot').textContent, max: +document.getElementById('pbar').max }));
  check('durée de barre = durée réelle du mp3 (ttot=' + tot.ttot + ', max=' + tot.max + '), pas ep.duree=600', tot.ttot === '00:30' && tot.max === 30);
  const hr = await page.evaluate(() => epLabelHR('S1:E1'));
  check('libellé épisode lisible (S1:E1 -> ' + hr + ')', hr === 'Saison 1 épisode 1');
  const labPos = await page.evaluate(() => getComputedStyle(document.querySelector('.tile .lab')).position);
  check('tuile: le label est hors de l\'image (position=' + labPos + ')', labPos === 'static');
  step('bar');

  await page.evaluate(() => seek(10));
  st = await page.evaluate(() => ({ t: document.getElementById('tcur').textContent, ct: audio.src ? audio.currentTime : (typeof waPos==='function' ? waPos() : 0) }));
  check('seek(10) -> tcur=00:10 et position=' + st.ct.toFixed(1), st.t === '00:10' && Math.abs(st.ct - 10) < 3);

  await page.waitForTimeout(1200);
  const t2 = await page.evaluate(() => document.getElementById('tcur').textContent);
  check('barre continue après seek (tcur=' + t2 + ')', t2 > '00:10');

  // drag tactile simulé : pendant le drag le tick ne doit pas écraser le pouce, et input applique le seek
  await page.evaluate(() => { const b = document.getElementById('pbar'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
  const dragBefore = await page.evaluate(() => +document.getElementById('pbar').value);
  await page.waitForTimeout(700); // ticks en cours, barDrag=true
  const dragFrozen = await page.evaluate(() => +document.getElementById('pbar').value);
  check('pendant le drag, le tick n\'écrase pas le curseur (' + dragBefore.toFixed(1) + ' -> ' + dragFrozen.toFixed(1) + ')', Math.abs(dragFrozen - dragBefore) < 0.5);
  await page.evaluate(() => { const b = document.getElementById('pbar'); b.value = 15; b.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(700);
  const dragSeek = await page.evaluate(() => ({ v: +document.getElementById('pbar').value, ct: audio.src ? audio.currentTime : (typeof waPos==='function' ? waPos() : 0), t: document.getElementById('tcur').textContent }));
  check('input à 15 pendant le drag : curseur suit (~15) et position≈15 (ct=' + dragSeek.ct.toFixed(1) + ', tcur=' + dragSeek.t + ')', dragSeek.v >= 14 && dragSeek.v <= 17 && Math.abs(dragSeek.ct - 15) < 2);
  await page.evaluate(() => { const b = document.getElementById('pbar'); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); b.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(700);
  const afterRelease = await page.evaluate(() => +document.getElementById('pbar').value);
  check('après le relâchement, le tick reprend depuis la position choisie (~15+, was ' + afterRelease.toFixed(1) + ')', afterRelease >= 14);
  step('drag');

  await click('#bigbtn'); // pause
  const t1 = await page.evaluate(() => document.getElementById('tcur').textContent);
  await page.waitForTimeout(900);
  const t2b = await page.evaluate(() => document.getElementById('tcur').textContent);
  check('pause fige la barre (' + t1 + ' -> ' + t2b + ')', t1 === t2b);

  await click('#bigbtn'); // reprise
  await page.waitForTimeout(1100);
  const t3 = await page.evaluate(() => document.getElementById('tcur').textContent);
  check('reprise continue depuis la position (' + t1 + ' -> ' + t3 + ')', t3 > t1);
  step('pause');

  // mode interactif (à choix)
  await click('[data-testid="player-close"]');
  await page.waitForSelector('#s-home.on', { timeout: 5000 });
  await click('#btn-inter'); // mode choix
  await click('[data-testid="tile-' + SERIE_LYA + '"]');
  await page.waitForSelector('#s-serie.on', { timeout: 5000 });
  await click('[data-testid="ep-' + EP01 + '"]');
  await page.waitForSelector('#s-inter.on', { timeout: 5000 });
  check('mode choix : écran interactif ouvert', true);
  step('click #ibtn (evaluate)');
  await page.evaluate(() => document.getElementById('ibtn').click()); // clic via DOM : le bouton peut être sous le pouce du carrousel selon le viewport
  await page.waitForTimeout(1300);
  const ib = await page.evaluate(() => ({ v: +document.getElementById('ibar').value, t: document.getElementById('itcur').textContent, tot: document.getElementById('ittot').textContent, max: +document.getElementById('ibar').max }));
  check('barre interactif avance (itcur=' + ib.t + ')', ib.v > 0 && ib.t !== '00:00');
  check('barre interactif: durée réelle du mp3 (ittot=' + ib.tot + ', max=' + ib.max + '), pas ep.duree=600', ib.tot === '00:30' && ib.max === 30);
  await page.evaluate(() => seekInter(5));
  const it = await page.evaluate(() => document.getElementById('itcur').textContent);
  check('seekInter(5) -> itcur=00:05', it === '00:05');
  step('inter');

  // régression « sélection vérouillée » : sortir de l'histoire (retour direct page série) puis re-cliquer un épisode
  await page.evaluate(() => { lastOpenAt = 0; }); // neutralise l'anti-zapping pour ce check
  await click('[data-testid="inter-back"]');
  await page.waitForSelector('#s-serie.on', { timeout: 5000 });
  await click('[data-testid="ep-' + EP01 + '"]');
  await page.waitForSelector('#s-inter.on', { timeout: 5000 });
  check('après être sorti d\'une histoire, re-choisir un épisode rouvre l\'histoire (carrousel réarmé)', true);
  await click('[data-testid="inter-back"]');
  await page.waitForSelector('#s-serie.on', { timeout: 5000 });

  // régression v2 -> v3 : aucune requête Drive ne doit contenir title= ou view_url
  const bad = apiCalls.filter(u => /title|view_url/i.test(u));
  check('aucune requête Drive avec des champs v2 (title/view_url) sur ' + apiCalls.length + ' appels', bad.length === 0);
  if (bad.length) console.log('Requêtes fautives :\n' + bad.join('\n'));

  // erreurs js : aucune (on ignore les erreurs réseau bénignes type favicon)
  const realErrors = errors.filter(e => !/favicon|net::ERR_ABORTED.*icon/i.test(e));
  check('aucune erreur JS console/page (' + realErrors.length + ')', realErrors.length === 0);
  if (realErrors.length) console.log(realErrors.join('\n'));

  await browser.close();
  if (srv) srv.close();
  finish();
}

function finish(){
  const fails = R.filter(([, c]) => !c).map(([n]) => n);
  if (fails.length) console.log('RESULT-FAIL ' + fails.join(' ;; '));
  console.log(fails.length ? '\n' + fails.length + ' échec(s) sur ' + R.length : '\nOK : ' + R.length + ' vérifications passées');
  process.exit(fails.length ? 1 : 0);
}

main().catch(e => { console.error('RESULT-FATAL step=' + LAST_STEP + ' :: ' + (e && e.message || e)); console.error(e && e.stack || e); process.exit(1); });
