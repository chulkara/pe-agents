// Unit coverage for the rolling button labels (src/site/roll.ts): initial
// wrapping, the corner-popup exclusion, repeated scans, dynamically added
// buttons, and React-driven label updates keeping the rolling copy in step.
// The tests run on a small structural DOM stub - just the parts roll.ts
// touches - so they stay inside the node test runner like every other unit.
import test from 'node:test';
import assert from 'node:assert/strict';

// --- A minimal DOM stub -----------------------------------------------
class StubText {
  constructor(text) { this.nodeType = 3; this.textContent = text; this.parentNode = null; }
}
class StubElement {
  constructor(tag, className = '') {
    this.nodeType = 1; this.tagName = tag.toUpperCase(); this.className = className;
    this.childNodes = []; this.parentNode = null; this.attrs = {};
  }
  get textContent() {
    return this.childNodes.map(n => n.textContent ?? '').join('');
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  #adopt(n) { if (n.parentNode) n.parentNode.childNodes = n.parentNode.childNodes.filter(c => c !== n); n.parentNode = this; }
  appendChild(n) { this.#adopt(n); this.childNodes.push(n); return n; }
  append(...ns) { ns.forEach(n => this.appendChild(n)); }
  insertBefore(n, ref) {
    this.#adopt(n);
    const i = this.childNodes.indexOf(ref);
    if (i < 0) this.childNodes.push(n); else this.childNodes.splice(i, 0, n);
    return n;
  }
  matches(sel) {
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    const m = sel.match(/^(\w+)\[([\w-]+)\]$/); // e.g. span[data-t]
    if (m) return this.tagName === m[1].toUpperCase() && m[2] in this.attrs;
    return false;
  }
  closest(sel) {
    let el = this;
    while (el) { if (el.nodeType === 1 && el.matches(sel)) return el; el = el.parentNode; }
    return null;
  }
  querySelectorAll(sel) {
    const out = [];
    const walk = el => { for (const c of el.childNodes) if (c.nodeType === 1) { if (c.matches(sel)) out.push(c); walk(c); } };
    walk(this);
    return out;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
globalThis.document = { createElement: tag => new StubElement(tag) };

const { wrap, scan, syncRoll } = await import('../src/site/roll.ts');

const button = (label, className = 'ks-btn') => {
  const btn = new StubElement('a', className);
  btn.appendChild(new StubText('  ' + label + ' '));
  btn.appendChild(new StubElement('svg')); // the Arrow stays outside the roll
  return btn;
};

test('wrapping moves the live label into a roll with a CSS-drawn copy', () => {
  const btn = button('Value my company');
  const label = btn.childNodes[0];
  wrap(btn);
  const box = btn.querySelector('.k-roll');
  assert.ok(box, 'the roll box exists');
  assert.equal(btn.childNodes[0], box, 'the roll replaces the label position');
  const [top, under] = box.childNodes;
  assert.equal(top.childNodes[0], label, 'the original text node moved, not replaced');
  assert.equal(under.getAttribute('data-t'), 'Value my company');
  assert.equal(under.getAttribute('aria-hidden'), 'true');
  assert.equal(under.textContent, '', 'the copy holds no text of its own');
  assert.equal(btn.textContent, 'Value my company', 'the button still reads as one label');
});

test('corner popups are left alone', () => {
  const corner = new StubElement('div', 'kc-corner');
  const btn = button('Get in touch');
  corner.appendChild(btn);
  wrap(btn);
  assert.equal(btn.querySelector('.k-roll'), null);
});

test('repeated scans never double-wrap', () => {
  const root = new StubElement('div');
  root.appendChild(button('Browse companies for sale'));
  scan(root); scan(root); scan(root);
  assert.equal(root.querySelectorAll('.k-roll').length, 1);
});

test('a dynamically inserted button is wrapped by the next scan', () => {
  const root = new StubElement('div');
  scan(root);
  const late = button('Sign in');
  root.appendChild(late);
  scan(late); // what the observer does for added nodes
  assert.ok(late.querySelector('.k-roll'));
  assert.ok(late.matches('.ks-btn'), 'scan also wraps a root that is itself a button');
});

test('a React label update keeps the rolling copy in step', () => {
  const btn = button('Value my company');
  const label = btn.childNodes[0];
  wrap(btn);
  label.textContent = 'Refine this estimate'; // what React does on re-render
  syncRoll(label); // what the observer does on characterData
  const under = btn.querySelector('span[data-t]');
  assert.equal(under.getAttribute('data-t'), 'Refine this estimate');
  assert.equal(btn.textContent, 'Refine this estimate');
});

test('a text node outside any roll is ignored by the sync', () => {
  const p = new StubElement('p');
  const t = new StubText('plain words');
  p.appendChild(t);
  assert.doesNotThrow(() => syncRoll(t));
  assert.doesNotThrow(() => syncRoll(new StubText('orphan')));
});
