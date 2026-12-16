/**
 * projection3DEngine.js
 * Zero-dependency 3D orthographic/weak-perspective camera projection,
 * painter's-algorithm depth sorting, and camera presets for SVG 3D Optimization Graphs.
 */

export const CAMERA_PRESETS = {
  ISO: { label: 'ISO', yaw: -38, pitch: 26 },
  TOP: { label: 'TOP', yaw: 0, pitch: 86 },
  FRONT: { label: 'FRONT', yaw: 0, pitch: 6 },
  SIDE: { label: 'SIDE', yaw: -90, pitch: 6 },
};

const DEG2RAD = Math.PI / 180;

/**
 * Projects a 3D world point { x, y, z } (where x = X₁, y = X₂, z = X₃ / Z-height)
 * into 2D SVG screen coordinates { sx, sy, depth }.
 * World axes convention: X₁ right-forward, X₂ depth/left-back, Z up.
 */
export function project3DPoint(pt, camera = {}) {
  const {
    yaw = -38,
    pitch = 26,
    scale = 28,
    cx = 460,
    cy = 310,
    center = { x: 0, y: 0, z: 0 },
    perspective = 0.0012,
  } = camera;

  const dx = (pt.x ?? 0) - (center.x ?? 0);
  const dy = (pt.y ?? 0) - (center.y ?? 0);
  const dz = (pt.z ?? 0) - (center.z ?? 0);

  const yRad = yaw * DEG2RAD;
  const pRad = pitch * DEG2RAD;

  // Rotate around vertical Z axis (yaw)
  const cosY = Math.cos(yRad);
  const sinY = Math.sin(yRad);
  const x1 = dx * cosY - dy * sinY;
  const y1 = dx * sinY + dy * cosY;
  const z1 = dz;

  // Tilt around horizontal screen axis (pitch)
  const cosP = Math.cos(pRad);
  const sinP = Math.sin(pRad);
  const y2 = y1 * cosP - z1 * sinP;
  const z2 = y1 * sinP + z1 * cosP;

  // Gentle perspective foreshortening without extreme distortion
  const perspFactor = 1 / Math.max(0.35, 1 - y2 * perspective);

  return {
    sx: cx + x1 * scale * perspFactor,
    sy: cy - z2 * scale * perspFactor,
    depth: y2,
  };
}

/**
 * Sorts face objects back-to-front by average projected depth (Painter's algorithm).
 */
export function sortFacesByDepth(faces = []) {
  return [...faces].sort((a, b) => (a.avgDepth ?? 0) - (b.avgDepth ?? 0));
}
