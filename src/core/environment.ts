/**
 * Procedural studio environment: a black room with lightformers (one large overhead softbox,
 * two strip lights, a warm bounce card) baked with PMREM. No HDR files.
 */
import {
  BackSide,
  BoxGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  type WebGPURenderer,
  type Texture,
} from 'three/webgpu';

export function createStudioEnvironment(renderer: WebGPURenderer): { texture: Texture; dispose(): void } {
  const env = new Scene();
  const disposables: { dispose(): void }[] = [];
  const room = new Mesh(
    new SphereGeometry(50, 24, 16),
    new MeshBasicMaterial({ color: 0x050506, side: BackSide }),
  );
  env.add(room);
  disposables.push(room.geometry, room.material);
  const panel = (
    w: number,
    h: number,
    c: number,
    intensity: number,
    pos: [number, number, number],
    look: [number, number, number],
  ) => {
    const mat = new MeshBasicMaterial({ color: new Color(c).multiplyScalar(intensity) });
    const m = new Mesh(new PlaneGeometry(w, h), mat);
    m.position.set(...pos);
    m.lookAt(...look);
    env.add(m);
    disposables.push(m.geometry, mat);
  };
  // overhead softbox, slightly behind: long soft gradients on polished surfaces
  panel(34, 16, 0xffffff, 1.25, [0, 30, 8], [0, 0, 0]);
  // two strip lights raking from the sides: crisp lines along anglage and screws
  panel(2.2, 40, 0xeef2ff, 5.5, [-28, 6, 14], [0, 0, 0]);
  panel(2.2, 40, 0xfff4e6, 4.0, [30, -4, 10], [0, 0, 0]);
  // warm bounce card low in front: lifts the gilt
  panel(18, 6, 0xffc98a, 0.9, [0, -26, 22], [0, 0, 0]);
  // a big dim card behind the camera: what flat gilt and steel faces see when they face the lens
  panel(30, 20, 0xfff1dc, 0.28, [8, 14, 34], [0, 0, 0]);
  // a card up and behind: the face the escapement macro shows the lens at its low angle
  panel(20, 8, 0xffffff, 1.2, [0, 28, -15], [0, 0, 0]);
  // small kicker behind for rim light on bevels
  panel(8, 8, 0xffffff, 3.0, [6, 10, -30], [0, 0, 0]);
  const block = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0x000000 }));
  disposables.push(block.geometry, block.material);
  const pmrem = new PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.035);
  pmrem.dispose();
  for (const d of disposables) d.dispose();
  return { texture: rt.texture, dispose: () => rt.dispose() };
}
