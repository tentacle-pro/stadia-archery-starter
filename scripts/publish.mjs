import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MiB
const MAX_RELEASE_BYTES = 30 * 1024 * 1024; // 30 MiB
const MAX_FILES = 200;
const DRY_RUN = process.argv.includes('--dry-run');

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RESERVED_SLUGS = new Set([
  'api',
  'submit',
  'assets',
  'about',
  'review',
  'admin',
  'static',
  'play',
  'games',
  'starter',
  'studio',
  'login',
  'logout',
  'auth',
  'p',
  'e',
  'blog',
  'index',
  'healthz',
  'games.json',
  'favicon.ico',
  'robots.txt',
]);
const ALLOWED_EXTS = new Set([
  'html', 'js', 'mjs', 'css', 'json',
  'png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'ico', 'avif',
  'mp3', 'ogg', 'wav',
  'wasm', 'woff2', 'glb', 'gltf', 'bin', 'txt',
]);
const COVER_EXT_PATTERN = /\.(png|jpe?g|webp|gif|svg)$/i;

/**
 * Lightweight `.env` loader compatible with Node 18 / 20 / 22 / 24.
 * Pre-existing shell environment variables take precedence over `.publish.local`,
 * while later lines inside `.publish.local` cleanly override earlier duplicate keys.
 */
async function loadLocalEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  const presetEnvKeys = new Set(
    Object.keys(process.env).filter((k) => process.env[k] !== undefined && process.env[k] !== '')
  );
  const raw = await readFile(filePath, 'utf-8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    if (presetEnvKeys.has(key)) continue;

    let value = trimmed.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    } else {
      // Strip inline comments when unquoted
      const hashIdx = value.indexOf(' #');
      if (hashIdx >= 0) value = value.slice(0, hashIdx).trim();
    }
    process.env[key] = value;
  }
}

function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function isAllowedFile(relPath) {
  const base = relPath.split('/').at(-1) || '';
  const dot = base.lastIndexOf('.');
  if (dot <= 0) return false;
  return ALLOWED_EXTS.has(base.slice(dot + 1).toLowerCase());
}

function validateSlug(slug) {
  if (!slug || slug === 'my-stadia-game') {
    throw new Error('请先把 game.json（或 .publish.local 的 PUBLISH_SLUG）里的占位 slug 改成唯一的英文短名！');
  }
  if (slug.length < 2 || slug.length > 48) {
    throw new Error(`slug "${slug}" 长度必须在 2–48 个字符之间`);
  }
  if (!SLUG_PATTERN.test(slug)) {
    throw new Error(`slug "${slug}" 不合法，只能包含小写字母、数字和连字符 (-)`);
  }
  if (RESERVED_SLUGS.has(slug)) {
    throw new Error(`slug "${slug}" 是系统保留字，请更换其他名称`);
  }
}

async function scanDist(dir = '', files = [], blobs = new Map(), state = { bytes: 0 }) {
  const absDir = join('dist', dir);
  for (const entry of await readdir(absDir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const relPath = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      await scanDist(relPath, files, blobs, state);
      continue;
    }
    if (!entry.isFile()) {
      throw new Error(`只允许普通文件：${relPath}`);
    }
    if (!isAllowedFile(relPath)) {
      throw new Error(`不支持的文件类型：${relPath}`);
    }
    const bytes = await readFile(join('dist', relPath));
    state.bytes += bytes.byteLength;
    if (bytes.byteLength > MAX_FILE_BYTES) {
      throw new Error(`单个文件超过 8 MiB 限制：${relPath}`);
    }
    if (state.bytes > MAX_RELEASE_BYTES) {
      throw new Error('整份作品体积超过 30 MiB 限制，请压缩图片或删除未使用的素材。');
    }
    const sha256 = sha256Hex(bytes);
    files.push({ path: relPath, sha256, size: bytes.byteLength });
    blobs.set(sha256, { path: relPath, absPath: join('dist', relPath) });
    if (files.length > MAX_FILES) {
      throw new Error(`文件数量超过 ${MAX_FILES} 个限制`);
    }
  }
  return { files, blobs, totalBytes: state.bytes };
}

function buildAuth(env) {
  if (env.PUBLISH_TOKEN && env.PUBLISH_TOKEN.trim()) {
    return {
      mode: 'game_token',
      headers: { Authorization: `Bearer ${env.PUBLISH_TOKEN.trim()}` },
    };
  }
  if (env.SWAV_ENTITLEMENT_TOKEN && env.SWAV_ENTITLEMENT_TOKEN.trim()) {
    return {
      mode: 'swav_entitlement',
      headers: { 'X-Swav-Entitlement': env.SWAV_ENTITLEMENT_TOKEN.trim() },
    };
  }
  if (env.PUBLISH_INVITE_CODE && env.PUBLISH_INVITE_CODE.trim()) {
    return {
      mode: 'invite_code',
      headers: { 'X-Invite-Code': env.PUBLISH_INVITE_CODE.trim() },
    };
  }
  throw new Error(
    '请先复制 .publish.example 为 .publish.local，并填写以下任意一种凭证：\n' +
    '  1) 已获批/工作坊席位更新密钥：PUBLISH_TOKEN=bcg_...\n' +
    '  2) 首次投稿邀请码：PUBLISH_INVITE_CODE=...\n' +
    '  3) StadiaWave 正版硬件凭证：SWAV_ENTITLEMENT_TOKEN=swav1...'
  );
}

async function publish() {
  await loadLocalEnvFile('.publish.local');
  const env = process.env;
  const apiOrigin = (env.PUBLISH_API_ORIGIN || 'https://api.builderclub.io').replace(/\/+$/, '');
  const parsedOrigin = new URL(apiOrigin);
  if (
    parsedOrigin.protocol !== 'https:' &&
    !(parsedOrigin.protocol === 'http:' && (parsedOrigin.hostname === '127.0.0.1' || parsedOrigin.hostname === 'localhost'))
  ) {
    throw new Error('PUBLISH_API_ORIGIN 必须使用 HTTPS（本机测试除外）');
  }

  const auth = buildAuth(env);

  let gameMeta = {};
  try {
    gameMeta = JSON.parse(await readFile('game.json', 'utf-8'));
  } catch {
    throw new Error('缺少或无法解析根目录 game.json（作品身份证）');
  }

  const slug = (env.PUBLISH_SLUG || gameMeta.slug || '').trim().toLowerCase();
  validateSlug(slug);

  console.log(`🔨 正在构建 ${slug}${DRY_RUN ? '（dry-run 预演模式）' : ''} ...`);
  const build = spawnSync('npm', ['run', 'build'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (build.status !== 0) {
    throw new Error('构建失败，已中止发布（线上旧版本不受影响）。');
  }

  // Fallback for games built on older starter configs without emitGameMetaPlugin
  if (!existsSync(join('dist', 'game.json')) && existsSync('game.json')) {
    await copyFile('game.json', join('dist', 'game.json'));
    console.log('ℹ️  检测到旧版 vite.config.ts 未输出 dist/game.json，已自动补拷一份。');
  }

  const { files, blobs, totalBytes } = await scanDist();
  if (!files.some((f) => f.path === 'index.html')) {
    throw new Error('dist/ 缺少 index.html');
  }

  const rawCover = (env.PUBLISH_COVER || gameMeta.cover || '').trim().replace(/^\.\//, '');
  const cover = rawCover && COVER_EXT_PATTERN.test(rawCover) && files.some((f) => f.path === rawCover) ? rawCover : '';

  const planPayload = {
    slug,
    contact: env.PUBLISH_CONTACT || '',
    files,
    game: {
      ...gameMeta,
      slug,
      title: env.PUBLISH_TITLE || gameMeta.title || slug,
      author: env.PUBLISH_AUTHOR || gameMeta.author || slug,
      cover: cover ? `./${cover}` : '',
    },
  };

  if (DRY_RUN) {
    console.log('\n🧪 dry-run 预演通过（未发送任何网络请求）：');
    console.log(`   目标 API：${apiOrigin}`);
    console.log(`   鉴权模式：${auth.mode}`);
    console.log(`   作品 slug：${slug}`);
    console.log(`   作品标题：${planPayload.game.title}`);
    console.log(`   作者署名：${planPayload.game.author}`);
    console.log(`   封面路径：${planPayload.game.cover || '（无）'}`);
    console.log(`   打包清单：${files.length} 个文件，共 ${(totalBytes / 1024).toFixed(1)} KB`);
    return;
  }

  async function apiJson(path, init = {}) {
    const res = await fetch(`${apiOrigin}${path}`, {
      ...init,
      redirect: 'error',
      signal: AbortSignal.timeout(45000),
      headers: { ...auth.headers, ...(init.headers || {}) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(`发布接口报错 (${res.status} ${data.code || ''}): ${data.message || '未知错误'}`);
    }
    return data;
  }

  console.log(`📦 清单共 ${files.length} 个文件 (${(totalBytes / 1024).toFixed(1)} KB)，正在向 ${apiOrigin} 创建发布计划...`);
  const plan = await apiJson('/api/v1/games/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(planPayload),
  });

  const missing = plan.missing || [];
  console.log(`⬆️  需要上传 ${missing.length}/${blobs.size} 个变更文件...`);
  for (let offset = 0; offset < missing.length; offset += 4) {
    await Promise.all(
      missing.slice(offset, offset + 4).map(async (sha256) => {
        const entry = blobs.get(sha256);
        if (!entry) throw new Error(`服务端返回了未知哈希：${sha256}`);
        const bytes = await readFile(entry.absPath);
        await apiJson(
          `/api/v1/games/releases/${encodeURIComponent(plan.release_id)}/blob?sha256=${sha256}&path=${encodeURIComponent(entry.path)}`,
          {
            method: 'POST',
            body: bytes,
          },
        );
      }),
    );
  }

  const commit = await apiJson(`/api/v1/games/releases/${encodeURIComponent(plan.release_id)}/commit`, {
    method: 'POST',
  });

  if (commit.status === 'approved') {
    console.log(`\n🎉 发布成功，已直接上线！`);
    console.log(`   正式游玩地址：${commit.play_url}`);
    console.log(`   本次版本快照：${commit.preview_url}`);
  } else {
    console.log(`\n✅ 投稿成功，已进入审核队列！`);
    console.log(`   隔离预览地址（可先自己试玩）：${commit.preview_url}`);
    console.log(`   审核通过后正式地址：${commit.play_url_when_approved}`);
    console.log(`   💡 提示：首次审核通过后，平台会发放仅绑定 /${commit.slug}/ 的 bcg_ 专属更新密钥，以后改版填入 PUBLISH_TOKEN 即可一键更新。`);
  }
}

publish().catch((err) => {
  console.error(`\n❌ ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
