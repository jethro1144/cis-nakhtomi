import * as THREE from 'three';

const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

export class Pass {
  constructor(frag, uniforms = {}, vert) {
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: vert || 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: frag,
    });
    this.u = this.mat.uniforms;
    this.scene = new THREE.Scene();
    const m = new THREE.Mesh(tri, this.mat); m.frustumCulled = false; this.scene.add(m); Pass.all.push(this);
  }
  render(r, rt = null, layer = 0) { r.setRenderTarget(rt, layer); r.render(this.scene, cam); }
}

Pass.all = []; // every full-screen shader, so that they can be compiled together while the first screen loads

export const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, {
  type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  depthBuffer: false, generateMipmaps: false, ...o,
});

export function rtArray(size, layers, o) {
  const t = new THREE.WebGLArrayRenderTarget(size, size, layers, { depthBuffer: false });
  Object.assign(t.texture, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace }, o);
  return t;
}
export function rt3D(size, o) {
  const t = new THREE.WebGL3DRenderTarget(size, size, size, { depthBuffer: false });
  Object.assign(t.texture, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, generateMipmaps: false }, o);
  return t;
}
// build the mip chain once every layer has been drawn
export function mips(renderer, target) {
  const gl = renderer.getContext(), p = renderer.properties.get(target.texture);
  const T = target.isWebGL3DRenderTarget ? gl.TEXTURE_3D : target.isWebGLArrayRenderTarget ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
  renderer.setRenderTarget(null);
  renderer.state.bindTexture(T, p.__webglTexture);
  gl.generateMipmap(T);
  renderer.state.unbindTexture();
}

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
