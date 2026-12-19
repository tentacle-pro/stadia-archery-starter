import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { slugPattern } from '../publish/shared.mjs';

const slugs = process.argv.slice(2);
if (!slugs.length || new Set(slugs).size !== slugs.length || !slugs.every(slug => slugPattern.test(slug))) {
  console.error('用法：node scripts/team-cards.mjs stadia-team1 stadia-team2');
  process.exit(1);
}
const teams = Object.fromEntries(slugs.map(slug => [slug, 'bc_' + randomBytes(16).toString('base64url')]));
await writeFile('.publish-teams.local', JSON.stringify(teams,null,2) + '\n', { mode:0o600, flag:'wx' });
console.log('已创建 .publish-teams.local。每组只领取自己的口令。');
