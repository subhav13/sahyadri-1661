import * as T from "three";
// Reuse an unchanged view of the valley on machines with software GL.
// Only static scenery uses layer one. Fighters and telegraphs always render live.
export class ValleyCache {
  target = new T.WebGLRenderTarget(1, 1);
  eye = new T.Vector3(1000, 0, 0);
  orientation = new T.Quaternion();
  frames = 0;
  backdrop: T.Color | T.Texture | null;
  constructor(scene: T.Scene) {
    this.backdrop = scene.background as T.Color | T.Texture | null;
    for (const node of scene.children) {
      if (node instanceof T.Light) {
        node.layers.enable(1);
        continue;
      }
      if (node.userData.live || node instanceof T.Group) continue;
      node.layers.set(1);
    }
  }
  render(r: T.WebGLRenderer, scene: T.Scene, camera: T.Camera) {
    const w = r.domElement.width,
      h = r.domElement.height;
    const moved =
      this.eye.distanceToSquared(camera.position) > 0.0225 ||
      this.orientation.angleTo(camera.quaternion) > 0.018;
    if (
      this.frames++ < 3 ||
      moved ||
      w !== this.target.width ||
      h !== this.target.height
    ) {
      this.target.setSize(w, h);
      this.eye.copy(camera.position);
      this.orientation.copy(camera.quaternion);
      scene.background = this.backdrop;
      camera.layers.set(1);
      r.setRenderTarget(this.target);
      r.render(scene, camera);
      r.setRenderTarget(null);
      camera.layers.set(0);
      scene.background = this.target.texture;
    }
    r.render(scene, camera);
  }
}
