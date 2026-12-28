'use strict';
function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) {
      try {
        out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        /* 忽略畸形 cookie */
      }
    }
  }
  return out;
}
function sessionCookie(token, { ttlDays, secure }) {
  const parts = [
    `session=${token}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${ttlDays * 24 * 3600}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}
const clearSessionCookie = 'session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0';
module.exports = { parseCookies, sessionCookie, clearSessionCookie };
