// Mini-DOM sans dépendance, exécuté dans un contexte vm avant le script de l'app.
// Objectif : simuler un aperçu iframe restreint (localStorage bloqué, pas de serviceWorker)
// et rejouer les parcours utilisateur de la démo.

class El {
  constructor(tag){
    this.nodeType = tag === '#text' ? 3 : 1;
    this.tag = String(tag).toLowerCase();
    this.attrs = {};
    this.children = [];
    this.parent = null;
    this._text = '';
    this._listeners = {};
    this.onclick = null; this.oninput = null; this.onchange = null;
    this.scrollTop = 0; this.value = ''; this.disabled = false; this.max = 100; this.checked = false;
    const self = this;
    this.style = new Proxy({}, {
      get(t, k){ if (k === 'setProperty') return () => {}; return t[k] !== undefined ? t[k] : ''; },
      set(t, k, v){ t[k] = v; return true; }
    });
    this.classList = {
      _set: new Set(),
      add(...c){ c.forEach(x => this._set.add(x)); self._sync(); },
      remove(...c){ c.forEach(x => this._set.delete(x)); self._sync(); },
      toggle(c, f){ const want = f === undefined ? !this._set.has(c) : !!f; if (want) this._set.add(c); else this._set.delete(c); self._sync(); return want; },
      contains(c){ return this._set.has(c); }
    };
    this.dataset = new Proxy({}, {
      get(t, k){ return self.attrs['data-' + String(k).replace(/[A-Z]/g, m => '-' + m.toLowerCase())]; },
      set(t, k, v){ self.attrs['data-' + String(k).replace(/[A-Z]/g, m => '-' + m.toLowerCase())] = String(v); return true; }
    });
  }
  _sync(){ this.attrs.class = [...this.classList._set].join(' '); }
  _syncFromAttr(){ this.classList._set = new Set((this.attrs.class || '').split(/\s+/).filter(Boolean)); }
  get className(){ return this.attrs.class || ''; }
  set className(v){ this.attrs.class = v; this._syncFromAttr(); }
  get id(){ return this.attrs.id || ''; }
  set id(v){ this.attrs.id = v; }
  get textContent(){ let t = this._text; for (const c of this.children) t += c.textContent; return t; }
  set textContent(v){ this._text = String(v); this.children = []; }
  get innerHTML(){ return this._text + this.children.map(c => c.outerHTML).join(''); }
  set innerHTML(v){
    this.children = []; this._text = '';
    const frag = parseHTML(String(v));
    for (const c of frag.children){ c.parent = this; this.children.push(c); }
  }
  get outerHTML(){
    if (this.nodeType === 3) return this._text;
    const attrs = Object.entries(this.attrs).map(([k, v]) => v === '' ? k : k + '="' + v + '"').join(' ');
    return '<' + this.tag + (attrs ? ' ' + attrs : '') + '>' + this.innerHTML + '</' + this.tag + '>';
  }
  appendChild(c){ c.parent = this; this.children.push(c); return c; }
  removeChild(c){ this.children = this.children.filter(x => x !== c); }
  remove(){ if (this.parent) this.parent.removeChild(this); }
  setAttribute(k, v){ setAttr(this, k, String(v)); }
  getAttribute(k){ return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k){ delete this.attrs[k]; }
  addEventListener(t, f){ (this._listeners[t] = this._listeners[t] || []).push(f); }
  removeEventListener(t, f){ this._listeners[t] = (this._listeners[t] || []).filter(x => x !== f); }
  dispatch(t, ev){ (this._listeners[t] || []).forEach(f => f(ev)); }
  click(){
    const ev = { target: this, _stopped: false, stopPropagation(){ this._stopped = true; }, preventDefault(){} };
    let p = this;
    while (p){
      if (typeof p.onclick === 'function') p.onclick(ev);
      (p._listeners.click || []).slice().forEach(f => f(ev));
      if (ev._stopped) break;
      p = p.parent;
    }
  }
  input(v){ this.value = v; const ev = { target: this }; if (typeof this.oninput === 'function') this.oninput(ev); this.dispatch('input', ev); }
  change(v){ if (v !== undefined) this.value = v; const ev = { target: this }; if (typeof this.onchange === 'function') this.onchange(ev); this.dispatch('change', ev); }
  scrollTo(){}
  get isConnected(){ return true; }
  closest(sel){ let p = this; while (p){ if (p.nodeType === 1 && matchesSimple(p, sel)) return p; p = p.parent; } return null; }
  matches(sel){ return matchesSimple(this, sel); }
  querySelectorAll(sel){ return qsa(this, sel); }
  querySelector(sel){ return qsa(this, sel)[0] || null; }
  get firstChild(){ return this.children[0] || null; }
}

function compileHandler(code){ return new Function('event', code); }

function setAttr(el, k, v){
  if (/^on[a-z]+$/.test(k)) { el[k] = compileHandler(v); return; }
  el.attrs[k] = v;
  if (k === 'class') el._syncFromAttr();
  if (k === 'checked') el.checked = v !== 'false';
}

const VOID_TAGS = new Set(['img', 'br', 'input', 'meta', 'link', 'hr', 'source', 'wbr']);

function parseHTML(html){
  const doc = new El('#document');
  doc.nodeType = 9;
  const stack = [doc];
  let i = 0;
  const appendText = (txt) => {
    if (!txt) return;
    const t = new El('#text'); t._text = txt; t.parent = stack[stack.length - 1];
    stack[stack.length - 1].children.push(t);
  };
  while (i < html.length){
    if (html.startsWith('<!--', i)){ const e = html.indexOf('-->', i); i = e < 0 ? html.length : e + 3; continue; }
    if (html[i] === '<'){
      if (html.startsWith('<!', i)){ const e = html.indexOf('>', i); i = e < 0 ? html.length : e + 1; continue; }
      const m = /^<(\/?)([a-zA-Z][a-zA-Z0-9-]*)/.exec(html.slice(i));
      if (!m){ appendText('<'); i++; continue; }
      const closing = m[1] === '/';
      const tag = m[2].toLowerCase();
      const gt = html.indexOf('>', i);
      if (gt < 0){ i = html.length; continue; }
      const attrStr = html.slice(i + m[0].length, gt);
      if (closing){
        while (stack.length > 1 && stack[stack.length - 1].tag !== tag) stack.pop();
        if (stack.length > 1) stack.pop();
        i = gt + 1; continue;
      }
      const el = new El(tag);
      const re = /([^\s=/>]+)\s*=\s*"([^"]*)"|([^\s=/>]+)\s*=\s*'([^']*)'|([^\s=/>]+)/g;
      let am;
      while ((am = re.exec(attrStr))){
        if (am[1] !== undefined) setAttr(el, am[1], am[2]);
        else if (am[3] !== undefined) setAttr(el, am[3], am[4]);
        else if (am[5] !== undefined) setAttr(el, am[5], '');
      }
      stack[stack.length - 1].appendChild(el);
      if (tag === 'script'){
        const end = html.indexOf('</script>', gt + 1);
        el._text = html.slice(gt + 1, end < 0 ? html.length : end);
        i = (end < 0 ? html.length : end + 9); continue;
      }
      if (tag === 'style'){ const end = html.indexOf('</style>', gt + 1); i = (end < 0 ? html.length : end + 8); continue; }
      const selfClose = /\/\s*$/.test(attrStr) || VOID_TAGS.has(tag);
      if (!selfClose) stack.push(el);
      i = gt + 1; continue;
    }
    let j = html.indexOf('<', i); if (j < 0) j = html.length;
    appendText(html.slice(i, j)); i = j;
  }
  return doc;
}

function matchesSimple(el, s){
  if (!el || el.nodeType !== 1) return false;
  const attrs = [];
  s = s.replace(/\[([^\]]+)\]/g, (m, a) => { attrs.push(a); return ''; });
  for (const a of attrs){
    const eq = a.indexOf('=');
    if (eq < 0){ if (!(a.trim() in el.attrs)) return false; }
    else {
      const k = a.slice(0, eq).trim();
      const v = a.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (el.attrs[k] !== v) return false;
    }
  }
  const idM = s.match(/#([-a-zA-Z0-9_]+)/);
  if (idM && el.attrs.id !== idM[1]) return false;
  const cls = s.match(/\.[-a-zA-Z0-9_]+/g) || [];
  const elCls = (el.attrs.class || '').split(/\s+/);
  for (const c of cls){ if (!elCls.includes(c.slice(1))) return false; }
  const tag = s.replace(/[#.][-a-zA-Z0-9_]+/g, '').replace(/\[[^\]]+\]/g, '').trim();
  if (tag && tag !== '*' && el.tag !== tag.toLowerCase()) return false;
  return true;
}

function matchesChain(el, parts){
  if (!matchesSimple(el, parts[parts.length - 1])) return false;
  let p = el.parent;
  for (let i = parts.length - 2; i >= 0; i--){
    let found = false;
    while (p){
      if (p.nodeType === 1 && matchesSimple(p, parts[i])){ found = true; p = p.parent; break; }
      p = p.parent;
    }
    if (!found) return false;
  }
  return true;
}

function qsa(root, selector){
  const parts = selector.trim().split(/\s+/);
  const out = [];
  (function walk(n){
    for (const c of n.children){
      if (c.nodeType === 1 && matchesChain(c, parts)) out.push(c);
      walk(c);
    }
  })(root);
  return out;
}

globalThis.window = globalThis;
globalThis.document = {
  nodeType: 9,
  _root: null,
  getElementById(id){ return qsa(this._root, '#' + id)[0] || null; },
  querySelectorAll(s){ return qsa(this._root, s); },
  querySelector(s){ return qsa(this._root, s)[0] || null; },
  createElement(t){ return new El(t); },
  body: null,
  documentElement: null
};
globalThis.__parseHTML = parseHTML;
globalThis.__El = El;
