import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const ROOT = process.cwd();
const STRICT = process.argv.includes('--strict');
const MAX_DIST_BYTES = 30 * 1024 * 1024; // 30 MB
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
const PLACEHOLDER_SLUG = 'my-stadia-game';

const errors = [];
const warnings = [];

function checkGameJson() {
  const path = resolve(ROOT, 'game.json');
  if (!existsSync(path)) {
    errors.push('缺少根目录 game.json（作品身份证）');
    return;
  }

  let meta;
  try {
    meta = JSON.parse(readFileSync(path, 'utf-8'));
  } catch (err) {
    errors.push(`game.json JSON 格式错误: ${err instanceof Error ? err.message : String(err)}`);
    return;
  }

  const requiredFields = ['slug', 'title', 'tagline', 'author', 'version', 'cover', 'stadiaFeatures'];
  for (const field of requiredFields) {
    const val = meta[field];
    if (val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0)) {
      errors.push(`game.json 缺少必填字段或为空: "${field}"`);
    }
  }

  if (typeof meta.slug === 'string') {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.slug)) {
      errors.push(`game.json slug "${meta.slug}" 不合法，只能包含小写字母、数字和连字符 (-)`);
    }
    if (RESERVED_SLUGS.has(meta.slug)) {
      errors.push(`game.json slug "${meta.slug}" 是系统保留字，请换一个名称`);
    }
    if (meta.slug === PLACEHOLDER_SLUG) {
      const msg = `game.json 仍在使用默认占位 slug "${PLACEHOLDER_SLUG}"（正式提交审核前请改成唯一英文短名）`;
      if (STRICT) {
        errors.push(msg);
      } else {
        warnings.push(msg);
      }
    }
  }

  if (typeof meta.cover === 'string') {
    if (!meta.cover.startsWith('./assets/')) {
      errors.push(`game.json cover "${meta.cover}" 必须使用相对路径 ./assets/...`);
    } else {
      const coverPath = resolve(ROOT, 'public', meta.cover.slice(2));
      if (!existsSync(coverPath)) {
        errors.push(`game.json cover 指向的文件不存在: public/${meta.cover.slice(2)}`);
      }
    }
  }
}

function checkViteBase() {
  const path = resolve(ROOT, 'vite.config.ts');
  if (!existsSync(path)) {
    errors.push('缺少 vite.config.ts');
    return;
  }
  const content = readFileSync(path, 'utf-8');
  if (!/base\s*:\s*['"]\.\/['"]/.test(content)) {
    errors.push("vite.config.ts 必须保留 base: './'，否则在 play.builderclub.io/<slug>/ 下资源会 404");
  }
}

function walkFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

function checkSources() {
  const files = [
    ...walkFiles(resolve(ROOT, 'src')),
    ...readdirSync(ROOT)
      .filter((f) => f.endsWith('.html'))
      .map((f) => resolve(ROOT, f)),
  ];

  const storageHelper = resolve(ROOT, 'src/utils/storage.ts');
  const codeExts = new Set(['.ts', '.tsx', '.js', '.mjs', '.css', '.html']);

  for (const file of files) {
    if (!codeExts.has(extname(file))) continue;
    const text = readFileSync(file, 'utf-8');
    const rel = file.slice(ROOT.length + 1);

    // Check root-absolute /assets/ references (ignore ./assets/)
    if (/(?:['"`(=,\s])\/assets\//.test(text)) {
      errors.push(`发现根绝对路径 "/assets/" 于 ${rel}，请改为相对路径 "./assets/"`);
    }

    // Check direct localStorage usage outside src/utils/storage.ts
    if (file !== storageHelper && /\blocalStorage\./.test(text)) {
      errors.push(`发现裸 localStorage 调用于 ${rel}，请改用 src/utils/storage.ts 以防同源游戏串台`);
    }
  }
}

function getDirSize(dir) {
  let total = 0;
  for (const file of walkFiles(dir)) {
    total += statSync(file).size;
  }
  return total;
}

function checkDist() {
  const distDir = resolve(ROOT, 'dist');
  if (!existsSync(distDir)) {
    warnings.push('尚未检测到 dist/，建议先运行 npm run build 后再做上线自检');
    return;
  }
  if (!existsSync(resolve(distDir, 'index.html'))) {
    errors.push('dist/ 缺少 index.html');
  }
  if (!existsSync(resolve(distDir, 'game.json'))) {
    errors.push('dist/ 缺少 game.json（请检查 vite.config.ts 的 emitGameMetaPlugin）');
  }
  const size = getDirSize(distDir);
  if (size > MAX_DIST_BYTES) {
    errors.push(`dist/ 体积超限: ${(size / 1024 / 1024).toFixed(2)} MB（上限 30 MB）`);
  } else {
    console.log(`ℹ️  dist/ 体积: ${(size / 1024).toFixed(1)} KB`);
  }
}

console.log(`🔍 BuilderClub 发布自检 (${STRICT ? '严格模式 --strict' : '开发模式'})`);
checkGameJson();
checkViteBase();
checkSources();
checkDist();

if (warnings.length > 0) {
  console.log('\n⚠️  提醒:');
  for (const w of warnings) console.log(`  - ${w}`);
}

if (errors.length > 0) {
  console.error('\n❌ 未通过自检:');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log('\n✅ 自检通过！可以继续构建或打包提交至 play.builderclub.io。');
