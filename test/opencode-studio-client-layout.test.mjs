import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createRuntime } = require('../vendor/opencode-studio/opencode-studio-client.js');

function createMiniDom(vw = 1280, vh = 800) {
  function matchSimple(el, part) {
    if (!el || el.nodeType !== 1) return false;
    let rest = part.trim();
    const tagM = rest.match(/^[A-Za-z][A-Za-z0-9-]*/);
    if (tagM) { if (el.tagName !== tagM[0].toUpperCase()) return false; rest = rest.slice(tagM[0].length); }
    const idM = rest.match(/#([A-Za-z0-9_-]+)/);
    if (idM && el.id !== idM[1]) return false;
    for (const cm of rest.matchAll(/\.([A-Za-z0-9_-]+)/g)) if (!el.classList.contains(cm[1])) return false;
    for (const am of rest.matchAll(/\[([A-Za-z0-9_-]+)(?:="([^"]*)")?\]/g)) {
      const val = el.getAttribute(am[1]);
      if (val === null || (am[2] !== undefined && val !== am[2])) return false;
    }
    return true;
  }
  function matchesSel(el, sel) {
    return String(sel || '').split(',').some((raw) => {
      const parts = raw.trim().split(/\s+/).filter(Boolean);
      if (!parts.length || !matchSimple(el, parts[parts.length - 1])) return false;
      let cur = el.parentElement;
      for (let i = parts.length - 2; i >= 0; i--) {
        while (cur && !matchSimple(cur, parts[i])) cur = cur.parentElement;
        if (!cur) return false;
        cur = cur.parentElement;
      }
      return true;
    });
  }
  class MiniNode {
    constructor(tag, isText = false) {
      this.nodeType = isText ? 3 : 1;
      this.tagName = isText ? '#TEXT' : String(tag).toUpperCase();
      this.childNodes = [];
      this.parentElement = null;
      this.attrs = new Map();
      this.listeners = new Map();
      this.style = { display: '' };
      this._rect = { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 };
      this._text = '';
      this.classList = {
        contains: (c) => this.className.split(/\s+/).includes(c),
        add: (...cs) => { const s = new Set(this.className.split(/\s+/).filter(Boolean)); cs.forEach((c) => s.add(c)); this.className = [...s].join(' '); },
        remove: (...cs) => { this.className = this.className.split(/\s+/).filter((c) => c && !cs.includes(c)).join(' '); },
      };
    }
    get id() { return this.attrs.get('id') || ''; }
    set id(v) { this.attrs.set('id', String(v)); }
    get className() { return this.attrs.get('class') || ''; }
    set className(v) { this.attrs.set('class', String(v)); }
    get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
    get firstChild() { return this.childNodes[0] || null; }
    get nextElementSibling() {
      if (!this.parentElement) return null;
      const ch = this.parentElement.children;
      const idx = ch.indexOf(this);
      return idx >= 0 ? (ch[idx + 1] || null) : null;
    }
    get isConnected() { let cur = this; while (cur) { if (cur === doc.documentElement) return true; cur = cur.parentElement; } return false; }
    get textContent() { return this.nodeType === 3 ? this._text : this.childNodes.map((c) => c.textContent).join(''); }
    set textContent(v) { this._text = String(v); if (this.nodeType === 1) this.childNodes = []; }
    setRect(l, t, w, h) { this._rect = { left: l, top: t, width: w, height: h, right: l + w, bottom: t + h }; return this; }
    getBoundingClientRect() { return this.style.display === 'none' ? { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 } : this._rect; }
    setAttribute(k, v) { this.attrs.set(String(k), String(v)); }
    getAttribute(k) { return this.attrs.has(String(k)) ? this.attrs.get(String(k)) : null; }
    removeAttribute(k) { this.attrs.delete(String(k)); }
    appendChild(node) { return this.insertBefore(node, null); }
    insertBefore(node, ref) {
      if (node.nodeType === 11) { [...node.childNodes].forEach((c) => this.insertBefore(c, ref)); return node; }
      if (node.parentElement) node.parentElement.removeChild(node);
      node.parentElement = this;
      const idx = ref ? this.childNodes.indexOf(ref) : -1;
      if (idx >= 0) this.childNodes.splice(idx, 0, node); else this.childNodes.push(node);
      return node;
    }
    removeChild(node) { const i = this.childNodes.indexOf(node); if (i >= 0) { this.childNodes.splice(i, 1); node.parentElement = null; } return node; }
    remove() { if (this.parentElement) this.parentElement.removeChild(this); }
    contains(node) { let cur = node; while (cur) { if (cur === this) return true; cur = cur.parentElement; } return false; }
    matches(sel) { return matchesSel(this, sel); }
    closest(sel) { let cur = this; while (cur) { if (cur.nodeType === 1 && matchesSel(cur, sel)) return cur; cur = cur.parentElement; } return null; }
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => { for (const c of n.children) { if (matchesSel(c, sel)) out.push(c); walk(c); } };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    addEventListener(t, fn) { if (!this.listeners.has(t)) this.listeners.set(t, new Set()); this.listeners.get(t).add(fn); }
    removeEventListener(t, fn) { this.listeners.get(t)?.delete(fn); }
    click() {
      const ev = { type: 'click', target: this, preventDefault() {}, stopPropagation() {} };
      let cur = this;
      while (cur) { for (const fn of [...(cur.listeners.get('click') || [])]) fn(ev); cur = cur.parentElement; }
    }
  }
  const html = new MiniNode('html');
  const head = html.appendChild(new MiniNode('head'));
  const body = html.appendChild(new MiniNode('body'));
  const doc = {
    hidden: false, documentElement: html, head, body,
    createElement: (t) => new MiniNode(t),
    createElementNS: (_ns, t) => new MiniNode(t),
    createTextNode: (t) => { const n = new MiniNode('#text', true); n._text = String(t); return n; },
    createDocumentFragment: () => { const f = new MiniNode('#frag'); f.nodeType = 11; return f; },
    getElementById: (id) => html.querySelector('#' + id),
    querySelector: (s) => html.querySelector(s),
    querySelectorAll: (s) => html.querySelectorAll(s),
    addEventListener() {}, removeEventListener() {},
  };
  const win = {
    document: doc, innerWidth: vw, innerHeight: vh,
    location: { href: 'http://127.0.0.1/', pathname: '/', search: '', hash: '' },
    getComputedStyle: (el) => ({ display: el.style.display || 'block', visibility: el.style.visibility || 'visible', opacity: el.style.opacity || '1' }),
    addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true,
  };
  return { win, doc, MiniNode };
}

function setupScene({ vw = 1280, vh = 800, compRect = [320, 620, 640, 110], home = false } = {}) {
  const { win, doc, MiniNode } = createMiniDom(vw, vh);
  const toolbar = doc.body.appendChild(new MiniNode('div')).setRect(vw - 260, 4, 248, 28);
  toolbar.setAttribute('data-testid', 'pane-titlebar-toolbar');
  const themeBtn = toolbar.appendChild(new MiniNode('button')).setRect(vw - 90, 6, 28, 24);
  themeBtn.id = 'ag-prism-theme-toggle';
  const container = doc.body.appendChild(new MiniNode('div')).setRect(0, 36, vw, vh - 36);
  if (home) container.className = 'agy-home'; else container.setAttribute('data-testid', 'conversation-view');
  const inputBox = container.appendChild(new MiniNode('div')).setRect(...compRect);
  inputBox.setAttribute('data-testid', 'agent-input-box');
  const composer = inputBox.appendChild(new MiniNode('div')).setRect(...compRect);
  composer.className = 'surface-composer-card';
  return { win, doc, MiniNode, toolbar, themeBtn, container, composer };
}

test('Scheme A: topbar micro-pill before theme-toggle, narrow dual robots without pill, stream >=48px clearance', async () => {
  const { win, doc, toolbar, themeBtn } = setupScene({ vw: 540, vh: 800, compRect: [40, 610, 440, 110] });
  const rt = createRuntime({
    window: win, document: doc,
    call: async (action) => action === 'get-status'
      ? { ok: true, enabled: true, opencodeRunning: true, selectedModel: 'gemini-4-neon',
          tasks: { active: [{ id: 'ses_live1', status: 'running', title: 'Live Build', startedAt: Date.now() - 5000 }], queued: [], recent: [] } }
      : { ok: true, items: [], session: { active: true, title: 'Live Build' } },
  });
  try {
    const topbar = doc.getElementById('ag-prism-oc-topbar');
    const root = doc.getElementById('ag-prism-oc-studio');
    const popover = doc.getElementById('ag-prism-oc-popover');
    const stream = doc.getElementById('ag-prism-oc-stream');
    assert.ok(topbar && root && popover && stream);

    assert.equal(topbar.parentElement, toolbar);
    assert.equal(topbar.nextElementSibling, themeBtn);
    assert.equal(topbar.getAttribute('data-ag-owned'), '1');
    assert.equal(topbar.querySelector('[data-oc-el="pill-quota"]'), null);

    assert.equal(root.style.display, 'block');
    assert.equal(root.querySelector('[data-oc-el="pill-btn"]'), null);
    assert.equal(root.querySelector('.oc-live-feed'), null);
    const robotW = parseFloat(root.querySelector('[data-oc-el="robot-wrap"]').style.width);
    assert.ok(robotW >= 136 && robotW <= 184, 'robotW=' + robotW);

    await new Promise((r) => setTimeout(r, 10));
    assert.equal(stream.style.display, 'flex');
    const clearance = parseFloat(stream.style.bottom) - (800 - 610);
    assert.ok(clearance >= Math.max(48, Math.round(robotW * 0.43)), 'clearance=' + clearance + ' robotW=' + robotW);
  } finally {
    rt.destroy();
  }
  assert.equal(doc.getElementById('ag-prism-oc-topbar'), null);
  assert.equal(doc.getElementById('ag-prism-oc-popover'), null);
  assert.equal(doc.getElementById('ag-prism-oc-studio'), null);
  assert.equal(doc.getElementById('ag-prism-oc-stream'), null);
});

test('Scheme A: approval card & New Conversation home action bar yield rootEl while topbar stays visible & opens popover', () => {
  const s1 = setupScene({ vw: 1200, vh: 800, compRect: [280, 620, 640, 110] });
  const approval = s1.container.appendChild(new s1.MiniNode('div')).setRect(300, 520, 560, 84);
  approval.setAttribute('data-testid', 'inline-permission-card');
  const rt1 = createRuntime({ window: s1.win, document: s1.doc, call: async () => ({ ok: true, enabled: true }) });
  try {
    const top1 = s1.doc.getElementById('ag-prism-oc-topbar').setRect(960, 6, 130, 24);
    const pop1 = s1.doc.getElementById('ag-prism-oc-popover');
    assert.equal(s1.doc.getElementById('ag-prism-oc-studio').style.display, 'none');
    assert.equal(rt1.getDebugState().visible, false);
    assert.equal(s1.win.__agPrismOcStudioGeom?.reserve ?? 0, 0);
    assert.equal(top1.parentElement, s1.toolbar);
    assert.notEqual(top1.style.display, 'none');
    top1.querySelector('[data-oc-el="pill-btn"]').click();
    assert.ok(pop1.classList.contains('is-open'));
    assert.equal(pop1.parentElement, s1.doc.body);
    assert.equal(pop1.style.top, '36px');
  } finally { rt1.destroy(); }

  const s2 = setupScene({ vw: 1200, vh: 800, compRect: [280, 620, 640, 110], home: true });
  const picker = s2.container.appendChild(new s2.MiniNode('button')).setRect(292, 578, 124, 30);
  picker.textContent = 'Select Project';
  const rt2 = createRuntime({ window: s2.win, document: s2.doc, call: async () => ({ ok: true, enabled: true }) });
  try {
    const top2 = s2.doc.getElementById('ag-prism-oc-topbar').setRect(960, 6, 130, 24);
    assert.equal(s2.doc.getElementById('ag-prism-oc-studio').style.display, 'none');
    assert.equal(rt2.getDebugState().visible, false);
    assert.equal(top2.parentElement, s2.toolbar);
    top2.querySelector('[data-oc-el="pill-btn"]').click();
    assert.ok(s2.doc.getElementById('ag-prism-oc-popover').classList.contains('is-open'));
  } finally { rt2.destroy(); }
});

test('OpenCode Live stream pushes autoscroll-viewport up and cleans up on close/destroy', async () => {
  const { win, doc, MiniNode, container } = setupScene({ vw: 1280, vh: 800, compRect: [320, 620, 640, 110] });
  const vp = container.appendChild(new MiniNode('div')).setRect(0, 36, 1280, 584);
  vp.setAttribute('data-testid', 'autoscroll-viewport');
  vp.clientHeight = 584; vp.scrollHeight = 1400; vp.scrollTop = 760;
  const call = async (action) => action === 'get-status'
    ? { ok: true, enabled: true, opencodeRunning: true, selectedModel: 'gemini-4-neon',
        tasks: { active: [{ id: 'ses_push1', status: 'running', title: 'Push Test', startedAt: Date.now() - 2000 }], queued: [], recent: [] } }
    : { ok: true, items: [], session: { active: true, title: 'Push Test' } };
  const rt = createRuntime({ window: win, document: doc, call });
  try {
    const stream = doc.getElementById('ag-prism-oc-stream').setRect(328, 360, 624, 210);
    await new Promise((r) => setTimeout(r, 10));
    const availH = Math.max(120, Math.round(360 - 36 - 10));
    assert.equal(vp.getAttribute('data-ag-oc-stream-vp'), '1');
    assert.equal(vp.style['--ag-oc-vp-max-h'], availH + 'px');
    assert.equal(vp.scrollTop, 760 + (584 - availH));
    stream.querySelector('[data-s="x"]').click();
    assert.equal(vp.getAttribute('data-ag-oc-stream-vp'), null);
    assert.equal(vp.style['--ag-oc-vp-max-h'], '');
  } finally { rt.destroy(); }
});
