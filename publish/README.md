# BuilderClub 作品发布

主办方先在 Cloudflare 控制台为目标账户启用 R2 Standard。根目录 .env 存放本机 Cloudflare 凭据。发布 Worker 需要账户的 Workers Scripts 和 R2 写权限，以及相应站点的 Workers Routes 权限。先核对 builderclub.io 的代理 DNS、现有路由和 play.builderclub.io 的占用情况。

```sh
npm ci
node --env-file=.env node_modules/wrangler/bin/wrangler.js r2 bucket create builderclub-projects
node scripts/team-cards.mjs stadia-team1 stadia-team2 stadia-team3 stadia-team4 stadia-team5
node --env-file=.env node_modules/wrangler/bin/wrangler.js deploy
node --env-file=.env node_modules/wrangler/bin/wrangler.js secret put PUBLISH_TEAMS < .publish-teams.local
```

已存在的桶可跳过创建。脚本生成的 .publish-teams.local 是 slug 到随机口令的 JSON 对象。新增、替换或删除某组授权时，在该文件维护完整名单，再运行 secret put。替换口令会停止旧口令的写权限，作品链接继续可用。单个 Secret 有容量限制，名单规模扩大时再迁移至 KV。

每组只收到自己的队伍号和口令。用 Node.js 22+，完成 npm ci 后，将 .publish.example 复制为 .publish.local，填写队伍号、口令、作品名和作者昵称。封面可放在 public/cover.png，或用 PUBLISH_COVER 指定 dist 内相对路径。之后对 AI 说「帮我发布最新版」，或手动运行 npm run publish。作品入口在 builderclub.io/p/<队伍号>/，实际试玩跳转到独立的 play.builderclub.io。主站只托管列表和跳转，请保持主站会话 Cookie 为 host-only。

构建通过后，客户端发送文件 SHA-256 清单，按需上传队伍目录里缺失的内容。所有文件通过完整性检查后，Worker 才切换当前版本。打开的旧版本继续加载对应资源。同组并发发布以最后完成的提交为准。单文件 8 MiB、整份作品 40 MiB、最多 200 个文件。第二次发布仅传变更文件，速度也取决于本地构建和场地网络。

展示墙在 /p/，公开 JSON 在 /p/projects.json。第 5 页进入可见区域后定时取最新五件作品。展示墙包含全部已发布作品、公开昵称、可选封面、更新时间和现场扫码入口。离线时，第 5 页可继续手填链接。

旧版本及上传后没提交的对象目前保留在 R2，连续工作坊要定期检查存量。不要给 files/ 统一设置到期删除，当前发布可能仍引用早期文件。若某组口令泄漏，先从 Secret 移除该组，再核对其 R2 前缀。每次作品大小限制不等于账户存储预算。
