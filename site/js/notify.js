// Notifications on this device, through the browser's own push service.
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const text = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const isApplePhone = () => /iPhone|iPad/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
const current = async () => (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null;

/** 'install' (iPhone: add to the home screen first), 'none', 'blocked', 'off' or 'on' */
export async function state(devices) {
  if (!able()) return isApplePhone() ? 'install' : 'none';
  if (Notification.permission === 'denied') return 'blocked';
  const s = Notification.permission === 'granted' ? await current().catch(() => null) : null;
  return s && devices.includes(s.endpoint) ? 'on' : 'off';
}
export async function turnOn(key, save) {
  if (await Notification.requestPermission() !== 'granted') return false;
  await navigator.serviceWorker.register('sw.js'); const reg = await navigator.serviceWorker.ready;
  await (await reg.pushManager.getSubscription())?.unsubscribe();
  const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  await save({ endpoint: s.endpoint, p256dh: text(s.getKey('p256dh')), auth: text(s.getKey('auth')) });
  return true;
}
export async function turnOff(remove) { const s = able() ? await current().catch(() => null) : null; if (s) { await remove(s.endpoint); await s.unsubscribe(); } }
export const clearBadge = () => { navigator.clearAppBadge?.().catch(() => {}); };
