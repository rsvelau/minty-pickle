// The walls' finishes, in GLSL: wallTint(p, tex), the shade of finish `tex` (scene.js lists them) at world point p. Shared by the board's
// walls (scene.js) and by paper that has come off one (clues/scorchedRoom.js), so a torn strip keeps the pattern of the wall it is from.
import { METERS_PER_CELL } from '../core/scale.js';

export const WALL_GLSL = `
        float wallHash(vec2 v) { return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }
        float wallNoise(vec2 v) {
          vec2 i = floor(v), f = fract(v);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wallHash(i), wallHash(i + vec2(1.0, 0.0)), f.x),
                     mix(wallHash(i + vec2(0.0, 1.0)), wallHash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float wallPattern(vec3 wp, float tex) {
          float a = (wp.x + wp.z) * ${METERS_PER_CELL.toFixed(1)};   // metres along the wall
          float y = wp.y * ${METERS_PER_CELL.toFixed(1)};            // metres up
          float grime = 0.92 + 0.1 * wallNoise(vec2(a * 0.6, y * 0.8)) - 0.06 * (1.0 - smoothstep(0.0, 0.6, y));
          if (tex < 0.5) {            // clapboard: lapped boards with a shadow line under each
            float f = fract(y / 0.22);
            return grime * mix(0.74, 1.0, smoothstep(0.0, 0.3, f)) * (0.96 + 0.06 * wallNoise(vec2(a * 3.0, floor(y / 0.22))));
          } else if (tex < 1.5) {     // brick in running bond, pale mortar
            float bh = 0.15, bw = 0.42;
            float row = floor(y / bh);
            float u = a / bw + 0.5 * mod(row, 2.0);
            float mortar = max(step(fract(y / bh), 0.12), step(fract(u), 0.06));
            float brick = 0.82 + 0.22 * wallHash(vec2(floor(u), row));
            return grime * mix(brick, 1.35, mortar);
          } else if (tex < 2.5) {     // board-and-batten: wide boards, raised battens
            float f = fract(a / 0.6);
            float batten = step(f, 0.1);
            float shade = mix(1.0, 0.86, smoothstep(0.1, 0.16, f) * (1.0 - smoothstep(0.16, 0.3, f)));
            return grime * (batten > 0.5 ? 1.08 : shade) * (0.95 + 0.08 * wallNoise(vec2(a * 0.8, y * 4.0)));
          } else if (tex < 3.5) {     // worn plaster: mottled, stained, a few cracks
            float mottle = 0.86 + 0.16 * wallNoise(vec2(a * 2.2, y * 2.2)) + 0.06 * wallNoise(vec2(a * 9.0, y * 9.0));
            float stain = 1.0 - 0.12 * smoothstep(0.55, 0.9, wallNoise(vec2(a * 0.7, y * 0.35)));
            return grime * mottle * stain;
          }
          // cedar shingles: staggered courses of uneven shingles
          float ch = 0.3;
          float row = floor(y / ch);
          float u = a / 0.24 + 0.5 * mod(row, 2.0) + 0.3 * wallHash(vec2(row, 3.0));
          float fy = fract(y / ch);
          float gap = step(fract(u), 0.05);
          float sh = 0.8 + 0.25 * wallHash(vec2(floor(u), row));
          return grime * mix(0.7, sh, smoothstep(0.0, 0.25, fy)) * (1.0 - 0.3 * gap);
        }
        // Interior finishes (a tint, so wainscot can be wood under plaster).
        vec3 wallInterior(vec3 wp, float tex) {
          float a = (wp.x + wp.z) * ${METERS_PER_CELL.toFixed(1)};
          float y = wp.y * ${METERS_PER_CELL.toFixed(1)};
          float age = 0.94 + 0.08 * wallNoise(vec2(a * 0.9, y * 0.9));
          if (tex < 5.5) {            // striped wallpaper, a pinstripe at each seam
            float s = fract(a / 0.14);
            float v = mix(0.9, 1.04, step(0.5, s)) - 0.1 * step(abs(s - 0.5), 0.03);
            return vec3(v * age);
          } else if (tex < 6.5) {     // small floral print in a half-drop repeat
            vec2 uv = vec2(a / 0.3, y / 0.3);
            uv.x += 0.5 * mod(floor(uv.y), 2.0);
            float d = length(fract(uv) - 0.5);
            float flower = 1.0 - smoothstep(0.08, 0.13, d);
            float ring = 1.0 - smoothstep(0.015, 0.04, abs(d - 0.2));
            return vec3((1.02 - 0.2 * flower - 0.08 * ring) * age);
          } else if (tex < 7.5) {     // oak wainscot, chair rail, plaster above
            if (y < 0.88) {
              float grain = 0.88 + 0.16 * wallNoise(vec2(a * 0.6, y * 18.0));
              float groove = 1.0 - 0.3 * step(fract(a / 0.5), 0.04);
              return vec3(0.56, 0.41, 0.3) * grain * groove;
            }
            if (y < 0.96) return vec3(0.42, 0.3, 0.22);
            return vec3(age * (0.96 + 0.05 * wallNoise(vec2(a * 3.0, y * 3.0))));
          } else if (tex < 8.5) {     // painted beadboard: narrow tongue-and-groove
            float g = fract(a / 0.1);
            return vec3((1.0 - 0.22 * step(g, 0.12) + 0.05 * step(0.5, g) * (1.0 - step(0.6, g))) * age);
          }
          // walnut panelling: stiles and rails framing sunken panels
          float sx = fract(a / 0.75), sy = fract((y - 0.12) / 0.9);
          float frame = max(step(sx, 0.12), max(step(sy, 0.1), step(0.92, sy)));
          float bevel = (1.0 - frame) * (smoothstep(0.12, 0.17, sx) * (1.0 - smoothstep(0.87, 0.92, sx))) ;
          float grain = 0.86 + 0.18 * wallNoise(vec2(a * 0.5, y * 14.0));
          return vec3(grain * (frame > 0.5 ? 1.05 : mix(0.8, 0.95, bevel)));
        }
        vec3 wallTint(vec3 wp, float tex) {
          return tex < 4.5 ? vec3(wallPattern(wp, tex)) : wallInterior(wp, tex);
        }`;
