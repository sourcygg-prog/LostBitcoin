import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { setMaxAnisotropy } from './textures.js';

// Abschluss-Pass: Vignette, Filmkorn, chromatische Aberration, Farbgrading, Blenden
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.42 },
    uGrain: { value: 0.045 },
    uAberration: { value: 0.0016 },
    uFade: { value: 0 },
    uFlash: { value: 0 },
    uSaturation: { value: 1.0 },
    uLift: { value: new THREE.Vector3(0.006, 0.01, 0.022) },
    uGain: { value: new THREE.Vector3(1.03, 1.0, 0.97) },
    uDamage: { value: 0 },
    uFrost: { value: 0 },
    uAspect: { value: 1.6 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uVignette, uGrain, uAberration, uFade, uFlash, uSaturation, uDamage, uFrost, uAspect;
    uniform vec3 uLift, uGain;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*0.0) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec2 c = vUv - 0.5;
      float r2 = dot(c,c);
      vec2 off = c * r2 * uAberration * 8.0;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - off).b;
      // Grading
      float l = dot(col, vec3(0.2126,0.7152,0.0722));
      col = mix(vec3(l), col, uSaturation);
      col = col * uGain + uLift * (1.0 - col);
      // Vignette
      float v = smoothstep(0.85, 0.18, length(c * vec2(1.0, 0.85)) * (1.0 + uVignette));
      col *= mix(1.0, v, uVignette * 1.6);
      // Filmkorn
      float n = fract(sin(dot(vUv * vec2(1920.0,1080.0) + fract(uTime*7.13)*100.0, vec2(12.9898,78.233))) * 43758.5453) - 0.5;
      col += n * uGrain * (1.0 - l * 0.6);
      // Frost am Bildrand, wenn man zu lange draußen war
      if (uFrost > 0.001) {
        vec2 fp = vec2(vUv.x * uAspect, vUv.y);
        float n1 = vnoise(fp * 9.0), n2 = vnoise(fp * 23.0), n3 = vnoise(fp * 61.0);
        float fn = n1 * 0.5 + n2 * 0.33 + n3 * 0.17;
        float edge = max(abs(c.x), abs(c.y)) * 2.0;
        float d = mix(edge, length(c) * 1.414, 0.5);
        float th = 1.0 - uFrost * 0.36;
        float fr = smoothstep(th, th + 0.14, d + (fn - 0.5) * 0.3);
        float cr = smoothstep(0.5, 0.95, n2) * 0.45 + n3 * 0.2;
        vec3 ice = vec3(0.78, 0.86, 0.95) * (0.55 + cr);
        col = mix(col, ice, fr * (0.42 + cr * 0.3));
        col = mix(col, col * vec3(0.92, 0.97, 1.06), uFrost * 0.5);
      }
      col = mix(col, vec3(1.0), uFlash);
      col = mix(col, vec3(0.0), uFade);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export const QUALITY = {
  low: { level: 0, label: 'Niedrig', pixelRatio: 0.75, shadows: false, shadowSize: 512, bloom: false, msaa: 0, snow: 1500, trees: 0.55, aniso: 2 },
  medium: { level: 1, label: 'Mittel', pixelRatio: 1, shadows: true, shadowSize: 1024, bloom: true, msaa: 0, snow: 3000, trees: 0.8, aniso: 4 },
  high: { level: 2, label: 'Hoch', pixelRatio: 1.25, shadows: true, shadowSize: 2048, bloom: true, msaa: 4, snow: 5000, trees: 1, aniso: 8 },
  ultra: { level: 3, label: 'Ultra', pixelRatio: 2, shadows: true, shadowSize: 4096, bloom: true, msaa: 4, snow: 8000, trees: 1, aniso: 16 },
};

export class Renderer {
  constructor(container) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(r.domElement);
    r.domElement.id = 'game-canvas';
    setMaxAnisotropy(r.capabilities.getMaxAnisotropy());
    this.quality = QUALITY.high;
    this.time = 0;
  }

  setup(scene, camera) {
    this.scene = scene; this.camera = camera;
    this._buildComposer();
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  _buildComposer() {
    const q = this.quality;
    const r = this.renderer;
    if (this.composer) this.composer.dispose();
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), { type: THREE.HalfFloatType, samples: q.msaa });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.55, 0.6, 0.82);
    this.bloom.enabled = q.bloom;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
  }

  setQuality(key) {
    const q = QUALITY[key] || QUALITY.high;
    const changed = q !== this.quality;
    this.quality = q;
    const r = this.renderer;
    r.setPixelRatio(this.basePixelRatio() * (this.dynScale || 1));
    r.shadowMap.enabled = q.shadows;
    r.shadowMap.type = q.level >= 2 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    if (this.scene) this.applyShadowTiers();
    if (this.scene && changed) {
      this.scene.traverse((o) => {
        if (o.material) {
          const m = Array.isArray(o.material) ? o.material : [o.material];
          m.forEach((mm) => (mm.needsUpdate = true));
        }
        if (o.isLight && o.shadow && o.castShadow) {
          o.shadow.mapSize.set(o.userData.shadowScale ? q.shadowSize * o.userData.shadowScale : q.shadowSize, o.userData.shadowScale ? q.shadowSize * o.userData.shadowScale : q.shadowSize);
          if (o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; }
        }
      });
    }
    if (this.composer) { this._buildComposer(); this.resize(); }
  }

  // Jede Lichtquelle hat eine Mindest-Qualitätsstufe, ab der sie Schatten wirft
  // (Punktlicht-Schatten kosten sechs zusätzliche Render-Durchläufe).
  applyShadowTiers() {
    const lvl = this.quality.level;
    this.scene.traverse((o) => {
      if (!o.isLight || o.userData.shadowTier === undefined) return;
      o.castShadow = lvl >= o.userData.shadowTier;
      if (o.userData.staticShadow) { o.shadow.autoUpdate = false; o.shadow.needsUpdate = true; }
    });
  }

  // Schatten unbeweglicher Lichter gelegentlich neu zeichnen (Türen, Schubladen …)
  refreshStaticShadows() {
    if (!this.scene) return;
    this.scene.traverse((o) => { if (o.isLight && o.userData.staticShadow && o.castShadow) o.shadow.needsUpdate = true; });
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (this.quality) this.renderer.setPixelRatio(this.basePixelRatio() * (this.dynScale || 1));
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
    }
  }

  // Dynamische Auflösung: hält die Bildrate auf schwächeren Geräten (z. B. älteren iPads) stabil
  setDynamicScale(s) {
    s = Math.max(0.55, Math.min(1, s));
    if (Math.abs(s - (this.dynScale || 1)) < 0.01) return;
    this.dynScale = s;
    this.resize();
  }
  basePixelRatio() { return Math.min(2, (window.devicePixelRatio || 1) * this.quality.pixelRatio); }

  render(dt) {
    this.time += dt;
    const u = this.grade.uniforms;
    u.uTime.value = this.time;
    u.uFrost.value = this.frost || 0;
    u.uAspect.value = innerWidth / Math.max(1, innerHeight);
    this.composer.render(dt);
  }
}
