// Rolling button labels, in the style Karan sent (LEGALFLY's hover): on
// hover or keyboard focus the label slides up out of the button while a
// second copy rises from below. Plain buttons only - the corner popups
// (.kc-corner) keep their quiet labels.
//
// The wrap happens here, after mount, so the JSX stays plain. The original
// text node is MOVED into the first span, never replaced, so React keeps
// ownership of it and a label that ever re-renders still updates on screen;
// the observer keeps the rolling copy's data-t in step with such updates.
// The copy is drawn by CSS (content: attr(data-t)) so the button's
// textContent and innerText stay a single label for tests and tools.
// The whole enhancement is skipped under reduced motion.
const TEXT_NODE = 3;
const ELEMENT_NODE = 1;
const wrapped = new WeakSet<Element>();

/** Wraps one button's label. Exported for unit tests. */
export function wrap(btn: Element) {
  if (wrapped.has(btn) || btn.closest('.kc-corner') || btn.querySelector('.k-roll')) return;
  wrapped.add(btn);
  const text = Array.from(btn.childNodes).find(
    n => n.nodeType === TEXT_NODE && n.textContent && n.textContent.trim()
  );
  if (!text || !text.textContent) return;
  text.textContent = text.textContent.trim();
  const box = document.createElement('span');
  box.className = 'k-roll';
  const top = document.createElement('span');
  const under = document.createElement('span');
  under.setAttribute('aria-hidden', 'true');
  under.setAttribute('data-t', text.textContent);
  btn.insertBefore(box, text);
  top.appendChild(text); // moves the live node; React still owns it
  box.append(top, under);
}

/** Wraps every plain button under root. Exported for unit tests. */
export function scan(root: ParentNode | Element) {
  if ('matches' in root && (root as Element).matches('.ks-btn')) wrap(root as Element);
  if ('querySelectorAll' in root) root.querySelectorAll('.ks-btn').forEach(wrap);
}

/** Keeps the rolling copy in step when React updates a wrapped label.
    Exported for unit tests. */
export function syncRoll(node: Node) {
  const parent = node.parentNode;
  if (!parent || (parent as Element).nodeType !== ELEMENT_NODE) return;
  const box = (parent as Element).closest('.k-roll');
  if (!box) return;
  const copy = box.querySelector('span[data-t]');
  const t = (node.textContent || '').trim();
  if (copy && copy.getAttribute('data-t') !== t) copy.setAttribute('data-t', t);
}

let started = false;
export function initButtonRoll() {
  if (started || typeof window === 'undefined' || typeof MutationObserver === 'undefined') return;
  if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  started = true;
  const go = () => {
    scan(document);
    new MutationObserver(muts => {
      for (const m of muts) {
        if (m.type === 'characterData') { syncRoll(m.target); continue; }
        m.addedNodes.forEach(n => { if (n.nodeType === ELEMENT_NODE) scan(n as Element); });
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true });
  else go();
}
