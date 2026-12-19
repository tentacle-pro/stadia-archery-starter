import { toString as qr } from 'qrcode';

const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export async function renderGallery(projects) {
  const cards = await Promise.all(projects.map(async p => `<article>
    ${p.cover ? `<img class="cover" src="${escape(p.cover)}" alt="">` : ''}
    <h2><a href="${escape(p.url)}">${escape(p.title)}</a></h2>
    <p>${escape(p.author)} · ${escape(p.slug)}</p><time datetime="${escape(p.updatedAt)}">${escape(new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'short'}).format(new Date(p.updatedAt)))}</time>
    <div class="qr">${await qr(p.url, { type:'svg', margin:2 })}</div></article>`));
  return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>BuilderClub 作品墙</title><style>
    body{font:16px system-ui;background:#f4faf7;color:#17382f;max-width:70rem;margin:3rem auto;padding:0 1rem}
    main{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:1rem}article{background:white;border-radius:1rem;padding:1rem}
    .cover{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:.5rem}.qr{width:6rem;margin-top:1rem}a{color:#185d49}
    </style><h1>BuilderClub 作品墙</h1><main>${cards.join('') || '<p>第一件作品即将登场。</p>'}</main></html>`,
    { headers:{ 'content-type':'text/html;charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; img-src https: http:" } });
}
