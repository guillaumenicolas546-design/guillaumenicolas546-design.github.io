// Test de fumée sans dépendance et sans navigateur :
// charge index.html dans un mini-DOM (vm) avec localStorage bloqué (simulation de l'aperçu canvas)
// et rejoue les parcours de la démo. Usage : node tests/smoke.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('.', import.meta.url));
let html = fs.readFileSync(dir + '../index.html', 'utf8');
// Le test de fumée force le mode démo (CLIENT_ID vide) : pas de réseau dans le bac à sable.
html = html.replace(/CLIENT_ID:\s*'[^']*'/, "CLIENT_ID: ''");
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) { console.error('Aucun <script> trouvé dans index.html'); process.exit(1); }
const appScript = m[1];
const shim = fs.readFileSync(dir + 'shim.js', 'utf8');
const bodyFile = process.env.SMOKE_BODY || dir + 'smoke-body.js';
const body = fs.readFileSync(bodyFile, 'utf8');

const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask,
  URL, Promise, JSON, Math, Date, RegExp, Error, TypeError, RangeError, String, Number, Boolean,
  Array, Object, Map, Set, WeakMap, Proxy, Reflect, Symbol,
  parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent, escape, unescape,
  atob: (b) => Buffer.from(b, 'base64').toString('binary'), btoa: (b) => Buffer.from(b, 'binary').toString('base64'),
  location: { protocol: 'https:', reload(){} },
  navigator: {}, // pas de serviceWorker : comme dans un iframe restreint
  localStorage: process.env.SMOKE_LS === 'ok'
    ? (() => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; })()
    : {
        getItem(){ throw new Error('SecurityError: localStorage bloqué (simulation aperçu canvas)'); },
        setItem(){ throw new Error('SecurityError: localStorage bloqué (simulation aperçu canvas)'); },
        removeItem(){ throw new Error('SecurityError'); }
      },
  speechSynthesis: { cancel(){}, speak(){} },
  SpeechSynthesisUtterance: class { constructor(t){ this.text = t; } },
  Audio: class {
    constructor(){ this.src = ''; this._l = {}; this.currentTime = 0; this.duration = 0; this.ended = false; this.readyState = 4; this.error = null; this.onended = null; }
    play(){ return Promise.resolve(); }
    pause(){}
    addEventListener(t, f){ (this._l[t] = this._l[t] || []).push(f); }
    removeEventListener(){}
    removeAttribute(n){ if (n === 'src') this.src = ''; }
    setAttribute(n, v){ if (n === 'src') this.src = v; }
  },
  prompt(){ throw new Error('prompt bloqué (simulation iframe)'); },
  alert(){ throw new Error('alert bloqué (simulation iframe)'); },
  confirm(){ throw new Error('confirm bloqué'); },
  fetch(){ return Promise.reject(new Error('hors ligne')); },
  Blob: class { constructor(parts){ this.parts = parts; } },
  FormData: class { constructor(){ this.m = {}; } append(k, v){ this.m[k] = v; } },
  Response, Request, Headers, // Cache API (persistance des covers) disponible dans le bac à sable
  addEventListener(){},
  removeEventListener(){},
  scrollTo(){},
  requestAnimationFrame(cb){ return setTimeout(cb, 16); }
};
sandbox.__html = html;
sandbox.__manifest = fs.readFileSync(dir + '../manifest.webmanifest', 'utf8');
sandbox.__sw = fs.readFileSync(dir + '../sw.js', 'utf8');
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

// Le shim installe document à partir du HTML réel de la page
const boot = shim + '\n;globalThis.document._root = globalThis.__parseHTML(' + JSON.stringify(html) + ');\n' +
  'globalThis.document.body = document.querySelector("body");\n' +
  'globalThis.document.documentElement = document.querySelector("html");\n;\n';

try {
  vm.runInContext(boot + appScript + '\n;\n' + body, sandbox, { filename: 'app-bundle.js' });
} catch (e) {
  console.error('ERREUR au chargement de l\'app :', e && e.stack || e);
  process.exit(1);
}

const R = await sandbox.__done;
let fails = 0;
for (const [n, c] of R){ console.log((c ? 'PASS' : 'FAIL') + '  ' + n); if (!c) fails++; }
console.log(fails ? `\n${fails} échec(s) sur ${R.length}` : `\nOK : ${R.length} vérifications passées`);
process.exit(fails ? 1 : 0);
