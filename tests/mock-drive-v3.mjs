// Test local : rejoue drive.loadSeries() contre un mock de l'API Drive v3
// qui se comporte comme la vraie v3 : toute requête q ou fields contenant
// "title" (champ v2) ou "view_url" renvoie HTTP 400. Usage : node tests/mock-drive-v3.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('.', import.meta.url));
const html = fs.readFileSync(dir + '../index.html', 'utf8');
const m = html.match(/<script>([\s\S]*?)<\/script>/);
const appScript = m[1];
const shim = fs.readFileSync(dir + 'shim.js', 'utf8');

// --- faux système de fichiers Drive (ids réels du dossier Histoires) ---
const FOLDER = 'application/vnd.google-apps.folder';
const HID = '1YcCUdtYut01KzfuYZIwqFArMHqRtK2yx';
const LYA = '1G5vdU8LMLAIWVSMbq3uV9i1SP01SuyWp';
const MACHINE = '1mYHXMqPOZStDB81MenatOocvp7Oz9lyj';
const LYA_SJ = '1RN-tCBb9e-4cIW9cIBtQjWqpXeSfnqTu';
const LYA_COVER = '1CexYpJmmYRPvHQI5Szrhq20kLxu7MIlU';
const LYA_S1 = '15MjH1zP0DSsk5HHuQuffsUiftEMEwrAs';
const LYA_S1_COVER = 'LYA_S1_COVER';
const LYA_EP1 = '1TPhd5q9QFqmyhRfxto6AkUruAi1eqq6f';
const LYA_EP2 = 'LYA_EP2';
const LYA_EP3 = 'LYA_EP3';
const LYA_META2 = 'LYA_META2';
const LYA_META3 = 'LYA_META3';
const LYA_EP_COVER = '1etUAihGs_CvAJ9PGL5zr4trHDg4wV4xC';
const LYA_META = '1f1DgczfkCRidcU3Rpet63ffScq8AqRtk';
const LYA_AUDIO = '1-bZ0DsqEDO95TkwTQAIdpMhy_2aVSqjn';
const MACH_SJ = '1owWPEUmVOIWgRBoiGvIsWYkxGxBOaxFr';
const MACH_COVER = '1byCbnRUC1vZTC6a65cOeqn2OrhpR5pDn';
const MACH_S1 = '1HsIJKzf-f6T594dByg84mxF-G6KP1fmz';
const MACH_EP1 = '1MZOp7naxizQEzmJUlZMHyAwaSs3rtMzR';
const MACH_META = '1MQATHYWYo-GIijXlUfLE33nLbHoncGJa';
const AD_PROFILES = 'AD_PROFILES', AD_SETTINGS = 'AD_SETTINGS';
const kids = {
  root: [ { id: HID, name: 'Histoires', mimeType: FOLDER } ],
  appdata: [ { id: AD_PROFILES, name: 'profiles.json', mimeType: 'application/json' }, { id: AD_SETTINGS, name: 'settings.json', mimeType: 'application/json' } ],
  [HID]: [
    { id: LYA, name: 'lya-et-meme', mimeType: FOLDER },
    { id: MACHINE, name: 'lya-et-la-machine-a-merveilles', mimeType: FOLDER },
  ],
  [LYA]: [
    { id: LYA_COVER, name: 'cover.jpg', mimeType: 'image/jpeg', size: '491772' },
    { id: LYA_SJ, name: 'serie.json', mimeType: 'application/json', size: '728' },
    { id: LYA_S1, name: 'saison-1', mimeType: FOLDER },
  ],
  [MACHINE]: [
    { id: MACH_COVER, name: 'cover.jpg', mimeType: 'image/jpeg' },
    { id: MACH_SJ, name: 'serie.json', mimeType: 'application/json' },
    { id: MACH_S1, name: 'saison-1', mimeType: FOLDER },
  ],
  [LYA_S1]: [ { id: LYA_S1_COVER, name: 'cover.jpg', mimeType: 'image/jpeg' }, { id: LYA_EP3, name: 'ep-03', mimeType: FOLDER }, { id: LYA_EP1, name: 'ep-01', mimeType: FOLDER }, { id: LYA_EP2, name: 'ep-02', mimeType: FOLDER } ], // ordre quelconque, comme l'API Drive
  [MACH_S1]: [ { id: MACH_EP1, name: 'ep-01', mimeType: FOLDER } ],
  [LYA_EP1]: [
    { id: LYA_EP_COVER, name: 'cover.jpg', mimeType: 'image/jpeg' },
    { id: LYA_META, name: 'meta.json', mimeType: 'application/json' },
    { id: LYA_AUDIO, name: 'audio', mimeType: FOLDER },
  ],
  [MACH_EP1]: [ { id: MACH_META, name: 'meta.json', mimeType: 'application/json' } ],
  [LYA_EP2]: [ { id: LYA_META2, name: 'meta.json', mimeType: 'application/json' } ],
  [LYA_EP3]: [ { id: LYA_META3, name: 'meta.json', mimeType: 'application/json' } ],
  [LYA_AUDIO]: [
    { id: 'a-s1', name: 's1.mp3', mimeType: 'audio/mpeg' },
    { id: 'a-f1', name: 'f1.mp3', mimeType: 'audio/mpeg' },
    { id: 'a-fin1', name: 'fin1.mp3', mimeType: 'audio/mpeg' },
  ],
};
const texts = {
  [AD_PROFILES]: JSON.stringify({ profiles: [ { id: 'testeur', name: 'Testeur', age: 5, av: 'cat' } ], pin: '4321' }),
  [AD_SETTINGS]: JSON.stringify({ settings: { testeur: { antizap: 'off', timer: 60 } } }),
  [LYA_SJ]: JSON.stringify({ id: 'lya-et-meme', titre: 'Lya et Mémé', categorie: 'aventure', age: 2, interactif: true, art: '🌲', gradient: ['#40916c', '#1b4332'], resume: 'Forêt de Varades.', saisons: [{ num: 1, titre: 'La forêt de Varades' }] }),
  [MACH_SJ]: JSON.stringify({ id: 'lya-machine', titre: 'Lya et la machine à merveilles', categorie: 'bricolo', age: 4, interactif: true }),
  [LYA_META]: JSON.stringify({ num: 1, label: 'S1:E1', titre: 'Le secret de la forêt', type: 'interactif', start: 's1', nodes: {
    s1: { texte: 'Début.', audio: 'audio/s1.mp3', choix: [ { label: 'Sentier mousse', to: 'f1', ic: '🍄' } ] },
    f1: { texte: 'Suite.', audio: 'audio/f1.mp3', choix: [ { label: 'Fin', to: 'fin1', ic: '🔑' } ] },
    fin1: { texte: 'Fin.', audio: 'audio/fin1.mp3' },
  } }),
  [MACH_META]: JSON.stringify({ titre: 'La machine', type: 'interactif', start: 'a1', nodes: { a1: { texte: 'x' } } }),
  [LYA_META2]: JSON.stringify({ num: 2, label: 'S1:E2', titre: 'La grotte aux coquillages', type: 'interactif', start: 's1', nodes: { s1: { texte: 'x' } } }),
  [LYA_META3]: JSON.stringify({ num: 3, label: 'S1:E3', titre: 'Le troisième', type: 'interactif', start: 's1', nodes: { s1: { texte: 'x' } } }),
};

function fakeFetch(url) {
  const u = new URL(url);
  const send = (ok, status, data, isBlob) => Promise.resolve({
    ok, status,
    json: async () => (typeof data === "string" ? JSON.parse(data) : data),
    text: async () => typeof data === 'string' ? data : JSON.stringify(data),
    blob: async () => ({ _blob: true, type: isBlob || 'application/octet-stream' }),
  });
  if (!u.origin.includes('googleapis.com')) return send(true, 200, {});
  if (u.pathname.startsWith('/drive/v3/files/') && u.searchParams.get('alt') === 'media') {
    const id = u.pathname.split('/').pop();
    const sp0 = u.searchParams.get('spaces') || '';
    if ((id === AD_PROFILES || id === AD_SETTINGS) && sp0 !== 'appDataFolder') return send(false, 404, { error: { message: 'File not found: ' + id } });
    if (texts[id]) return send(true, 200, texts[id]);
    return send(true, 200, null, 'image/jpeg'); // cover.jpg etc : contenu binaire quelconque
  }
  if (u.pathname === '/drive/v3/files') {
    const q = u.searchParams.get('q') || '';
    const fields = u.searchParams.get('fields') || '';
    // comportement reel de la v3 : title (v2) et view_url sont invalides
    if (/\btitle\b/.test(q)) return send(false, 400, { error: { message: 'Invalid query: title' } });
    if (/\btitle\b|view_url/.test(fields)) return send(false, 400, { error: { message: 'Invalid field selection' } });
    let files = [];
    const pm = q.match(/'([^']+)' in parents/);
    const spaces = u.searchParams.get('spaces') || '';
    if (pm && pm[1] === 'appdata' && spaces !== 'appDataFolder') return send(false, 404, { error: { message: 'File not found: appdata.' } });
    if (pm) files = kids[pm[1]] || [];
    const nm = q.match(/name='([^']*)'/);
    if (nm) files = files.filter(f => f.name === nm[1]);
    return send(true, 200, { files });
  }
  return send(true, 200, {});
}

const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask,
  URL, Promise, JSON, Math, Date, RegExp, Error, TypeError, RangeError, String, Number, Boolean,
  Array, Object, Map, Set, WeakMap, Proxy, Reflect, Symbol,
  parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent, escape, unescape,
  location: { protocol: 'https:', reload(){} },
  navigator: {},
  localStorage: (() => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; })(),
  speechSynthesis: { cancel(){}, speak(){} },
  SpeechSynthesisUtterance: class { constructor(t){ this.text = t; } },
  Audio: class {
    constructor(){ this.src = ""; this._l = {}; this.currentTime = 0; this.duration = 0; this.ended = false; this.readyState = 4; this.error = null; this.onended = null; }
    play(){ return Promise.resolve(); }
    pause(){}
    addEventListener(t, f){ (this._l[t] = this._l[t] || []).push(f); }
    removeEventListener(){}
  },
  prompt(){ throw new Error('bloque'); }, alert(){ throw new Error('bloque'); }, confirm(){ throw new Error('bloque'); },
  fetch: fakeFetch,
  Blob: class { constructor(parts){ this.parts = parts; } },
  FormData: class { constructor(){ this.m = {}; } append(k, v){ this.m[k] = v; } },
  addEventListener(){}, removeEventListener(){}, scrollTo(){},
  requestAnimationFrame(cb){ return setTimeout(cb, 16); }
};
sandbox.__html = html;
sandbox.__manifest = fs.readFileSync(dir + '../manifest.webmanifest', 'utf8');
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
URL.createObjectURL = () => 'blob:mock-cover';

const boot = shim + '\n;globalThis.document._root = globalThis.__parseHTML(' + JSON.stringify(html) + ');\n' +
  'globalThis.document.body = document.querySelector("body");\n' +
  'globalThis.document.documentElement = document.querySelector("html");\n;\n';

const body = `
globalThis.__done = (async () => {
  const R = [];
  // garde-fou : le mock renvoie bien 400 si on utilise le champ v2 title
  let rejected = false;
  try { await drive.api('files?q=' + encodeURIComponent("title='x' and trashed=false") + '&fields=files(id,name)'); }
  catch (e) { rejected = /400/.test(String(e && e.message)); }
  R.push(['garde-fou v3 : q avec title= rejeté en 400', rejected]);
  drive.token = 'mock-token'; drive.ready = true;
  let series = null, err = null;
  try { series = await drive.loadSeries(); } catch (e) { err = e; }
  R.push(['loadSeries sans erreur', !err]);
  R.push(['2 séries chargées', !!series && series.length === 2]);
  const lya = series && series.find(s => s.titre === 'Lya et Mémé');
  R.push(['série « Lya et Mémé » trouvée', !!lya]);
  R.push(['cover série en blob (image Drive chargée)', !!lya && /^blob:/.test(lya.coverUrl || '')]);
  R.push(['3 épisodes chargés', !!lya && lya.episodes.length === 3]);
  R.push(['épisodes triés du 1er au dernier malgré l’ordre renvoyé par Drive (attendu S1:E1,S1:E2,S1:E3)', !!lya && lya.episodes.map(e=>e.label).join(',') === 'S1:E1,S1:E2,S1:E3']);
  const ep = lya && lya.episodes[0];
  R.push(['épisode « Le secret de la forêt »', !!ep && ep.titre === 'Le secret de la forêt']);
  R.push(['cover épisode en blob', !!ep && /^blob:/.test(ep.coverUrl || '')]);
  R.push(['saison-1 détectée, titre du serie.json conservé', !!lya && lya.saisons && lya.saisons.length === 1 && lya.saisons[0].titre === 'La forêt de Varades' && lya.saisons[0].num === 1]);
  R.push(['cover de la saison chargée (cover.jpg du dossier saison-1 = image du thème)', !!lya && /^blob:/.test((lya.saisons[0].coverUrl) || '')]);
  R.push(['épisode tagué saison=1', !!ep && ep.saison === 1]);
  const nodes = ep ? Object.values(ep.nodes || {}) : [];
  R.push(['3 nœuds', nodes.length === 3]);
  R.push(['chaque nœud a son audioFileId (mp3 associé)', nodes.length > 0 && nodes.every(n => !!n.audioFileId)]);
  R.push(['choix conservés', !!ep && !!ep.nodes.s1.choix && ep.nodes.s1.choix[0].to === 'f1']);
  const mach = series && series.find(s => s.titre && s.titre.includes('machine'));
  R.push(['2e série chargée aussi', !!mach]);
  let e404 = false;
  try { await drive.api('files?q=' + encodeURIComponent("'appdata' in parents and trashed=false") + '&fields=files(id,name)'); } catch (e) { e404 = /404/.test(String(e && e.message)); }
  R.push(['appdata sans spaces -> Drive 404 (comportement réel émulé)', e404]);
  const l0 = await drive.apiList('files?q=' + encodeURIComponent("'appdata' in parents and trashed=false") + '&fields=files(id,name)');
  R.push(['apiList tolère le 404 appdata -> liste vide', !!l0 && Array.isArray(l0.files) && l0.files.length === 0]);
  const l1 = await drive.apiList('files?q=' + encodeURIComponent("'appdata' in parents and trashed=false") + '&fields=files(id,name)' + '&spaces=appDataFolder');
  R.push(['appdata avec spaces=appDataFolder -> 2 fichiers', !!l1 && l1.files && l1.files.length === 2]);
  S.pin = null; S.profiles = [];
  await drive.loadAppData();
  R.push(['loadAppData charge profiles + pin via appDataFolder', S.pin === '4321' && Array.isArray(S.profiles) && S.profiles[0] && S.profiles[0].name === 'Testeur']);
  R.push(['loadSeries renseigne lastIgnored=0', drive.lastIgnored === 0]);
  return R;
})();
`;
vm.runInContext(boot + appScript + '\n;\n' + body, sandbox, { filename: 'app-mock.js' });
const R = await sandbox.__done;
let fails = 0;
for (const [n, c] of R) { console.log((c ? 'PASS' : 'FAIL') + '  ' + n); if (!c) fails++; }
console.log(fails ? `\n${fails} échec(s) sur ${R.length}` : `\nOK : ${R.length} vérifications passées`);
process.exit(fails ? 1 : 0);
