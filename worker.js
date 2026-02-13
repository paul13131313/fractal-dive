// worker.js — Mandelbrot tile computation with smooth coloring
"use strict";

/**
 * HSL → RGB conversion
 */
function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s /= 100; l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;
  let r, g, b;
  if (h < 60)       { r = c; g = x; b = 0; }
  else if (h < 120) { r = x; g = c; b = 0; }
  else if (h < 180) { r = 0; g = c; b = x; }
  else if (h < 240) { r = 0; g = x; b = c; }
  else if (h < 300) { r = x; g = 0; b = c; }
  else              { r = c; g = 0; b = x; }
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

/**
 * Color schemes
 */
function getColor(smoothed, maxIter, scheme) {
  if (smoothed < 0) return [0, 0, 0]; // In set → black

  switch (scheme) {
    case 0: { // Ultra Fractal
      const h = 220 + smoothed * 5;
      const s = 80;
      const l = 50 + Math.sin(smoothed * 0.1) * 20;
      return hslToRgb(h, s, l);
    }
    case 1: { // Fire
      const r = Math.min(255, smoothed * 8);
      const g = Math.min(255, Math.max(0, smoothed * 4 - 128));
      const b = Math.min(255, Math.max(0, smoothed * 2 - 256));
      return [Math.floor(r), Math.floor(g), Math.floor(b)];
    }
    case 2: { // Ice
      const r = Math.min(255, Math.max(0, smoothed * 2 - 128));
      const g = Math.min(255, smoothed * 4);
      const b = Math.min(255, smoothed * 8);
      return [Math.floor(r), Math.floor(g), Math.floor(b)];
    }
    case 3: { // Neon
      const h = smoothed * 8;
      return hslToRgb(h, 100, 50);
    }
    case 4: { // Mono
      const v = Math.floor(Math.min(255, (smoothed / maxIter) * 255 * 8));
      return [v, v, v];
    }
    default:
      return [0, 0, 0];
  }
}

/**
 * Compute Mandelbrot for a tile
 */
self.onmessage = function(e) {
  const {
    tileX, tileY, tileWidth, tileHeight,
    centerX, centerY, scale,
    maxIterations, canvasWidth, canvasHeight,
    colorScheme
  } = e.data;

  const pixels = new Uint8ClampedArray(tileWidth * tileHeight * 4);
  const halfW = canvasWidth / 2;
  const halfH = canvasHeight / 2;

  for (let py = 0; py < tileHeight; py++) {
    for (let px = 0; px < tileWidth; px++) {
      // Pixel → complex plane
      const cx = centerX + (tileX + px - halfW) * scale;
      const cy = centerY + (tileY + py - halfH) * scale;

      // Mandelbrot iteration
      let zx = 0, zy = 0;
      let zx2 = 0, zy2 = 0;
      let i = 0;

      while (i < maxIterations && zx2 + zy2 <= 4) {
        zy = 2 * zx * zy + cy;
        zx = zx2 - zy2 + cx;
        zx2 = zx * zx;
        zy2 = zy * zy;
        i++;
      }

      let smoothed;
      if (i < maxIterations) {
        // Smooth iteration count
        const logZn = Math.log(zx2 + zy2) / 2;
        const nu = Math.log(logZn / Math.log(2)) / Math.log(2);
        smoothed = i + 1 - nu;
      } else {
        smoothed = -1; // In set
      }

      const [r, g, b] = getColor(smoothed, maxIterations, colorScheme);
      const idx = (py * tileWidth + px) * 4;
      pixels[idx]     = r;
      pixels[idx + 1] = g;
      pixels[idx + 2] = b;
      pixels[idx + 3] = 255;
    }
  }

  self.postMessage({
    tileX, tileY, tileWidth, tileHeight,
    imageData: pixels
  }, [pixels.buffer]); // Transferable
};
