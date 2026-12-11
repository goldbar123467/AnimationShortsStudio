type Child = Node | string | number | null | undefined | false;
type Attrs = Record<string, unknown> | null;

/**
 * Tiny hyperscript helper: h('div.panel#id', { onclick, style }, ...children)
 */
export function h<T extends HTMLElement = HTMLElement>(sel: string, attrs?: Attrs, ...children: (Child | Child[])[]): T {
  const m = sel.match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i);
  const tag = m?.[1] || 'div';
  const el = document.createElement(tag) as T;
  const rest = m?.[2] ?? '';
  for (const part of rest.match(/[.#][\w-]+/g) ?? []) {
    if (part[0] === '.') el.classList.add(part.slice(1));
    else el.id = part.slice(1);
  }
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') {
        el.addEventListener(k.slice(2), v as EventListener);
      } else if (k === 'style' && typeof v === 'object') {
        Object.assign(el.style, v);
      } else if (k === 'class') {
        el.className += ` ${v as string}`;
      } else if (k === 'html') {
        el.innerHTML = v as string;
      } else if (k in el && typeof v !== 'string') {
        (el as unknown as Record<string, unknown>)[k] = v;
      } else {
        el.setAttribute(k, v === true ? '' : String(v));
      }
    }
  }
  append(el, children);
  return el;
}

function append(el: HTMLElement, children: (Child | Child[])[]): void {
  for (const c of children) {
    if (Array.isArray(c)) append(el, c);
    else if (c === null || c === undefined || c === false) continue;
    else el.append(c instanceof Node ? c : String(c));
  }
}

export function clear(el: HTMLElement): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

export function img(src: string, cls = 'px-icon'): HTMLImageElement {
  const i = document.createElement('img');
  i.src = src;
  i.className = cls;
  i.draggable = false;
  return i;
}
