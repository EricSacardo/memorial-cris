// A random 256-bit access key, not a human-chosen password. A fast verifier
// fits the Workers Free CPU budget. Never use this for low-entropy passwords.
const encoder = new TextEncoder();
const hex = (bytes) => Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('');
const unhex = (value) => Uint8Array.from(value.match(/.{2}/g) || [], (n) => Number.parseInt(n, 16));

export function createAccessKey() {
  const random = crypto.getRandomValues(new Uint8Array(32));
  return 'cris_' + btoa(String.fromCharCode(...random)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function passwordConfigured(value) {
  return typeof value === 'string' && /^token-sha256\$[a-f0-9]{64}$/.test(value);
}

export async function createPasswordHash(password) {
  if (typeof password !== 'string' || !/^cris_[A-Za-z0-9_-]{43}$/.test(password)) throw new Error('Use somente uma chave criada por createAccessKey().');
  return 'token-sha256$' + hex(await crypto.subtle.digest('SHA-256', encoder.encode(password)));
}

export async function verifyPassword(password, stored) {
  if (!passwordConfigured(stored) || typeof password !== 'string' || !/^cris_[A-Za-z0-9_-]{43}$/.test(password)) return false;
  const [, expectedHex] = stored.split('$');
  const bits = await crypto.subtle.digest('SHA-256', encoder.encode(password));
  const actual = new Uint8Array(bits), expected = unhex(expectedHex);
  let difference = 0;
  for (let i = 0; i < actual.length; i++) difference |= actual[i] ^ expected[i];
  return difference === 0;
}
