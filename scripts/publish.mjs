import { readFile, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { MAX_FILE, MAX_RELEASE, digest, slugPattern, validPath, assetType } from '../publish/shared.mjs';

async function publish() {
  try { process.loadEnvFile('.publish.local'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const env = process.env;
  const endpoint = new URL(env.PUBLISH_ENDPOINT || 'https://builderclub.io/api/publish');
  if (endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1'))
    throw new Error('发布地址必须使用 HTTPS（本机测试除外）');
  const slug = env.PUBLISH_SLUG;
  if (!slugPattern.test(slug || '') || !env.PUBLISH_TOKEN)
    throw new Error('请先在 .publish.local 填写队伍号和口令。');
  const build = spawnSync('npm', ['run','build'], { stdio:'inherit', shell:process.platform === 'win32' });
  if (build.status !== 0) throw new Error('构建失败，旧版本仍在线。');
  const files = [];
  const localFiles = new Map();
  let size = 0;
  async function scan(directory = '') {
    for (const entry of await readdir(join('dist',directory), { withFileTypes:true })) {
      if (entry.name.startsWith('.')) continue;
      const path = directory ? directory + '/' + entry.name : entry.name;
      if (!validPath(path)) throw new Error('不支持的文件名：' + path);
      if (entry.isDirectory()) { await scan(path); continue; }
      if (!entry.isFile()) throw new Error('只允许普通文件：' + path);
      if (!assetType(path)) throw new Error('不支持的文件类型：' + path);
      const bytes = await readFile(join('dist',path));
      size += bytes.length;
      if (bytes.length > MAX_FILE || size > MAX_RELEASE) throw new Error('作品文件过大：' + path);
      const hash = await digest(bytes);
      files.push({ path, hash, size:bytes.length });
      localFiles.set(hash, join('dist',path));
    }
  }
  await scan();
  let gameMeta = null;
  try {
    gameMeta = JSON.parse(await readFile('game.json', 'utf-8'));
  } catch {
    // Optional metadata fallback
  }
  const metaCover = typeof gameMeta?.cover === 'string' ? gameMeta.cover.replace(/^\.\//, '') : '';
  const cover =
    env.PUBLISH_COVER ||
    (metaCover && files.some(file => file.path === metaCover) ? metaCover : '') ||
    (files.some(file => file.path === 'cover.png') ? 'cover.png' : '');
  const manifest = JSON.stringify({
    files,
    title: env.PUBLISH_TITLE || gameMeta?.title || slug,
    author: env.PUBLISH_AUTHOR || gameMeta?.author || slug,
    cover
  });
  async function call(op, body, hash, path) {
    const url = new URL(endpoint);
    url.searchParams.set('slug', slug);
    url.searchParams.set('op', op);
    if (hash) url.searchParams.set('hash', hash);
    if (path) url.searchParams.set('path', path);
    const response = await fetch(url, { method:'POST', redirect:'error',
      signal:AbortSignal.timeout(45000), body, headers:{ authorization:'Bearer ' + env.PUBLISH_TOKEN } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error('发布失败 (' + response.status + ') ' + (data.error || ''));
    return data;
  }
  const { missing } = await call('plan', manifest);
  for (let offset = 0; offset < missing.length; offset += 4) {
    await Promise.all(missing.slice(offset,offset+4).map(async hash => {
      const path = localFiles.get(hash);
      if (!path) throw new Error('网关返回了未知文件');
      await call('upload', await readFile(path), hash, files.find(file => file.hash === hash).path);
    }));
  }
  const { url } = await call('commit', manifest);
  console.log('已发布，上传 ' + missing.length + '/' + localFiles.size + ' 个文件：' + url);
}

publish().catch(error => { console.error(error.message); process.exitCode = 1; });
