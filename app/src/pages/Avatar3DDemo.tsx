/* Avatar 3D DEMO — real Three.js + GLTF character, NOT the live studio.
   Model: "Casual Female" by Quaternius, Ultimate Animated Character Pack,
   CC0 1.0 (see public/models/ATTRIBUTION.md). Read-only: no Supabase,
   no coins, no student data touched. */
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const SKIN = ['#ffe0bd', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a21'];
const HAIR = ['#1c1410', '#3a2417', '#6b4429', '#b07d4f', '#e8c87a', '#c0c0c0', '#7a3b8f', '#2e6fd8', '#e05a7a'];
const TOPS = ['#26337f', '#d3a13d', '#e05a7a', '#2ea6a0', '#7a3b8f', '#c0392b', '#f2f5fb', '#222831'];
const BOTTOMS = ['#2c3e70', '#222831', '#6b7f9e', '#8d5524', '#5b8c5a', '#e05a7a', '#f2f5fb'];
const BGS: Record<string, { sky: string; floor: string; label: string }> = {
  studio: { sky: '#101a3d', floor: '#1b2752', label: 'Valor Studio' },
  sky: { sky: '#a8d8f0', floor: '#7fb8d8', label: 'Sky' },
  garden: { sky: '#bfe8c8', floor: '#6fae6f', label: 'Garden' },
  stage: { sky: '#2a103d', floor: '#3d1a52', label: 'Stage' },
  sunset: { sky: '#f2b880', floor: '#c97b5a', label: 'Sunset' },
};
const CLIPS = ['Idle', 'Walk', 'Run', 'Jump', 'Victory', 'SitDown'];

interface Look { skin: string; hair: string; top: string; bottom: string; shoe: string; hairStyle: string; hat: string; backpack: boolean; bg: string; clip: string; }
const DEFAULT: Look = { skin: '#c68642', hair: '#3a2417', top: '#26337f', bottom: '#2c3e70', shoe: '#e05a7a', hairStyle: 'original', hat: 'none', backpack: true, bg: 'studio', clip: 'Idle' };

export default function Avatar3DDemo() {
  const mount = useRef<HTMLDivElement>(null);
  const api = useRef<{ apply: (l: Look) => void; setPaused: (p: boolean) => void } | null>(null);
  const [look, setLook] = useState<Look>(DEFAULT);
  const [paused, setPaused] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [status, setStatus] = useState('Loading 3D character…');
  const lookRef = useRef(look); lookRef.current = look;
  const pausedRef = useRef(paused); pausedRef.current = paused;

  useEffect(() => {
    if (!mount.current) return;
    const el = mount.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BGS.studio.sky);
    scene.fog = new THREE.Fog(BGS.studio.sky, 8, 18);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
    camera.position.set(0.6, 1.35, 3.6);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.9, 0);
    controls.enableDamping = true; controls.dampingFactor = 0.08;
    controls.minDistance = 1.4; controls.maxDistance = 7;
    controls.maxPolarAngle = Math.PI * 0.55;

    scene.add(new THREE.HemisphereLight(0xffffff, 0x334, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(2.5, 4, 3); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xd3a13d, 1.2);
    rim.position.set(-3, 2.5, -2.5); scene.add(rim);
    const fill = new THREE.PointLight(0x88aaff, 6, 10); fill.position.set(-2, 1.5, 2.5); scene.add(fill);

    const floorMat = new THREE.MeshStandardMaterial({ color: BGS.studio.floor, roughness: 0.35, metalness: 0.1 });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.025, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0xd3a13d, roughness: 0.25, metalness: 0.8, emissive: 0x664d12 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.012; scene.add(ring);
    // backdrop pillars for depth
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 0.18),
        new THREE.MeshStandardMaterial({ color: 0x26337f, roughness: 0.4, metalness: 0.3 }));
      const a = Math.PI * (0.75 + i * 0.125);
      p.position.set(Math.cos(a) * 3.4, 1.6, Math.sin(a) * 3.4 - 1.2);
      scene.add(p);
    }

    let mixer: THREE.AnimationMixer | null = null;
    let actions: Record<string, THREE.AnimationAction> = {};
    let currentClip = '';
    const mats: Record<string, THREE.MeshStandardMaterial> = {};
    const accessories: Record<string, THREE.Object3D> = {};
    let disposed = false;

    const mat = (color: string, rough = 0.55) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05 });

    new GLTFLoader().load('/models/casual-female.gltf', (gltf) => {
      if (disposed) return;
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const s = 1.68 / size.y;
      model.scale.setScalar(s);
      model.position.y = -box.min.y * s;
      model.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          const m = (o as THREE.Mesh).material;
          (Array.isArray(m) ? m : [m]).forEach((mm) => {
            const std = mm as THREE.MeshStandardMaterial;
            std.roughness = 0.6; std.metalness = 0.02;
            if (std.name) mats[std.name] = std;
          });
        }
      });
      scene.add(model);

      // --- 3D accessories attached to bones (model units; bone scale applies) ---
      const bone = (name: string) => { let f: THREE.Object3D | null = null; model.traverse((o) => { if (o.name === name) f = o; }); return f as THREE.Object3D | null; };
      const head = bone('Head'); const torso = bone('Torso');
      const hairMat = mat(DEFAULT.hair, 0.75);
      if (head) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 18), hairMat);
        bun.position.set(0, 0.52, -0.24); bun.castShadow = true; head.add(bun); accessories.bun = bun;
        const pony = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.55, 8, 16), hairMat);
        pony.position.set(0, 0.18, -0.34); pony.rotation.x = 0.25; pony.castShadow = true; head.add(pony); accessories.ponytail = pony;
        const capGroup = new THREE.Group();
        const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.30, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#26337f', 0.5));
        capTop.scale.set(1, 0.75, 1.05);
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.34, 0.035, 24, 1, false, -0.7, 1.4), mat('#d3a13d', 0.5));
        brim.position.set(0, 0.01, 0.16); brim.rotation.x = 0.12;
        capGroup.add(capTop, brim); capGroup.position.set(0, 0.44, 0.02); capGroup.rotation.x = -0.06;
        capGroup.traverse((o) => { o.castShadow = true; });
        head.add(capGroup); accessories.cap = capGroup;
        const crown = new THREE.Group();
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.13, 24, 1, true),
          new THREE.MeshStandardMaterial({ color: 0xd3a13d, roughness: 0.2, metalness: 0.9, side: THREE.DoubleSide }));
        crown.add(band);
        for (let i = 0; i < 6; i++) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.17, 8), band.material);
          const a = (i / 6) * Math.PI * 2;
          spike.position.set(Math.cos(a) * 0.24, 0.14, Math.sin(a) * 0.24); crown.add(spike);
        }
        crown.position.set(0, 0.58, 0); crown.rotation.x = 0.08;
        head.add(crown); accessories.crown = crown;
        const glasses = new THREE.Group();
        const gm = mat('#222831', 0.3);
        [-0.13, 0.13].forEach((x) => {
          const lens = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.016, 10, 28), gm);
          lens.position.set(x, 0, 0); glasses.add(lens);
        });
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.025), gm); glasses.add(bridge);
        glasses.position.set(0, 0.34, 0.30);
        head.add(glasses); accessories.glasses = glasses;
      }
      if (torso) {
        const pack = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.30), mat('#2ea6a0', 0.65));
        body.geometry.translate(0, 0, 0);
        const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.36, 0.10), mat('#d3a13d', 0.6));
        pocket.position.set(0, -0.12, -0.19);
        const flap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.20, 0.32), mat('#26337f', 0.65));
        flap.position.y = 0.34;
        pack.add(body, pocket, flap);
        pack.position.set(0, 0.28, -0.42);
        pack.traverse((o) => { o.castShadow = true; });
        torso.add(pack); accessories.backpack = pack;
        accessories.packMats = body as unknown as THREE.Object3D;
      }
      accessories.hairMat = hairMat as unknown as THREE.Object3D;

      mixer = new THREE.AnimationMixer(model);
      gltf.animations.forEach((clip) => { actions[clip.name] = mixer!.clipAction(clip); });
      setStatus('');
      api.current?.apply(lookRef.current);
    }, undefined, () => setStatus('Could not load the 3D model — check connection and refresh.'));

    api.current = {
      apply: (l: Look) => {
        if (mats.Skin) mats.Skin.color.set(l.skin);
        if (mats.Face) mats.Face.color.set(l.skin);
        if (mats.Hair) { mats.Hair.color.set(l.hair); mats.Hair.transparent = l.hairStyle === 'buzz'; mats.Hair.opacity = l.hairStyle === 'buzz' ? 0.25 : 1; }
        if (mats.Shirt) mats.Shirt.color.set(l.top);
        if (mats.Pants) mats.Pants.color.set(l.bottom);
        if (mats.Belt) mats.Belt.color.set(l.shoe);
        const hm = accessories.hairMat as unknown as THREE.MeshStandardMaterial | undefined;
        if (hm) hm.color.set(l.hair);
        if (accessories.bun) accessories.bun.visible = l.hairStyle === 'bun';
        if (accessories.ponytail) accessories.ponytail.visible = l.hairStyle === 'ponytail';
        if (accessories.cap) accessories.cap.visible = l.hat === 'cap';
        if (accessories.crown) accessories.crown.visible = l.hat === 'crown';
        if (accessories.glasses) accessories.glasses.visible = l.hat === 'glasses';
        if (accessories.backpack) accessories.backpack.visible = l.backpack;
        const bg = BGS[l.bg] || BGS.studio;
        scene.background = new THREE.Color(bg.sky);
        scene.fog = new THREE.Fog(bg.sky, 8, 18);
        floorMat.color.set(bg.floor);
        if (mixer && actions[l.clip] && currentClip !== l.clip) {
          const next = actions[l.clip];
          next.reset().fadeIn(0.35).play();
          if (actions[currentClip]) actions[currentClip].fadeOut(0.35);
          currentClip = l.clip;
        }
      },
      setPaused: (p: boolean) => { if (mixer) mixer.timeScale = p ? 0 : 1; },
    };

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(el);
    const clock = new THREE.Clock();
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (mixer && !pausedRef.current) mixer.update(dt);
      controls.autoRotate = false;
      controls.update();
      renderer.render(scene, camera);
    };
    tick();
    return () => { disposed = true; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); renderer.dispose(); el.removeChild(renderer.domElement); };
  }, []);

  useEffect(() => { api.current?.apply(look); }, [look]);
  useEffect(() => { api.current?.setPaused(paused); }, [paused]);

  const swatches = (label: string, colors: string[], key: keyof Look) => (
    <div>
      <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {colors.map((c) => (
          <button key={c} aria-label={`${label} ${c}`} onClick={() => setLook({ ...look, [key]: c })}
            className={`h-9 w-9 rounded-full border-2 ${look[key] === c ? 'border-amber-400 ring-2 ring-amber-300' : 'border-white shadow'}`}
            style={{ background: c }} />
        ))}
      </div>
    </div>
  );
  const chips = (label: string, opts: [string, string][], key: keyof Look) => (
    <div>
      <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {opts.map(([v, t]) => (
          <button key={v} onClick={() => setLook({ ...look, [key]: v })}
            className={`min-h-[40px] rounded-full px-3 text-sm font-semibold ${look[key] === v ? 'bg-[#26337f] text-white' : 'bg-slate-100 text-slate-700'}`}>{t}</button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl p-3 sm:p-5">
      <div className="mb-3 rounded-2xl bg-[#101a3d] p-4 text-white">
        <h1 className="text-xl font-extrabold">🧍 Avatar 3D Demo</h1>
        <p className="mt-1 text-sm text-slate-200">Real 3D character (Three.js + GLTF) for approval only — the live Avatar Studio is unchanged. Drag to rotate, pinch/scroll to zoom.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="relative overflow-hidden rounded-3xl shadow-lg">
          <div ref={mount} className="h-[62vh] min-h-[420px] w-full touch-none lg:h-[72vh]" />
          {status && <p className="absolute inset-x-0 top-4 text-center text-sm font-semibold text-white drop-shadow">{status}</p>}
          <button onClick={() => setPaused(!paused)}
            className="absolute bottom-3 left-3 min-h-[44px] rounded-full bg-white/90 px-4 font-bold text-[#101a3d] shadow">
            {paused ? '▶ Play movement' : '⏸ Pause movement'}
          </button>
          <p className="absolute bottom-3 right-3 rounded-full bg-black/40 px-3 py-1 text-xs text-white">Calm &amp; Clear: pause stops all motion</p>
        </div>
        <div className="space-y-4 rounded-3xl bg-white p-4 shadow">
          {swatches('Skin tone', SKIN, 'skin')}
          {swatches('Hair color', HAIR, 'hair')}
          {chips('Hairstyle', [['original', 'Original'], ['bun', 'Bun'], ['ponytail', 'Ponytail'], ['buzz', 'Buzz cut']], 'hairStyle')}
          {swatches('Top / outfit', TOPS, 'top')}
          {swatches('Bottoms', BOTTOMS, 'bottom')}
          {swatches('Belt & shoe accent', TOPS, 'shoe')}
          {chips('Accessory', [['none', 'None'], ['cap', '🧢 Cap'], ['crown', '👑 Crown'], ['glasses', '👓 Glasses']], 'hat')}
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">Backpack</p>
            <button onClick={() => setLook({ ...look, backpack: !look.backpack })}
              className={`min-h-[40px] rounded-full px-3 text-sm font-semibold ${look.backpack ? 'bg-[#26337f] text-white' : 'bg-slate-100 text-slate-700'}`}>
              🎒 Backpack {look.backpack ? 'on' : 'off'}
            </button>
          </div>
          {chips('Background', Object.entries(BGS).map(([v, b]) => [v, b.label] as [string, string]), 'bg')}
          {chips('Pose / movement', CLIPS.map((c) => [c, c === 'SitDown' ? 'Sit' : c] as [string, string]), 'clip')}
          <p className="rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
            Demo limits, honestly: this free CC0 character has one outfit mesh, so tops/bottoms recolor but don't swap
            clothing shapes, and hairstyles are add-on pieces. Production quality like the concept needs a modular
            character asset (separate hair/clothing meshes) — see the plan Boone sent with this demo.
          </p>
        </div>
      </div>
    </div>
  );
}
