import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * 依據材質與渲染屬性對靜態 Mesh 進行無損合批 (Static Batching)，大幅降低 Draw Calls。
 * - 自動跳過 InstancedMesh、SkinnedMesh、MorphTarget、多材質陣列與 exclude 集合內的所有動態子樹
 * - 處理非索引轉換、缺少法線/UV 補齊、不一致屬性剔除、與負行列式縮放保護
 */
export function mergeStaticMeshesByMaterial(root, { exclude = [] } = {}) {
  const excludedSet = new Set();
  for (const node of exclude) {
    if (!node) continue;
    node.traverse((child) => excludedSet.add(child));
  }

  root.updateMatrixWorld(true);
  const invRoot = root.matrixWorld.clone().invert();

  const buckets = new Map();
  const candidates = [];

  root.traverse((obj) => {
    if (obj === root) return;
    if (!obj.isMesh) return;
    if (obj.isInstancedMesh || obj.isSkinnedMesh) return;
    if (excludedSet.has(obj)) return;
    if (Array.isArray(obj.material)) return;
    if (obj.morphTargetInfluences && obj.morphTargetInfluences.length > 0) return;
    if (!obj.geometry || !obj.geometry.attributes || !obj.geometry.attributes.position) return;
    if (!obj.material) return;
    candidates.push(obj);
  });

  const relMat = new THREE.Matrix4();
  for (const mesh of candidates) {
    relMat.multiplyMatrices(invRoot, mesh.matrixWorld);
    // 跳過負縮放矩陣避免三角面繞序與法線翻轉
    if (relMat.determinant() < 0) continue;

    const hasColor = Boolean(mesh.geometry.attributes.color);
    const key = `${mesh.material.uuid}_${mesh.castShadow ? 1 : 0}_${mesh.receiveShadow ? 1 : 0}_${mesh.renderOrder}_${hasColor ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mesh.material,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        renderOrder: mesh.renderOrder,
        hasColor,
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(mesh);
  }

  let mergedCount = 0;
  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;

    const geos = [];
    for (const mesh of bucket.meshes) {
      let g = mesh.geometry.clone();
      if (g.index) {
        const nonIdx = g.toNonIndexed();
        g.dispose();
        g = nonIdx;
      }

      relMat.multiplyMatrices(invRoot, mesh.matrixWorld);
      g.applyMatrix4(relMat);

      if (!g.attributes.normal) {
        g.computeVertexNormals();
      }
      const vCount = g.attributes.position.count;
      if (!g.attributes.uv) {
        g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(vCount * 2), 2));
      }

      // 統一保留 position, normal, uv (+ color 若該桶有頂點色)
      const keep = bucket.hasColor ? ['position', 'normal', 'uv', 'color'] : ['position', 'normal', 'uv'];
      for (const attrName of Object.keys(g.attributes)) {
        if (!keep.includes(attrName)) {
          g.deleteAttribute(attrName);
        }
      }
      geos.push(g);
    }

    const mergedGeo = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!mergedGeo) continue;

    // 建立合併網格並移除舊零散 Mesh
    const mergedMesh = new THREE.Mesh(mergedGeo, bucket.material);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.renderOrder = bucket.renderOrder;
    mergedMesh.name = `Merged_${bucket.material.name || bucket.material.type}`;
    root.add(mergedMesh);

    for (const oldMesh of bucket.meshes) {
      if (oldMesh.parent) oldMesh.parent.remove(oldMesh);
      mergedCount++;
    }
  }

  // 清除空掉的純容器 Group（保護 root 本身與排除節點及其祖先）
  const protectedAncestors = new Set();
  protectedAncestors.add(root);
  for (const node of exclude) {
    let cur = node;
    while (cur) {
      protectedAncestors.add(cur);
      cur = cur.parent;
    }
  }

  function pruneEmptyGroups(node) {
    if (!node.children || node.children.length === 0) return;
    const snapshot = [...node.children];
    for (const child of snapshot) {
      pruneEmptyGroups(child);
      if (
        child.isGroup &&
        child.children.length === 0 &&
        !protectedAncestors.has(child) &&
        !excludedSet.has(child)
      ) {
        node.remove(child);
      }
    }
  }
  pruneEmptyGroups(root);

  return mergedCount;
}
