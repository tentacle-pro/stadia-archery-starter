export const MAX_FILE = 8 * 1024 * 1024;
export const MAX_RELEASE = 40 * 1024 * 1024;
export const slugPattern = /^[a-z0-9][a-z0-9-]{0,47}$/;
export const hashPattern = /^[a-f0-9]{64}$/;
export const validPath = path => typeof path === 'string' && path.length <= 240 &&
  path.split('/').every(part => /^[\p{L}\p{N}_-][\p{L}\p{N}_. -]*$/u.test(part));
export async function digest(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    byte => byte.toString(16).padStart(2, '0')).join('');
}

export const mime = { html:'text/html', js:'text/javascript', mjs:'text/javascript', css:'text/css', json:'application/json', png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp', gif:'image/gif', svg:'image/svg+xml', mp3:'audio/mpeg', ogg:'audio/ogg', wav:'audio/wav', wasm:'application/wasm', woff2:'font/woff2', glb:'model/gltf-binary', mp4:'video/mp4', txt:'text/plain', md:'text/plain', ico:'image/x-icon', avif:'image/avif', webm:'video/webm', gltf:'model/gltf+json', bin:'application/octet-stream' };
export const assetType = path => {
  const extension = path.split('/').at(-1).split('.').at(-1).toLowerCase();
  return path.split('/').at(-1).includes('.') && Object.hasOwn(mime, extension) ? mime[extension] : null;
};
