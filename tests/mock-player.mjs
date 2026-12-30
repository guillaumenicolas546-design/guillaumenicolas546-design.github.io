// Test local de bout en bout : boot avec reconnexion Google silencieuse simulée,
// chargement de la bibliothèque Drive (mock v3 strict), lecture d'un épisode Drive,
// barre de lecture (avance, seek, pause/reprise sans rejeu). Usage : node tests/mock-player.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('.', import.meta.url));
const html = fs.readFileSync(dir + '../index.html', 'utf8');
const appScript = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const shim = fs.readFileSync(dir + 'shim.js', 'utf8');

const FOLDER = 'application/vnd.google-apps.folder';
const HID = '1YcCUdtYut01KzfuYZIwqFArMHqRtK2yx';
const LYA = '1G5vdU8LMLAIWVSMbq3uV9i1SP01SuyWp';
const MACHINE = '1mYHXMqPOZStDB81MenatOocvp7Oz9lyj';
const LYA_SJ = '1RN-tCBb9e-4cIW9cIBtQjWqpXeSfnqTu';
const LYA_COVER = '1CexYpJmmYRPvHQI5Szrhq20kLxu7MIlU';
const LYA_S1 = '15MjH1zP0DSsk5HHuQuffsUiftEMEwrAs';
const LYA_EP1 = '1TPhd5q9QFqmyhRfxto6AkUruAi1eqq6f';
const LYA_EP_COVER = '1etUAihGs_CvAJ9PGL5zr4trHDg4wV4xC';
const LYA_META = '1f1DgczfkCRidcU3Rpet63ffScq8AqRtk';
const LYA_AUDIO = '1-bZ0DsqEDO95TkwTQAIdpMhy_2aVSqjn';
const MACH_SJ = '1owWPEUmVOIWgRBoiGvIsWYkxGxBOaxFr';
const MACH_COVER = '1byCbnRUC1vZTC6a65cOeqn2OrhpR5pDn';
const MACH_S1 = '1HsIJKzf-f6T594dByg84mxF-G6KP1fmz';
const MACH_EP1 = '1MZOp7naxizQEzmJUlZMHyAwaSs3rtMzR';
const MACH_META = '1MQATHYWYo-GIijXlUfLE33nLbHoncGJa';
const kids = {
  root: [ { id: HID, name: 'Histoires', mimeType: FOLDER } ],
  [HID]: [ { id: LYA, name: 'lya-et-meme', mimeType: FOLDER }, { id: MACHINE, name: 'lya-et-la-machine-a-merveilles', mimeType: FOLDER } ],
  [LYA]: [ { id: LYA_COVER, name: 'cover.jpg', mimeType: 'image/jpeg' }, { id: LYA_SJ, name: 'serie.json', mimeType: 'application/json' }, { id: LYA_S1, name: 'saison-1', mimeType: FOLDER } ],
  [MACHINE]: [ { id: MACH_COVER, name: 'cover.jpg', mimeType: 'image/jpeg' }, { id: MACH_SJ, name: 'serie.json', mimeType: 'application/json' }, { id: MACH_S1, name: 'saison-1', mimeType: FOLDER } ],
  [LYA_S1]: [ { id: 'LYA_S1_COVER', name: 'cover.jpg', mimeType: 'image/jpeg' }, { id: LYA_EP1, name: 'ep-01', mimeType: FOLDER } ],
  [MACH_S1]: [ { id: MACH_EP1, name: 'ep-01', mimeType: FOLDER } ],
  [LYA_EP1]: [ { id: LYA_EP_COVER, name: 'cover.jpg', mimeType: 'image/jpeg' }, { id: LYA_META, name: 'meta.json', mimeType: 'application/json' }, { id: LYA_AUDIO, name: 'audio', mimeType: FOLDER } ],
  [MACH_EP1]: [ { id: MACH_META, name: 'meta.json', mimeType: 'application/json' } ],
  [LYA_AUDIO]: [ { id: 'a-s1', name: 's1.mp3', mimeType: 'audio/mpeg' }, { id: 'a-f1', name: 'f1.mp3', mimeType: 'audio/mpeg' }, { id: 'a-fin1', name: 'fin1.mp3', mimeType: 'audio/mpeg' } ],
};
const texts = {
  [LYA_SJ]: JSON.stringify({ id: 'lya-et-meme', titre: 'Lya et Mémé', categorie: 'aventure', age: 2, interactif: true, art: '🌲', gradient: ['#40916c', '#1b4332'], resume: 'Forêt de Varades.' }),
  [MACH_SJ]: JSON.stringify({ id: 'lya-machine', titre: 'Lya et la machine à merveilles', categorie: 'bricolo', age: 4, interactif: true }),
  [LYA_META]: JSON.stringify({ num: 1, label: 'S1:E1', titre: 'Le secret de la forêt', type: 'interactif', start: 's1', nodes: {
    s1: { texte: 'Début de l histoire. Papa est parti livrer un chantier tot le matin.', audio: 'audio/s1.mp3', choix: [ { label: 'Sentier mousse', to: 'f1', ic: '🍄' } ] },
    f1: { texte: 'Suite.', audio: 'audio/f1.mp3', choix: [ { label: 'Fin', to: 'fin1', ic: '🔑' } ] },
    fin1: { texte: 'Fin.', audio: 'audio/fin1.mp3' },
  } }),
  [MACH_META]: JSON.stringify({ titre: 'La machine', type: 'interactif', start: 'a1', nodes: { a1: { texte: 'x' } } }),
};

function fakeFetch(url) {
  let u;
  try { u = new URL(url); } catch (e) { u = new URL(url, 'https://guillaumenicolas546-design.github.io/'); }
  const send = (ok, status, data, isBlob) => Promise.resolve({
    ok, status,
    json: async () => (typeof data === 'string' ? JSON.parse(data) : data),
    text: async () => (typeof data === 'string' ? data : JSON.stringify(data)),
    blob: async () => ({ _blob: true }),
  });
  if (u.pathname.endsWith('version.txt')) return send(true, 200, '1.2.18\n');
  if (u.hostname === 'www.googleapis.com' && u.pathname === '/oauth2/v3/userinfo') return send(true, 200, { email: 'guillaume.nicolas546@gmail.com' });
  if (u.pathname.startsWith('/upload/drive/')) return send(true, 200, { id: 'up1' });
  if (u.origin.includes('googleapis.com')) {
    if (u.pathname.startsWith('/drive/v3/files/') && u.searchParams.get('alt') === 'media') {
      const id = u.pathname.split('/').pop();
      if (texts[id]) return send(true, 200, texts[id]);
      return send(true, 200, null);
    }
    if (u.pathname === '/drive/v3/files') {
      const q = u.searchParams.get('q') || '';
      const fields = u.searchParams.get('fields') || '';
      if (/\btitle\b/.test(q)) return send(false, 400, { error: { message: 'Invalid query: title' } });
      if (/\btitle\b|view_url/.test(fields)) return send(false, 400, { error: { message: 'Invalid field selection' } });
      let files = [];
      const pm = q.match(/'([^']+)' in parents/);
      if (pm) files = kids[pm[1]] || [];
      const nm = q.match(/name='([^']*)'/);
      if (nm) files = files.filter(f => f.name === nm[1]);
      return send(true, 200, { files });
    }
  }
  return send(true, 200, {});
}

class FakeAudio {
  constructor(){ this._src=''; this.currentTime=0; this.duration=0; this.readyState=0; this.ended=false; this.paused=true; this.playCalls=0; this.onended=null; this.onerror=null; this.onloadedmetadata=null; }
  get src(){ return this._src; }
  set src(v){ this._src=v; this.readyState=0; this.currentTime=0; this.duration=0; if(v){ setTimeout(()=>{ this.readyState=4; this.duration=90; if(this.onloadedmetadata) this.onloadedmetadata(); }, 5); } }
  play(){ this.playCalls++; if(!this._src) return Promise.reject(new Error('no src')); this.paused=false; clearInterval(this._t); this._t=setInterval(()=>{ if(this.paused) return; if(this.duration>0){ this.currentTime=Math.min(this.duration, this.currentTime+0.25); if(this.currentTime>=this.duration){ this.ended=true; clearInterval(this._t); if(this.onended) this.onended(); } } },250); return Promise.resolve(); }
  pause(){ this.paused=true; clearInterval(this._t); }
  removeAttribute(n){ if(n==='src') this._src=''; }
  setAttribute(n,v){ if(n==='src') this.src=v; }
  addEventListener(){} removeEventListener(){}
}

const mem = new Map();
const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask,
  URL, Promise, JSON, Math, Date, RegExp, Error, TypeError, RangeError, String, Number, Boolean,
  Array, Object, Map, Set, WeakMap, Proxy, Reflect, Symbol,
  parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent, escape, unescape,
  location: { protocol: 'https:', pathname: '/', search: '', replace(){} },
  navigator: {},
  localStorage: { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) },
  speechSynthesis: { cancel(){}, speak(){}, pause(){} },
  SpeechSynthesisUtterance: class { constructor(t){ this.text = t; } },
  Audio: FakeAudio,
  prompt(){ throw new Error('bloque'); }, alert(){ throw new Error('bloque'); }, confirm(){ throw new Error('bloque'); },
  fetch: fakeFetch,
  Blob: class { constructor(parts){ this.parts = parts; } },
  FormData: class { constructor(){ this.m = {}; } append(k, v){ this.m[k] = v; } },
  addEventListener(){}, removeEventListener(){}, scrollTo(){},
  requestAnimationFrame(cb){ return setTimeout(cb, 16); },
  google: { accounts: { oauth2: { initTokenClient(cfg){ return { requestAccessToken(){ setTimeout(() => cfg.callback({ access_token: 'mock-token' }), 0); } }; } } } },
};
mem.set('histoires.v1', JSON.stringify({
  profiles: [ { id: 'anelia', name: 'Anélia', age: 7, av: 'img:a10' }, { id: 'mewen', name: 'Méwen', age: 2, av: 'img:a9' } ],
  settings: { anelia: { antizap: 'off', timer: 90, barre: true, nav7: false, plus7: true, nuit: false }, mewen: { antizap: 'off', timer: 30, barre: false, nav7: false, plus7: false, nuit: false } },
  pin: '1234', guided: true, favs: [], dl: [], played: [], cat: 'tout', mode: 'enfant', profil: 'anelia', inter: false, voices: {}, series: [], account: 'guillaume.nicolas546@gmail.com', needReconnect: false, lang: 'FR',
}));
sandbox.__html = html;
sandbox.__manifest = fs.readFileSync(dir + '../manifest.webmanifest', 'utf8');
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
URL.createObjectURL = () => 'blob:mock';

const boot = shim + '\n;globalThis.document._root = globalThis.__parseHTML(' + JSON.stringify(html) + ');\n' +
  'globalThis.document.body = document.querySelector("body");\n' +
  'globalThis.document.documentElement = document.querySelector("html");\n;\n';

const body = `
globalThis.__done = (async () => {
  const R = [];
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !drive.ready; i++) await wait(50);
  R.push(['connexion silencieuse au boot (drive.ready)', drive.ready === true]);
  R.push(['2 séries dans S.series', S.series.length === 2]);
  const lya = S.series.find(s => s.titre === 'Lya et Mémé');
  R.push(['série Lya et Mémé chargée avec cover blob', !!lya && /^blob:/.test(lya.coverUrl || '')]);
  R.push(['saison-1 a sa propre cover (image par saison/thème)', !!lya && lya.saisons && lya.saisons.length === 1 && /^blob:/.test((lya.saisons[0].coverUrl) || '')]);
  R.push(['épisode tagué saison=1', !!lya && lya.episodes[0].saison === 1]);
  R.push(['carrousel accueil rendu (tuile Lya)', ($('car-series').innerHTML || '').includes('Lya et Mémé')]);
  openSerie(lya.id);
  openEpisode(curSerie, lya.episodes[0].id);
  R.push(['linState actif (mode simple, histoire à choix aplatie)', !!linState]);
  R.push(['nœud s1 : audioFileId résolu (mp3 Drive associé)', !!linState.ep.nodes.s1.audioFileId]);
  togglePlay();
  for (let i = 0; i < 100 && !audio.src; i++) await wait(50);
  R.push(['blob audio arrivé (audio.src renseigné)', !!audio.src]);
  await wait(700);
  R.push(['barre avance pendant la lecture (cur>0, pbar>0)', cur > 0.2 && +$('pbar').value > 0]);
  seek(30);
  R.push(['seek(30) pendant la lecture : cur=30', Math.abs(cur - 30) < 0.01]);
  R.push(['seek(30) : audio.currentTime=30 (le mp3 saute bien)', Math.abs(audio.currentTime - 30) < 0.01]);
  togglePlay();
  R.push(['pause : playing=false', playing === false]);
  const callsBefore = audio.playCalls;
  seek(10);
  togglePlay();
  await wait(400);
  R.push(['reprise après pause+seek : cur reste ≈10 (pas de rejeu depuis 0)', cur > 8 && cur < 14]);
  R.push(['reprise : audio.play() rappelé une fois (resume)', audio.playCalls === callsBefore + 1]);
  R.push(['reprise : position audio conservée (repart de ~10, pas de 0)', audio.currentTime >= 10 && audio.currentTime < 11]);

  // mode interactif : la barre colle au son, et toucher la barre ne doit pas faire passer au nœud suivant
  const t2s = t => String(t).split(':').reduce((x,y)=>x*60 + (+y), 0);
  openInter(lya, lya.episodes[0]);
  R.push(['inter: écran ouvert en attente du play', interWaitPlay===true && interPlaying===false]);
  toggleInterPlay();
  for (let i=0;i<100 && !audio.src; i++) await wait(50);
  await wait(600); // métadonnées (duration=90) + ticks
  R.push(['inter: durée réelle du mp3 affichée (ittot 01:30, max 90)', $('ittot').textContent==='01:30' && +$('ibar').max===90]);
  R.push(['inter: itcur colle à audio.currentTime', Math.abs(t2s($('itcur').textContent)-audio.currentTime)<1]);
  const nd=interState.node;
  seekInter(30);
  R.push(['inter: seek 30 -> audio.currentTime=30, itcur 00:30', Math.abs(audio.currentTime-30)<0.01 && $('itcur').textContent==='00:30']);
  R.push(['inter: toucher la barre ne passe PAS au nœud suivant', interState.node===nd && !document.querySelector('#carrousel')]);
  // appui sur la barre pendant que le mp3 charge (mode wall, curseur gonflé), puis arrivée du blob : pas de saut à la fin
  audio.removeAttribute('src'); audio.duration=0; interMode='wall'; interDur=100; $('ibar').max=100; interEl=0; interPlaying=true;
  seekInter(80);
  R.push(['inter: appui à 80% pendant le chargement -> itcur 01:20 (wall)', $('itcur').textContent==='01:20']);
  audio.src='blob:x'; await wait(50); interTickFn();
  R.push(['inter: arrivée du mp3 -> lecture NON avancée (currentTime<1), pas de saut au nœud suivant', audio.currentTime<1 && interState.node===nd && !document.querySelector('#carrousel')]);
  closeInter();
  return R;
})();
`;
vm.runInContext(boot + appScript + '\n;\n' + body, sandbox, { filename: 'app-player-mock.js' });
const R = await sandbox.__done;
let fails = 0;
for (const [n, c] of R) { console.log((c ? 'PASS' : 'FAIL') + '  ' + n); if (!c) fails++; }
console.log(fails ? `\n${fails} échec(s) sur ${R.length}` : `\nOK : ${R.length} vérifications passées`);
process.exit(fails ? 1 : 0);
