import { renderGallery } from './gallery.mjs';
import { MAX_FILE, MAX_RELEASE, slugPattern, hashPattern, validPath, assetType, digest } from './shared.mjs';

const publicJson = { 'access-control-allow-origin':'*', 'cache-control':'no-store' };
const respond = (message, status) => Response.json({ error: message }, { status });
const objectKey = (slug, hash) => `files/${slug}/${hash}`;
const encoded = path => path.split('/').map(encodeURIComponent).join('/');

async function body(request, limit) {
  const reader = request.body?.getReader();
  const chunks = [];
  let length = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) {
      await reader.cancel();
      throw new RangeError('Upload too large');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

async function publish(request, env, url) {
  const slug = url.searchParams.get('slug');
  const teams = JSON.parse(env.PUBLISH_TEAMS || '{}');
  const token = request.headers.get('authorization') || '';
  const secret = Object.hasOwn(teams, slug) && teams[slug];
  if (!slugPattern.test(slug || '') || typeof secret !== 'string' || secret.length < 22 ||
      token.length > 128 || !crypto.subtle.timingSafeEqual(
        new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))),
        new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`Bearer ${secret}`)))
      )) return respond('Team or passcode invalid', 401);

  const op = url.searchParams.get('op');
  if (op === 'upload') {
    const hash = url.searchParams.get('hash');
    const path = url.searchParams.get('path');
    if (!validPath(path) || !assetType(path)) return respond('Unsupported asset type', 400);
    if (!hashPattern.test(hash || '')) return respond('Invalid hash', 400);
    const bytes = await body(request, MAX_FILE);
    if (await digest(bytes) !== hash) return respond('Content hash mismatch', 400);
    await env.PROJECTS.put(objectKey(slug, hash), bytes);
    return Response.json({ ok:true });
  }
  if (op !== 'plan' && op !== 'commit') return respond('Invalid operation', 400);
  const input = JSON.parse(new TextDecoder().decode(await body(request, 128 * 1024)));
  const { files, title, author, cover } = input || {};
  if (!Array.isArray(files) || files.length > 200 || typeof title !== 'string' || !title.trim() || title.length > 80 ||
      typeof author !== 'string' || author.length > 60) return respond('Invalid project manifest', 400);
  const paths = new Set();
  let bytes = 0;
  for (const item of files) {
    if (!item || !validPath(item.path) || !assetType(item.path) || paths.has(item.path) || !hashPattern.test(item.hash || '') ||
        !Number.isInteger(item.size) || item.size < 0 || item.size > MAX_FILE) return respond('Invalid file entry', 400);
    paths.add(item.path);
    bytes += item.size;
  }
  if (!paths.has('index.html') || bytes > MAX_RELEASE ||
      (cover && (!paths.has(cover) || !/\.(png|jpe?g|webp|gif)$/i.test(cover)))) return respond('Invalid release size, entry or cover', 400);
  const missing = new Set();
  for (let offset = 0; offset < files.length; offset += 6) {
    await Promise.all(files.slice(offset, offset + 6).map(async file => {
      const object = await env.PROJECTS.head(objectKey(slug, file.hash));
      if (!object || object.size !== file.size) missing.add(file.hash);
    }));
  }
  if (op === 'plan') return Response.json({ missing:[...missing] });
  if (missing.size) return respond('Missing assets. Run publish again.', 409);
  const version = crypto.randomUUID();
  const release = { slug, version, title, author, cover:cover || '', updatedAt:new Date().toISOString(), files };
  const json = JSON.stringify(release);
  await env.PROJECTS.put(`releases/${slug}/${version}`, json);
  await env.PROJECTS.put(`current/${slug}`, json);
  return Response.json({ url:`${env.PUBLIC_ORIGIN}/p/${slug}/` });
}

async function gallery(env) {
  const projects = [];
  let cursor;
  do {
    const page = await env.PROJECTS.list({ prefix:'current/', limit:100, cursor });
    for (let offset = 0; offset < page.objects.length; offset += 6) {
      for (const release of await Promise.all(page.objects.slice(offset, offset + 6)
        .map(async object => (await env.PROJECTS.get(object.key))?.json()))) {
        if (!release) continue;
        const { slug, version, title, author, cover, updatedAt } = release;
        projects.push({ slug, title, author, updatedAt, url:`${env.PUBLIC_ORIGIN}/p/${slug}/`,
          cover:cover ? `${env.PLAY_ORIGIN}/p/${slug}/${version}/${encoded(cover)}` : null });
      }
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return projects.sort((a,b) => b.updatedAt.localeCompare(a.updatedAt));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.origin === env.PUBLIC_ORIGIN && url.pathname === '/api/publish')
        return request.method === 'POST' ? await publish(request, env, url) : respond('POST required', 405);
      if (request.method !== 'GET' && request.method !== 'HEAD') return respond('Method not allowed', 405);
      if (url.origin === env.PUBLIC_ORIGIN && (url.pathname === '/p/' || url.pathname === '/p/projects.json')) {
        const projects = await gallery(env);
        if (url.pathname.endsWith('.json')) return Response.json({ projects }, { headers:publicJson });
        return await renderGallery(projects);
      }
      const match = /^\/p\/([a-z0-9-]+)(?:\/(.*))?$/.exec(url.pathname);
      if (!match || !slugPattern.test(match[1])) return respond('Not found', 404);
      const [,slug,rest] = match;
      if (url.origin === env.PUBLIC_ORIGIN && rest === undefined) {
        url.pathname += '/';
        return Response.redirect(url, 308);
      }
      if (url.origin === env.PUBLIC_ORIGIN && rest === '') {
        const release = await (await env.PROJECTS.get(`current/${slug}`))?.json();
        return release ? new Response(null, { status:302, headers:{
          location:`${env.PLAY_ORIGIN}/p/${slug}/${release.version}/`, 'cache-control':'no-store'
        } }) : respond('Project not found', 404);
      }
      if (url.origin !== env.PLAY_ORIGIN || !rest) return respond('Not found', 404);
      const slash = rest.indexOf('/');
      const version = rest.slice(0, slash);
      if (slash < 0 && /^[a-f0-9-]{36}$/.test(rest)) {
        url.pathname += '/';
        return Response.redirect(url, 308);
      }
      if (slash < 0 || !/^[a-f0-9-]{36}$/.test(version)) return respond('Not found', 404);
      const path = decodeURIComponent(rest.slice(slash + 1)) || 'index.html';
      if (!validPath(path)) return respond('Not found', 404);
      const release = await (await env.PROJECTS.get(`releases/${slug}/${version}`))?.json();
      const file = release?.files.find(file => file.path === path);
      const object = file && await env.PROJECTS.get(objectKey(slug, file.hash));
      if (!object) return respond('Not found', 404);
      const type = assetType(path) || 'application/octet-stream';
      return new Response(request.method === 'HEAD' ? null : object.body, { headers:{
        'content-type':type + (type.startsWith('text/') ? ';charset=utf-8' : ''),
        'content-length':String(object.size), 'cache-control':'public, max-age=31536000, immutable',
        'x-content-type-options':'nosniff', 'referrer-policy':'no-referrer'
      } });
    } catch (error) {
      if (error instanceof RangeError) return respond('Upload too large', 413);
      if (error instanceof SyntaxError || error instanceof URIError) return respond('Malformed request', 400);
      console.error('Gateway request failed', error.name);
      return respond('Gateway unavailable', 500);
    }
  }
};
