import * as BABYLON from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import { getTerrainHeight } from '../shared/geography.js';

/**
 * Blender -> Babylon.js Hybrid .glb Asset Registry
 *
 * 1. Automatically reads /models/manifest.json on startup. Any slot with `"enabled": true`
 *    loads a Draco/KTX2 compressed .glb exported from Blender, grounds it cleanly on the
 *    terrain, registers 4-cascade shadows & planar water reflections, and swaps out the
 *    procedural placeholder automatically!
 * 2. Supports LIVE drag-and-drop or file-picker loading of any .glb / .gltf file straight
 *    into the Himalayan Valley for instant Blender look-dev previewing!
 */
export function createAssetRegistry(scene, csm, reflectMeshes) {
  const loadedCustomRoots = [];

  function normalizeAndRegisterModel(meshes, targetPos, desiredHeight, rotY = 0) {
    const root = new BABYLON.TransformNode(`glb_root_${loadedCustomRoots.length}`, scene);
    const validMeshes = meshes.filter((m) => m instanceof BABYLON.AbstractMesh && m.getTotalVertices() > 0);
    if (validMeshes.length === 0) return root;

    // Parent top-level nodes under root
    for (const m of meshes) {
      if (!m.parent) m.parent = root;
    }

    // Compute combined bounding box to auto-scale & ground flush on terrain
    let minY = Infinity;
    let maxY = -Infinity;
    for (const m of validMeshes) {
      m.computeWorldMatrix(true);
      const bi = m.getBoundingInfo().boundingBox;
      if (bi.minimumWorld.y < minY) minY = bi.minimumWorld.y;
      if (bi.maximumWorld.y > maxY) maxY = bi.maximumWorld.y;
    }

    const rawHeight = Math.max(0.01, maxY - minY);
    const scaleFactor = desiredHeight > 0 ? desiredHeight / rawHeight : 1.0;
    root.scaling.setAll(scaleFactor);
    root.position.set(targetPos.x, targetPos.y - minY * scaleFactor, targetPos.z);
    root.rotation.y = rotY;

    for (const m of validMeshes) {
      m.receiveShadows = true;
      if (csm) csm.addShadowCaster(m, false);
      if (reflectMeshes) reflectMeshes.push(m);
    }

    loadedCustomRoots.push(root);
    return root;
  }

  /**
   * Checks /models/manifest.json and overrides any enabled hero slot with a Blender .glb!
   */
  async function loadManifestOverrides(proceduralSlotNodes) {
    try {
      const res = await fetch('/models/manifest.json', { cache: 'no-cache' });
      if (!res.ok) return { loaded: 0 };
      const manifest = await res.json();
      if (!manifest?.assets || !Array.isArray(manifest.assets)) return { loaded: 0 };

      let loaded = 0;
      for (const entry of manifest.assets) {
        if (!entry.enabled || !entry.file) continue;
        try {
          const result = await BABYLON.SceneLoader.ImportMeshAsync('', '/models/', entry.file, scene);
          const slotNode = proceduralSlotNodes?.[entry.slot];
          const x = entry.position?.[0] ?? (slotNode ? slotNode.position.x : 0);
          const zCan = entry.position?.[2] ?? (slotNode ? -slotNode.position.z : 0);
          const y = entry.position?.[1] ?? getTerrainHeight(x, zCan);
          const rotY = entry.rotationY ?? (slotNode ? slotNode.rotation.y : 0);

          normalizeAndRegisterModel(
            result.meshes,
            new BABYLON.Vector3(x, y, -zCan),
            entry.targetHeight ?? 0,
            rotY
          );

          // Hide the procedural placeholder cleanly when Blender hero .glb replaces it
          if (slotNode && entry.replacePlaceholder !== false) {
            slotNode.setEnabled(false);
          }
          loaded++;
        } catch (err) {
          console.warn(`[AssetRegistry] Skipping ${entry.file}:`, err.message);
        }
      }
      return { loaded };
    } catch {
      return { loaded: 0 };
    }
  }

  /**
   * Loads a user-dropped local .glb/.gltf File right onto the Durbar Plaza courtyard!
   */
  async function loadDroppedFile(file, dropTargetVec) {
    const ext = file.name.toLowerCase().endsWith('.gltf') ? '.gltf' : '.glb';
    const blobUrl = URL.createObjectURL(file);
    try {
      const result = await BABYLON.SceneLoader.ImportMeshAsync('', '', blobUrl, scene, null, ext);
      const pos = dropTargetVec || new BABYLON.Vector3(-2.5, getTerrainHeight(-2.5, 11.5), -11.5);
      const root = normalizeAndRegisterModel(result.meshes, pos, 5.5, 0);
      return { root, name: file.name, meshCount: result.meshes.length };
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  }

  return {
    loadManifestOverrides,
    loadDroppedFile,
    getCustomCount: () => loadedCustomRoots.length,
  };
}
