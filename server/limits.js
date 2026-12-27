// What keeps one visitor from using up the server for everyone (docs/ONLINE.md, "Limits"). The free plan stops the whole
// game until midnight UTC once a day's allowance is gone, so what matters is that no single connection, room or
// network can spend much of it. Generous: nobody playing by hand should ever meet one.
// (The per-minute limits are Cloudflare's own counters: wrangler.jsonc, "ratelimits".)
export const ROOMS_PER_DAY = 40;                           // games created from one network in a day
export const MESSAGES = { burst: 60, perSecond: 10 };      // from one connection
export const FLOOD = 200;                                  // messages over that, and the connection is closed
export const ROOM_MESSAGES = 6000;                         // in one room, ever (a whole night takes well under 1500)
export const HELLO_MS = 6000;                              // a connection that hasn't said who it is by then is closed (sooner than a room's 10 s nap, which would lose the timer)

// A bucket of messages, refilled steadily: take() is false when it's empty.
export function createBucket({ burst, perSecond }, now = Date.now) {
  let left = burst, at = now();
  return { take() {
    const t = now();
    left = Math.min(burst, left + ((t - at) / 1000) * perSecond);
    at = t;
    if (left < 1) return false;
    left--;
    return true;
  } };
}

// Who counts as one visitor: an IPv4 address, or an IPv6 network (/64: one home or phone has a whole one to itself).
export function networkOf(ip) {
  if (!ip) return 'unknown';
  if (!ip.includes(':') || /\.\d+$/.test(ip)) return ip;
  const [head, tail] = ip.toLowerCase().split('::');
  const a = head ? head.split(':') : [], b = tail ? tail.split(':') : [];
  const all = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return all.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':');
}

// An error report from a browser (src/app/errorReport.js): known fields only, as short plain text. Null: not one.
export const REPORT_MAX = 8 * 1024;
const FIELDS = { message: 500, stack: 3000, kind: 20, where: 60, code: 8, build: 40, rules: 8, screen: 30, page: 20 };
export function cleanReport(text) {
  if (typeof text !== 'string' || text.length > REPORT_MAX) return null;
  let r;
  try { r = JSON.parse(text); } catch { return null; }
  if (!r || typeof r !== 'object' || typeof r.message !== 'string' || !r.message) return null;
  const out = {};
  // eslint-disable-next-line no-control-regex
  for (const [k, max] of Object.entries(FIELDS)) if (['string', 'number'].includes(typeof r[k])) out[k] = String(r[k]).replace(/[\x00-\x09\x0b-\x1f\x7f]/g, ' ').slice(0, max);
  return out;
}
