import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RAILWAY} from '../alignment.js';
import {TRAIN, carPose, runningTrackLength, trainHead} from '../railway.js';

const interiorMaterials = new Set(['tm_seat', 'tm_map', 'tm_floor', 'tm_cabin_light', 'tm_ivory']);

// A district view only needs one draw call for the exterior of each rigid car.
function exterior(car) {
  car.updateWorldMatrix(true, true);
  const inverse = car.matrixWorld.clone().invert();
  const parts = [];
  car.traverse(mesh => {
    if (!mesh.isMesh || interiorMaterials.has(mesh.material.name)) return;
    const geometry = new T.BufferGeometry();
    for (const key of ['position', 'normal']) {
      geometry.setAttribute(key, mesh.geometry.getAttribute(key).clone());
    }
    geometry.setIndex(mesh.geometry.index);
    geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
    const colors = new Float32Array(geometry.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) mesh.material.color.toArray(colors, i);
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
    parts.push(geometry);
  });
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  merged.computeBoundingSphere();
  return merged;
}

export function reviewTrains(model, layer, camera, render) {
  const root = new T.Group();
  root.name = 'Tuen Ma trains';
  layer.add(root);
  const material = new T.MeshStandardMaterial({vertexColors: true, roughness: .67});
  const geometries = Array.from({length: TRAIN.cars}, (_, i) =>
    exterior(model.getObjectByName('car_' + String(i + 1).padStart(2, '0'))));
  const formations = [1, -1].map(direction => {
    const cars = geometries.map(geometry => new T.Mesh(geometry, material));
    root.add(...cars);
    return {direction, length: runningTrackLength(direction), cars};
  });
  const start = performance.now();
  // Open the comparison with a train passing through Hung Shui Kiu.
  const initialTime = (RAILWAY.stationU + TRAIN.pitch - trainHead(0, 1)) / TRAIN.speed;
  const projection = new T.Matrix4(), frustum = new T.Frustum(), sphere = new T.Sphere();
  let timer, wasVisible = false;

  function update() {
    clearTimeout(timer);
    if (document.hidden || !layer.visible) return;
    const seconds = initialTime + (performance.now() - start) / 1000;
    camera.updateWorldMatrix(true, false);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let visible = false;
    for (const {cars, direction, length} of formations) {
      const head = trainHead(seconds, direction);
      for (const [i, mesh] of cars.entries()) {
        const pose = carPose(head, i, direction);
        mesh.visible = pose.u >= 0 && pose.u <= length;
        if (!mesh.visible) continue;
        const flip = i === cars.length - 1 ? -1 : 1;
        mesh.position.copy(pose.position);
        mesh.rotation.set(pose.pitch * flip, pose.heading + (flip === -1 ? Math.PI : 0), 0, 'YXZ');
        mesh.updateMatrixWorld();
        sphere.copy(mesh.geometry.boundingSphere).applyMatrix4(mesh.matrixWorld);
        if (frustum.intersectsSphere(sphere)) visible = true;
      }
    }
    if (visible || wasVisible) render();
    wasVisible = visible;
    timer = setTimeout(update, visible ? 50 : 500);
  }
  document.addEventListener('visibilitychange', update);
  return {
    setLayer(ghost) {
      if (material.transparent !== ghost) {
        material.transparent = ghost;
        material.opacity = ghost ? .32 : 1;
        material.depthWrite = !ghost;
        material.needsUpdate = true;
      }
      update();
    }
  };
}
