// Web push with the platform's own cryptography: RFC 8291 (encryption) and RFC 8292 (sender's signature).
const enc = new TextEncoder(), S = crypto.subtle;
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
export const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const derive = async (secret, salt, info, n) => new Uint8Array(await S.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await S.importKey('raw', secret, 'HKDF', false, ['deriveBits']), n * 8));

/** Only the push services of the browser makers. Nothing else is ever contacted. */
export const pushHost = url => { try { const u = new URL(url); return u.protocol === 'https:' && !u.port && /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(u.hostname); } catch { return false; } };

export async function newKey() {
  const k = await S.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  return { public: b64(await S.exportKey('raw', k.publicKey)), private: await S.exportKey('jwk', k.privateKey) };
}
export async function encrypt(text, p256dh, auth) {
  const theirs = unb64(p256dh), mine = await S.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), pub = new Uint8Array(await S.exportKey('raw', mine.publicKey));
  const shared = new Uint8Array(await S.deriveBits({ name: 'ECDH', public: await S.importKey('raw', theirs, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, mine.privateKey, 256));
  const ikm = await derive(shared, unb64(auth), join(enc.encode('WebPush: info\0'), theirs, pub), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await derive(ikm, salt, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await derive(ikm, salt, enc.encode('Content-Encoding: nonce\0'), 12);
  const body = await S.encrypt({ name: 'AES-GCM', iv: nonce }, await S.importKey('raw', key, 'AES-GCM', false, ['encrypt']), join(enc.encode(text), new Uint8Array([2])));
  return join(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, new Uint8Array(body));
}
export async function signature(endpoint, key, contact, now = Date.now()) {
  const part = o => b64(enc.encode(JSON.stringify(o))), text = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: contact });
  const k = await S.importKey('jwk', key.private, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `vapid t=${text}.${b64(await S.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(text)))}, k=${key.public}`;
}
/** 'sent', 'gone' (the device no longer wants messages) or 'failed' */
export async function push(device, message, key, contact, send = fetch) {
  if (!pushHost(device.endpoint)) return 'gone';
  const r = await send(device.endpoint, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000), body: await encrypt(JSON.stringify(message), device.p256dh, device.auth),
    headers: { authorization: await signature(device.endpoint, key, contact), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high' },
  });
  await r.body?.cancel(); if (!r.ok) console.error('push service answered', r.status);
  return r.ok ? 'sent' : r.status === 404 || r.status === 410 ? 'gone' : 'failed';
}

/** The words on the phone. */
export function flatMessage(lang, flats, line) {
  const L = (e, d) => lang === 'de' ? d : e;
  return flats.length === 1 ? { title: L('New flat for you', 'Neue Wohnung für dich'), body: `${line(flats[0])}\n${flats[0].who}`, url: `#flat-${flats[0].id}`, tag: 'flat-' + flats[0].id, ...(flats[0].watch ? {} : { apply: L('Apply', 'Bewerben') }) }
    : { title: L(`${flats.length} new flats for you`, `${flats.length} neue Wohnungen für dich`), body: flats.slice(0, 3).map(line).join('\n'), url: '#new', tag: 'new-' + flats[0].id };
}
