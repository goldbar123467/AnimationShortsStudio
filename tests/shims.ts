/**
 * Just enough of the browser for the cast to build in Node (the tests).
 *
 * Nothing renders here: three.js objects are built (they carry positions
 * and animation state) but canvases, textures and audio are stand-ins.
 * Import this before anything that builds a model.
 */

const noop = (): void => {};

function fakeContext2D(): unknown {
  return new Proxy(
    {
      createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      getImageData: (_x: number, _y: number, w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      measureText: () => ({ width: 0 }),
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
      createPattern: () => ({}),
    },
    {
      get: (t, k) => (k in t ? t[k as keyof typeof t] : noop),
      set: () => true,
    },
  );
}

function fakeCanvas(): unknown {
  return {
    width: 1,
    height: 1,
    style: {},
    getContext: () => fakeContext2D(),
    addEventListener: noop,
    removeEventListener: noop,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1, height: 1 }),
  };
}

const g = globalThis as Record<string, unknown>;
g.window ??= globalThis;
g.devicePixelRatio ??= 1;
g.innerWidth ??= 1280;
g.innerHeight ??= 720;
g.addEventListener ??= noop;
g.removeEventListener ??= noop;
g.requestAnimationFrame ??= (fn: (t: number) => void) => setTimeout(() => fn(performance.now()), 16);
g.document ??= {
  createElement: (tag: string) => (tag === 'canvas' ? fakeCanvas() : { style: {}, append: noop, appendChild: noop, addEventListener: noop }),
  createElementNS: () => ({ style: {}, setAttribute: noop }),
  addEventListener: noop,
  querySelector: () => null,
  getElementById: () => null,
  hidden: true,
};
if (!('navigator' in g)) g.navigator = { userAgent: 'node', getGamepads: () => [] };

export {};
