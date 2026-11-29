// Minimal DOMMatrix polyfill for Node.js (pdf-parse / pdfjs-dist)
if (typeof globalThis.DOMMatrix === 'undefined') {
  class DOMMatrix {
    constructor(init) {
      this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0;
      if (init && typeof init === 'string') {
        // parse matrix string like "matrix(a,b,c,d,e,f)"
        const m = init.match(/matrix\(([^)]+)\)/);
        if (m) {
          const vals = m[1].split(',').map(v => parseFloat(v.trim()));
          if (vals.length >= 6) {
            this.a = vals[0]; this.b = vals[1]; this.c = vals[2];
            this.d = vals[3]; this.e = vals[4]; this.f = vals[5];
          }
        }
      } else if (Array.isArray(init) && init.length >= 6) {
        this.a = init[0]; this.b = init[1]; this.c = init[2];
        this.d = init[3]; this.e = init[4]; this.f = init[5];
      } else if (init && typeof init === 'object') {
        this.a = init.a ?? 1; this.b = init.b ?? 0; this.c = init.c ?? 0;
        this.d = init.d ?? 1; this.e = init.e ?? 0; this.f = init.f ?? 0;
      }
    }
    multiply(other) {
      const m = new DOMMatrix();
      m.a = this.a * other.a + this.c * other.b;
      m.b = this.b * other.a + this.d * other.b;
      m.c = this.a * other.c + this.c * other.d;
      m.d = this.b * other.c + this.d * other.d;
      m.e = this.a * other.e + this.c * other.f + this.e;
      m.f = this.b * other.e + this.d * other.f + this.f;
      return m;
    }
    translate(tx, ty) {
      const m = new DOMMatrix();
      m.e = tx; m.f = ty;
      return this.multiply(m);
    }
    scale(sx, sy) {
      const m = new DOMMatrix();
      m.a = sx; m.d = sy ?? sx;
      return this.multiply(m);
    }
    rotate(angle) {
      const rad = angle * Math.PI / 180;
      const m = new DOMMatrix();
      m.a = Math.cos(rad); m.b = Math.sin(rad);
      m.c = -Math.sin(rad); m.d = Math.cos(rad);
      return this.multiply(m);
    }
    transformPoint(point) {
      return {
        x: this.a * (point?.x ?? 0) + this.c * (point?.y ?? 0) + this.e,
        y: this.b * (point?.x ?? 0) + this.d * (point?.y ?? 0) + this.f,
      };
    }
    toString() {
      return `matrix(${this.a}, ${this.b}, ${this.c}, ${this.d}, ${this.e}, ${this.f})`;
    }
    static fromMatrix(m) { return new DOMMatrix(m); }
    static fromFloat32Array(a) { return new DOMMatrix(Array.from(a)); }
    static fromFloat64Array(a) { return new DOMMatrix(Array.from(a)); }
  }
  globalThis.DOMMatrix = DOMMatrix;
  globalThis.DOMMatrixReadOnly = DOMMatrix;
}

if (typeof globalThis.DOMPoint === 'undefined') {
  class DOMPoint {
    constructor(x = 0, y = 0, z = 0, w = 1) {
      this.x = x; this.y = y; this.z = z; this.w = w;
    }
    static fromPoint(p) { return new DOMPoint(p?.x, p?.y, p?.z, p?.w); }
  }
  globalThis.DOMPoint = DOMPoint;
  globalThis.DOMPointReadOnly = DOMPoint;
}

if (typeof globalThis.DOMRect === 'undefined') {
  class DOMRect {
    constructor(x = 0, y = 0, width = 0, height = 0) {
      this.x = x; this.y = y; this.width = width; this.height = height;
      this.top = y; this.left = x; this.right = x + width; this.bottom = y + height;
    }
  }
  globalThis.DOMRect = DOMRect;
  globalThis.DOMRectReadOnly = DOMRect;
}
