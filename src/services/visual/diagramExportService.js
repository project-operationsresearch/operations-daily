/**
 * diagramExportService.js
 * Theme-resolved SVG serialization, 2x Retina PNG rasterization,
 * and POD Visual JSON config export / import (accepting both POD_VISUAL_V4 and solver JSONs).
 */

const CSS_VAR_RE = /var\(\s*(--[a-zA-Z0-9_-]+)(?:\s*,\s*([^)]+))?\s*\)/g;

function resolveCssVarsInString(str, computedRoot) {
  if (!str || typeof str !== 'string' || !str.includes('var(')) return str;
  return str.replace(CSS_VAR_RE, (_, varName, fallback) => {
    const val = computedRoot.getPropertyValue(varName).trim();
    if (val) return val;
    if (fallback) {
      return resolveCssVarsInString(fallback.trim(), computedRoot);
    }
    return '#4ade80';
  });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/**
 * Clones an SVG DOM node, resolves all CSS custom properties from active Dark/Light theme,
 * and inserts a solid background rect so offline viewers match the app theme identically.
 */
export function inlineComputedSvgStyles(svgElement) {
  if (!svgElement) return null;
  const clone = svgElement.cloneNode(true);
  const computedRoot = getComputedStyle(document.documentElement);

  const bgColor = computedRoot.getPropertyValue('--viz-bg').trim() || '#020804';
  const textColor = computedRoot.getPropertyValue('--text-main').trim() || '#4ade80';
  const fontMono = computedRoot.getPropertyValue('--font-retro').trim() || 'monospace';

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');

  const vb = (clone.getAttribute('viewBox') || '0 0 900 560').trim().split(/\s+/).map(Number);
  const [vx = 0, vy = 0, vw = 900, vh = 560] = vb;

  if (!clone.getAttribute('width')) clone.setAttribute('width', String(vw));
  if (!clone.getAttribute('height')) clone.setAttribute('height', String(vh));

  // Resolve CSS vars on every element in the cloned tree
  const allNodes = [clone, ...clone.querySelectorAll('*')];
  const attrNames = ['fill', 'stroke', 'color', 'stop-color', 'flood-color', 'style'];

  allNodes.forEach((node) => {
    attrNames.forEach((attr) => {
      const val = node.getAttribute(attr);
      if (val && val.includes('var(')) {
        node.setAttribute(attr, resolveCssVarsInString(val, computedRoot));
      }
    });
  });

  // Ensure default font & color at root
  clone.setAttribute('style', `background:${bgColor}; color:${textColor}; font-family:${fontMono};`);

  // Prepend solid background rectangle
  const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bgRect.setAttribute('x', String(vx));
  bgRect.setAttribute('y', String(vy));
  bgRect.setAttribute('width', String(vw));
  bgRect.setAttribute('height', String(vh));
  bgRect.setAttribute('fill', bgColor);
  clone.insertBefore(bgRect, clone.firstChild);

  return { clone, width: vw, height: vh };
}

export function exportDiagramSVG(svgElement, defaultPrefix = 'operations_diagram') {
  const prepared = inlineComputedSvgStyles(svgElement);
  if (!prepared) return false;
  const serializer = new XMLSerializer();
  const svgStr = `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(prepared.clone)}`;
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(blob, `${defaultPrefix}_${timestamp}.svg`);
  return true;
}

export function exportDiagramPNG(svgElement, defaultPrefix = 'operations_diagram', scale = 2) {
  return new Promise((resolve) => {
    const prepared = inlineComputedSvgStyles(svgElement);
    if (!prepared) {
      resolve(false);
      return;
    }

    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(prepared.clone);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(prepared.width * scale));
      canvas.height = Math.max(1, Math.round(prepared.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve(false);
        return;
      }
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, prepared.width, prepared.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) {
          resolve(false);
          return;
        }
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        downloadBlob(pngBlob, `${defaultPrefix}_${timestamp}.png`);
        resolve(true);
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(false);
    };
    img.src = url;
  });
}

export function exportVisualConfigJSON(moduleId, config, defaultPrefix = 'visual_config') {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const payload = {
    format: 'POD_VISUAL_V4',
    version: '4.0.0',
    moduleId,
    exportedAt: new Date().toISOString(),
    config,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `${defaultPrefix}_${timestamp}.json`);
}

function stripProtoKeys(obj) {
  if (Array.isArray(obj)) return obj.map(stripProtoKeys);
  if (obj && typeof obj === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      clean[k] = stripProtoKeys(v);
    }
    return clean;
  }
  return obj;
}

/**
 * Parses an imported JSON string for Visual Studio.
 * Supports both native POD_VISUAL_V4 configs and raw Solver JSON exports.
 */
export function parseImportedVisualJSON(rawText, expectedModuleId = null) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { error: 'Invalid JSON syntax in imported file.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { error: 'Imported JSON must contain an object.' };
  }

  const safe = stripProtoKeys(parsed);

  if (safe.format === 'POD_VISUAL_V4' && safe.config && typeof safe.config === 'object') {
    if (expectedModuleId && safe.moduleId && safe.moduleId !== expectedModuleId) {
      return {
        error: `This file belongs to "${safe.moduleId}", not "${expectedModuleId}".`,
      };
    }
    return { kind: 'VISUAL_CONFIG', moduleId: safe.moduleId, config: safe.config };
  }

  // Fallback: compatible Solver JSON export (LP/IP/NLP/PS/NF/SR/MC/QT/LY/DA)
  return { kind: 'SOLVER_EXPORT', payload: safe };
}
