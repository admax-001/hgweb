// 花生站 · 共享脚本
//
// 架构改为浏览器直连源站，Worker 只做封面解密兜底。
//
// 为什么改成直连：源站所有接口和 CDN 都返回 Access-Control-Allow-Origin 星号，
// 浏览器完全可以自己解析。Cloudflare Workers 免费档的 10 万次每天是按账号算的，
// 多开 Worker 不会增加额度，只会把同一份额度分着用。
// 直连后 Worker 只承担封面的 AES 解密，请求量能降一个数量级。
const SITE = 'https://huangguoai.io';
// Worker 只做兜底。留一个就够，额度是账号级的。
const WORKER = 'https://b9.wyzshy.dpdns.org';
const PAGE_SIZE = 8;
const LEGACY_PAGE_SIZE = 50;
const BLOG_GATE_URL = 'blog-gate.html';
const PAGE_PASSWORD_SALT = '714a5c40621446e70433b26dd9f5ece8';
const PAGE_PASSWORD_HASH = 'ef6c60e366e87e02a66fa8d12ccba1edc42c894940cc3fba1cc231eb45efe607';
const LAYOUT_KEY = 'hg-layout-mode';
const SITE_ANNOUNCEMENTS = [
  { title: '花生新版页面已上线', text: '花生新版页面已上线，最新作品持续更新。', date: '2026-12-05' }
];
const ENGLISH_UI = {
  '全部剧集': 'All Episodes', '排行榜': 'Rankings', '专辑专题': 'Topics', '花生吃瓜': 'Peanut Stories',
  '标签': 'Tags', '全部标签': 'All Tags', '正在加载标签…': 'Loading tags…',
  '暂无标签': 'No tags available', '标签加载失败，请稍后重试。': 'Could not load tags. Please try again later.',
  '浏览源站提供的全部标签，点击标签查看相关作品。': 'Browse all tags from the source and click one to find related titles.',
  '接口': 'API', '博客': 'Blog', '我的页面': 'My Page', '花生': 'Peanut',
  '个人中心': 'Profile', '我的页面介绍': 'Your personal page. No account login is available on this site.',
  '站点名称': 'Site Name', '站点地址': 'Site Address', '站点说明': 'About This Site',
  '浏览器偏好': 'Browser Preferences', '当前布局': 'Current Layout', '当前语言': 'Current Language',
  '新版': 'New', '旧版': 'Classic', '中文': 'Chinese', '英文': 'English',
  '花生 · 短剧与专题': 'Peanut · Dramas and Topics',
  '本页面提供剧集、专题、排行榜与链接展示工具。': 'Browse dramas, topics, rankings, and use the link viewer.',
  '我的页面 · 花生': 'My Page · Peanut',
  '本页面展示站点信息和保存在当前浏览器中的界面偏好。本站暂未开放账号登录。': 'This page shows site information and preferences saved in this browser. Site accounts are not available.',
  '布局和语言设置仅保存在当前浏览器中。': 'Layout and language preferences are saved in this browser only.',
  '博客 · 花生': 'Blog · Peanut',
  '链接展示': 'Link Viewer',
  '博客链接展示': 'Blog Link Viewer',
  '输入网页、API 或媒体链接，在当前页面查看可嵌入的内容。': 'Enter a webpage, API, or media link to view embeddable content here.',
  '链接地址': 'URL', '展示': 'Display',
  'https://example.com/api 或媒体链接': 'https://example.com/api or media link',
  '输入一个链接开始展示。': 'Enter a URL to display it here.',
  '请输入有效的 http 或 https 链接。': 'Enter a valid HTTP or HTTPS URL.',
  '如果目标网站禁止嵌入，请使用下方的原链接打开按钮。': 'If the site blocks embedding, open the original link below.',
  '在新标签页打开原链接 ↗': 'Open original link in a new tab ↗',
  '图片链接': 'Image link', '视频链接': 'Video link', '音频链接': 'Audio link', 'HLS 视频': 'HLS video',
  '当前浏览器不支持 HLS 播放；可尝试在新标签页打开。': 'This browser cannot play HLS; try opening the link in a new tab.',
  'HLS 播放失败，可能是片源或跨域策略限制。': 'HLS playback failed; the media source or cross-origin policy may be blocking it.',
  '图片加载失败；请检查链接或在新标签页打开。': 'Image failed to load; check the URL or open it in a new tab.',
  '正在读取 API 响应…': 'Reading API response…', 'API 响应': 'API response',
  'API 请求失败': 'API request failed',
  '博客访问验证': 'Blog Access', '请输入访问密码以继续。': 'Enter the access password to continue.',
  '无法验证密码，请使用最新版浏览器重试。': 'Could not verify the password. Try a recent browser.',
  '全部剧集 · 花生': 'All Episodes · Peanut',
  '排行榜 · 花生': 'Rankings · Peanut',
  '专辑专题 · 花生': 'Topics · Peanut',
  '播放 · 花生': 'Player · Peanut',
  '花生吃瓜 · 花生': 'Peanut Stories · Peanut',
  '切换新版': 'Switch to New Layout', '切换旧版': 'Switch to Old Layout',
  '展开搜索': 'Open Search', '收起搜索': 'Close Search', '指定页码': 'Page number',
  '上一页': 'Previous page', '下一页': 'Next page',
  '展开侧边栏': 'Open navigation', '关闭侧边栏': 'Close navigation',
  '回到顶部': 'Back to top',
  '花生首页': 'Peanut home', '搜索作品': 'Search titles', '提交搜索': 'Submit search',
  '当前页面': 'Current page',
  '搜索作品名称或标签': 'Search titles or tags', '搜索': 'Search', 'CATALOG · 花生精选': 'CATALOG · Peanut Picks',
  '分类': 'Category', '排序': 'Sort', '筛选器': 'Filters', '最近更新': 'Recently Updated',
  '最新更新': 'Recently Updated', '当前热播': 'Trending', '独家原创': 'Originals', '随机推荐': 'Random',
  'AI短剧': 'AI Drama', 'AI成人短剧': 'AI Drama', 'AI漫剧': 'AI Comics', 'AI成人漫剧': 'AI Comics',
  'AI换脸': 'AI Face Swap', 'AI魔改': 'AI Remix', '查看详情': 'Details', '公告': 'Notice',
  '按分类与排序浏览作品。': 'Browse titles by category and sort order.',
  '正在连接视频源站…': 'Connecting to the video source…', '暂无简介': 'No description available',
  '类型': 'Type', '集数': 'Episodes', '状态': 'Status', '评分': 'Rating', '年份': 'Year',
  '作者': 'Author', '热度': 'Popularity', '更新': 'Updated', '已完结': 'Completed', '连载中': 'Ongoing',
  '立即观看 →': 'Watch now →', '最新发布': 'New releases', '该分类暂无内容': 'No items in this category',
  '历史作品': 'Archive', '全部历史作品': 'All Past Releases', '不包含今天更新的作品，每页 8 部。': 'Excludes releases from today. 8 per page.',
  '按题材聚合的专题专辑，点击进入查看专辑内剧集。': 'Browse collections by theme.',
  '全部专辑': 'All Topics', '热播榜': 'Most Watched', '推荐榜': 'Recommended', '潜力榜': 'Rising',
  '吃瓜': 'Stories', '全部吃瓜': 'All Stories', '热门吃瓜': 'Popular Stories', 'AI原创': 'AI Originals',
  '访问统计': 'Visit Statistics', '以下数据仅保存在当前浏览器，不代表网站全站访问量或访客人数。': 'These statistics are stored in this browser only; they do not represent total site visits.',
  '本浏览器累计访问': 'Visits in This Browser', '本浏览器今日访问': 'Visits Today',
  '首次访问': 'First Visit', '最近访问': 'Last Visit', '接口列表': 'API Reference',
  '可用接口': 'Available APIs', '接口一览': 'API Endpoints', '数据源说明': 'Data Sources',
  '播放页': 'Player', '加载中…': 'Loading…', '上一集': 'Previous Episode', '下一集': 'Next Episode',
  '原始地址 ↗': 'Source ↗', 'DETAIL · 剧集信息': 'DETAIL · Show Info', 'EPISODES · 选集': 'EPISODES · Select',
  'RELATED · 相关推荐': 'RELATED · You May Like', '全部': 'All', '每页 8 部。': '8 per page.',
  '跳转': 'Go to', '请输入访问密码以继续。': 'Enter the access password to continue.',
  '密码错误，请重试。': 'Incorrect password. Try again.', '验证并进入': 'Verify and Enter',
  '验证并继续': 'Verify and Continue', '返回首页': 'Back to Home',
  '内容来自公开站点，仅作技术演示。请遵守当地法律法规与版权规则。': 'Content is from public sources for demonstration. Please follow local laws and copyright rules.',
  '没有更多历史作品': 'No more archived releases', '加载失败，请稍后重试。': 'Could not load. Please try again later.',
  '源站暂时不可用，请稍后重试。': 'The source is temporarily unavailable. Please try again later.',
  '暂无专辑': 'No topics available'
};

// 封面解密参数，与 Worker 里一致
const IMG_KEY = 'f5d965df75336270';
const IMG_IV = '97b60394abc2fbe1';

const UA_HEADERS = { 'Accept': 'application/json, text/plain, */*' };

function esc(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const languageTextOriginals = new WeakMap();
const languageTextApplied = new WeakMap();
const languageAttributeOriginals = new WeakMap();
const languageAttributeApplied = new WeakMap();
const originalPageTitle = typeof document === 'undefined' ? '' : document.title;
let activeLanguage = 'zh';

function englishText(text) {
  if (ENGLISH_UI[text]) return ENGLISH_UI[text];
  let match = text.match(/^第\s*(\d+)\s*集$/);
  if (match) return 'Episode ' + match[1];
  match = text.match(/^(\d+)\s*集$/);
  if (match) return match[1] + ' episodes';
  match = text.match(/^(\d+)\s*部$/);
  if (match) return match[1] + ' titles';
  match = text.match(/^共\s*(\d+)\s*部\s*·\s*第\s*(\d+)\/(\d+)\s*页$/);
  if (match) return `Total ${match[1]} titles · Page ${match[2]} of ${match[3]}`;
  match = text.match(/^搜索[：:]\s*(.*)$/);
  if (match) return 'Search: ' + match[1];
  return text;
}

function localizeTextNode(node) {
  if (node.parentElement && node.parentElement.closest('.language-toggle, .layout-toggle')) return;
  const applied = languageTextApplied.get(node);
  if (!languageTextOriginals.has(node) || (applied !== undefined && node.nodeValue !== applied)) {
    languageTextOriginals.set(node, node.nodeValue);
  }
  const original = languageTextOriginals.get(node);
  const trimmed = original.trim();
  const result = activeLanguage === 'en' ? englishText(trimmed) : trimmed;
  const leading = original.match(/^\s*/)[0];
  const trailing = original.match(/\s*$/)[0];
  const next = leading + result + trailing;
  languageTextApplied.set(node, next);
  if (node.nodeValue !== next) node.nodeValue = next;
}

function localizeElementAttributes(element) {
  if (element.matches('.language-toggle, .layout-toggle')) return;
  for (const name of ['placeholder', 'title', 'aria-label']) {
    if (!element.hasAttribute(name)) continue;
    let originals = languageAttributeOriginals.get(element);
    if (!originals) { originals = {}; languageAttributeOriginals.set(element, originals); }
    let applied = languageAttributeApplied.get(element);
    if (!applied) { applied = {}; languageAttributeApplied.set(element, applied); }
    const current = element.getAttribute(name);
    if (!Object.prototype.hasOwnProperty.call(originals, name) || (applied[name] !== undefined && current !== applied[name])) {
      originals[name] = current;
    }
    const original = originals[name];
    const next = activeLanguage === 'en' ? (ENGLISH_UI[original] || original) : original;
    applied[name] = next;
    if (current !== next) element.setAttribute(name, next);
  }
}

function localizeSubtree(root) {
  if (root.nodeType === Node.TEXT_NODE) {
    if (root.nodeValue.trim()) localizeTextNode(root);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root !== document) return;
  if (root.nodeType === Node.ELEMENT_NODE) localizeElementAttributes(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) if (node.nodeValue.trim()) localizeTextNode(node);
  if (root.nodeType === Node.ELEMENT_NODE) root.querySelectorAll('*').forEach(localizeElementAttributes);
}

function setLanguage(language) {
  activeLanguage = language === 'en' ? 'en' : 'zh';
  try { localStorage.setItem('hg-language', activeLanguage); } catch (e) { console.warn('Could not save language preference', e); }
  document.documentElement.lang = activeLanguage === 'en' ? 'en' : 'zh-CN';
  document.title = activeLanguage === 'en' ? englishText(originalPageTitle) : originalPageTitle;
  localizeSubtree(document.body);
  document.querySelectorAll('.language-toggle').forEach((button) => {
    button.textContent = activeLanguage === 'en' ? '中' : 'E';
    button.setAttribute('aria-label', activeLanguage === 'en' ? 'Switch language to Chinese' : '切换到英文');
  });
  document.querySelectorAll('.layout-toggle').forEach(updateLayoutToggleLabel);
  window.dispatchEvent(new Event('hg-language-change'));
}

async function verifyPagePassword(value) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(value), 'PBKDF2', false, ['deriveBits']);
  const salt = Uint8Array.from(PAGE_PASSWORD_SALT.match(/.{2}/g), (byte) => parseInt(byte, 16));
  const digest = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 150000 },
    key,
    256
  ));
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex === PAGE_PASSWORD_HASH;
}

// ===== 封面：源站是 AES-CBC 加密流，浏览器解密后转 dataURL =====
const coverCache = new Map();

function looksLikeImage(u) {
  if (!u) return false;
  if (/cover-placeholder|logo-huangguo|\.svg|mc\.yandex|google-analytics|pixel|tracker|\/icons\//i.test(u)) return false;
  return /\.(jpg|jpeg|png|webp)(\?|$)/i.test(u);
}

async function decryptCover(url) {
  if (!looksLikeImage(url)) return '';
  if (coverCache.has(url)) return coverCache.get(url);
  const pending = (async () => {
    try {
      const r = await fetch(url);
      if (!r.ok) return '';
      const buf = new Uint8Array(await r.arrayBuffer());
      if (!buf.length || buf.length % 16) return '';
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(IMG_KEY), 'AES-CBC', false, ['decrypt']);
      const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CBC', iv: new TextEncoder().encode(IMG_IV) }, key, buf));
      const pad = plain[plain.length - 1];
      const body = (pad > 0 && pad <= 16 && plain.slice(-pad).every((x) => x === pad)) ? plain.slice(0, -pad) : plain;
      let type = 'image/jpeg';
      if (body[0] === 0x89 && body[1] === 0x50) type = 'image/png';
      else if (body[0] === 0x52 && body[1] === 0x49) type = 'image/webp';
      else if (body[0] === 0x47 && body[1] === 0x49) type = 'image/gif';
      let bin = '';
      for (let i = 0; i < body.length; i += 8192) bin += String.fromCharCode.apply(null, body.subarray(i, i + 8192));
      return 'data:' + type + ';base64,' + btoa(bin);
    } catch (e) { return ''; }
  })();
  coverCache.set(url, pending);
  const result = await pending;
  if (result) coverCache.set(url, result);
  else coverCache.delete(url);
  return result;
}

// ===== 反爬签名 =====
// Worker 用同一密钥与算法校验，窗口 5 分钟。密钥在前端可见，
// 目的是挡掉不执行 JS 的脚本爬虫，不是对抗有心的逆向者。
const HG_SIG_SECRET = 'hg-dx150-2026-11-w7Qm4pLz';

async function hmacHex(msg) {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(HG_SIG_SECRET),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg)));
  return Array.from(sig).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// 对 path+query 生成签名，必须与实际请求的 URL 完全一致
async function signHeaders(pathWithQuery) {
  const win = Math.floor(Date.now() / 1000 / 300);
  const sig = await hmacHex(win + '\n' + pathWithQuery);
  return { 'X-HG-Ts': String(win * 300), 'X-HG-Sig': sig };
}

function mediaUrl(p) {
  if (!p) return '';
  if (/^https?:\/\//i.test(p)) return p;
  if (/^\/media(?:\?|$)/.test(p)) return WORKER + p;
  if (p.charAt(0) === '/') return SITE + p;
  return p;
}

// 生成 img 标签。源站封面是密文，直接放 src 会裂图，
// 所以把地址放进 data-src，等解密完再替换 src。
function imgTag(url, alt, cls) {
  const real = mediaUrl(url);
  const ph = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320"><rect width="240" height="320" fill="#1a1a1a"/><text x="120" y="165" fill="#555" font-size="15" text-anchor="middle">花生</text></svg>'
  );
  const klass = cls ? ' class="' + cls + '"' : '';
  const isWorkerMedia = real.startsWith(WORKER + '/media');
  const attr = real ? (isWorkerMedia ? ' src="' : ' data-src="') + esc(real) + '"' : '';
  return '<img src="' + (isWorkerMedia ? esc(real) : ph) + '"' + (isWorkerMedia ? '' : attr) + klass + ' loading="lazy" alt="' + esc(alt || '') + '">';
}

// ===== 路径翻译 =====
// 页面沿用旧 Worker 的接口风格，这里翻译成源站的真实路径。
// 好处是所有 html 一行都不用改，风险面最小。
function translatePath(path) {
  let p = path.split('?')[0];
  const qs = path.indexOf('?') >= 0 ? path.slice(path.indexOf('?')) : '';
  let m;
  // /category/{tid}  ->  /videos/category/{tid}
  if ((m = p.match(/^\/category\/([^\/]+)$/))) return '/videos/category/' + m[1] + qs;
  // /search/{kw}  ->  /search?q={kw}&...
  if ((m = p.match(/^\/search\/(.+)$/))) {
    const sep = qs ? '&' : '?';
    return '/search?q=' + m[1] + (qs ? sep + qs.slice(1) : '');
  }
  if ((m = p.match(/^\/detail\/(?:post|archives)_(\d+)$/))) return '/posts/' + m[1];
  // /detail/{id}  ->  /videos/{id}
  if ((m = p.match(/^\/detail\/([^\/]+)$/))) return '/videos/' + m[1];
  // /chigua?...  ->  /posts?...  站点把吃瓜放在 posts 下
  if (p === '/chigua') return '/posts' + qs;
  // 其余路径源站同构，原样透传
  return p + qs;
}

// Worker 的返回格式与源站不同，这里把源站原始响应包成页面期望的形状。
// 页面读的是 {list:[...], total, page}，源站给的是 {data:{items, pagination}}。
function shapeResponse(path, raw) {
  const p = path.split('?')[0];
  if (p === '/' || p === '/categories') return raw;
  const d = raw && raw.data;
  if (!d) return raw;
  if (/^\/detail\/(?:post|archives)_\d+$/.test(p) && d.id) {
    const content = String(d.content || '');
    const video = typeof d.video_url === 'string' && /^https?:\/\//i.test(d.video_url)
      ? d.video_url
      : ((content.match(/<video[^>]+src=["']([^"']+)["']/i)
        || content.match(/<iframe[^>]+src=["']([^"']+)["']/i)
        || content.match(/https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i) || [])[1] || '');
    const id = path.match(/(?:post|archives)_(\d+)/)[1];
    return {
      list: [{
        vod_id: 'post_' + id,
        vod_name: cleanTitle(d.title || '吃瓜' + id),
        vod_pic: mediaUrl(d.cover || ''),
        vod_remarks: '吃瓜',
        vod_desc: cleanTitle(content),
        vod_tags: tagNames(d.tags),
        episodes: video ? [{ ep: '1', url: video, title: '第1集' }] : []
      }],
      total: 1
    };
  }
  if (/^\/detail\/[^/]+$/.test(p) && d.id) {
    const id = String(d.id);
    const episodes = (d.episodes || []).map((episode) => {
      const ep = String(episode.ep_num);
      return {
        ep,
        url: ep === '1' ? SITE + '/video/' + id + '/' : SITE + '/video/' + id + '/ep-' + ep + '/',
        title: '第' + ep + '集',
        duration: episode.duration || 0
      };
    });
    return {
      list: [{
        ...fromItem(d),
        vod_tags: tagNames(d.tags),
        vod_year: (d.created_at || '').slice(0, 4),
        vod_finished: isFinished(d.is_finished),
        vod_author: cleanTitle(typeof d.author === 'string' ? d.author : (d.author && d.author.name) || ''),
        vod_hot: (d.counts && d.counts.hot) || d.hot || 0,
        vod_created: d.created_at || '',
        episodes
      }],
      total: 1
    };
  }
  if (p === '/chigua' && Array.isArray(d.items)) {
    const pg = d.pagination || {};
    return {
      list: d.items.map((post) => ({
        vod_id: 'post_' + String(post.id),
        vod_name: cleanTitle(post.title || ''),
        vod_pic: mediaUrl(post.cover || ''),
        vod_remarks: post.publish_time || post.created_at || '吃瓜',
        vod_tags: tagNames(post.tags),
        vod_desc: post.desc || ''
      })),
      total: pg.total || 0,
      page: pg.page || 1,
      pagecount: pg.pages || 1
    };
  }
  // 详情：包成 list
  if (/^\/detail\//.test(p)) return { list: [fromItem(d)], total: 1 };
  // 分类 / 搜索 / 榜单：items -> list
  if (d.items) {
    const pg = d.pagination || {};
    return { list: d.items.map(fromItem), total: pg.total || 0, page: pg.page || 1, pagecount: pg.pages || 1 };
  }
  if (d.id) return { list: [fromItem(d)], total: 1 };
  return raw;
}

function workerOwnsPath(path) {
  return /^\/topics(?:[/?]|$)/.test(path);
}

// These routes need the Worker's normalized IDs and HTML fallbacks.
async function api(path, options) {
  if (workerOwnsPath(path)) {
    const r = await fetch(WORKER + '/api' + path, Object.assign({ headers: Object.assign({}, UA_HEADERS) }, options || {}));
    if (!r.ok) throw Error('Worker HTTP ' + r.status);
    const data = await r.json();
    if (Array.isArray(data.list)) {
      return {
        ...data,
        list: data.list.map((item) => ({
          ...item,
          vod_pic: item.vod_pic && /^\/media(?:\?|$)/.test(item.vod_pic) ? WORKER + item.vod_pic : item.vod_pic
        }))
      };
    }
    return data;
  }

  const target = translatePath(path);
  const url = SITE + '/api' + target;
  try {
    const r = await fetch(url, Object.assign({ headers: Object.assign({}, UA_HEADERS) }, options || {}));
    if (!r.ok) throw Error('HTTP ' + r.status);
    return shapeResponse(path, await r.json());
  } catch (e) {
    // 直连失败才回落 Worker，路径用原始的 Worker 风格
    const r2 = await fetch(WORKER + '/api' + path, Object.assign({ headers: Object.assign({}, UA_HEADERS) }, options || {}));
    if (!r2.ok) throw e;
    return await r2.json();
  }
}

// ===== 数据归一化 =====
function cleanTitle(s) {
  let t = String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  t = t.replace(/全集在线观看/g, '');
  t = t.replace(/[-–—|]\s*黄果短剧(吃瓜社区|社区)?\s*$/, '');
  t = t.replace(/黄果吃瓜侠\s*[·•]\s*\d{4}-\d{2}-\d{2}\s*[·•]\s*\S*/g, '');
  t = t.replace(/黄果/g, '花生');
  t = t.replace(/吃瓜社区/g, '');
  return t.replace(/\s+/g, ' ').trim();
}

function remarksOf(it) {
  const parts = [];
  if (isFinished(it.is_finished)) {
    const n = Number(it.total_episodes || it.episode_count || 0);
    parts.push(n ? '全' + n + '集' : '已完结');
  } else if (it.episode_count) parts.push('更新至' + it.episode_count + '集');
  if (it.score) parts.push(it.score + '分');
  return parts.join(' · ');
}

function isFinished(value) {
  return value === true || ['1', 'true', '完结', '已完结'].includes(String(value || '').toLowerCase());
}

function tagNames(value) {
  const tags = Array.isArray(value) ? value : (typeof value === 'string' ? value.split(/[,\s/|]+/) : []);
  return tags.map((tag) => cleanTitle(typeof tag === 'string' ? tag : tag && (tag.name || tag.title) || '')).filter(Boolean);
}

function fromItem(it) {
  const author = typeof it.author === 'string' ? it.author : it.author && it.author.name;
  const finished = isFinished(it.is_finished);
  return {
    vod_id: String(it.id ?? it.video_id ?? ''),
    vod_name: cleanTitle(it.title),
    vod_pic: mediaUrl(it.cover || ''),
    vod_remarks: remarksOf(it),
    vod_score: it.score || '',
    vod_desc: cleanTitle(it.description || ''),
    vod_tags: tagNames(it.tags),
    vod_author: cleanTitle(author || ''),
    vod_finished: finished,
    vod_created: it.created_at || it.published_at || '',
    vod_status: cleanTitle(it.status_text || it.status || ''),
    episode_count: Number(it.episode_count || 0),
    total_episodes: Number(it.total_episodes || 0),
    is_finished: finished
  };
}

function cardHtml(x) {
  const score = x.vod_score ? `<i class="score">${esc(String(x.vod_score))}</i>` : '';
  const pic = x.vod_pic ? imgTag(x.vod_pic, x.vod_name) : '<span>花生</span>';
  const episodeCount = Number(x.episode_count || x.vod_episode_count || x.total_episodes);
  const finished = x.vod_finished || x.is_finished;
  const rawStatus = cleanTitle(x.vod_status || x.status || '');
  const status = /断更/.test(rawStatus) ? '断更' : (finished || /完结/.test(rawStatus) ? '完结' : (/连载|更新中/.test(rawStatus) || episodeCount ? '连载中' : ''));
  const tags = [
    ...(x.vod_tags || []).slice(0, 2),
    x.vod_author,
    status
  ].filter(Boolean).slice(0, 4);
  const tagHtml = !isLegacyLayout() && tags.length
    ? `<div class="card-tags">${tags.map((tag) => `<a class="tag-pill" href="index.html?q=${encodeURIComponent(tag)}">${esc(tag)}</a>`).join('')}</div>`
    : '';
  return `<article class="card" data-id="${esc(x.vod_id)}">`
    + `<div class="cover">${pic}${score}</div>`
    + `<div class="card-body"><h3>${esc(x.vod_name)}</h3><p>${esc(cleanTitle(x.vod_remarks || '花生短剧'))}</p>${tagHtml}</div></article>`;
}

function gridHtml(list) {
  return (list || []).map(cardHtml).join('');
}

// 解封面。支持两种形态：
// 1. 卡片带 data-cover，图在 .cover img 里
// 2. 任意 img 直接挂 src，播放页海报和推荐位属于这种
// 两种都必须解，否则浏览器拿到密文就是一串裂图。
async function hydrateCovers(root) {
  const jobs = [];

  root.querySelectorAll('.card[data-cover]:not([data-cover-done])').forEach((card) => {
    card.setAttribute('data-cover-done', '1');
    const url = card.dataset.cover;
    const img = card.querySelector('.cover img');
    if (url && img) jobs.push({ url, img });
  });

  root.querySelectorAll('img[data-src]:not([data-src-done])').forEach((img) => {
    img.setAttribute('data-src-done', '1');
    const url = img.getAttribute('data-src');
    if (url) jobs.push({ url, img });
  });

  let idx = 0;
  async function runner() {
    while (idx < jobs.length) {
      const job = jobs[idx++];
      const dataUrl = await decryptCover(job.url);
      if (dataUrl) job.img.src = dataUrl;
    }
  }
  await Promise.all(Array.from({ length: 4 }, runner));
}

// 各页面直接用 insertAdjacentHTML 插卡片，不经过 fill，
// 所以用 MutationObserver 监听整篇文档，新卡片一出现就解封面。
function bootCoverObserver() {
  if (typeof MutationObserver === 'undefined' || !document.body) return;
  const scan = (node) => {
    if (!node || node.nodeType !== 1) return;
    hydrateCovers(node);
    // 新增节点本身就是带 data-src 的 img 时，querySelectorAll 查不到自己，
    // 单独补一次，否则单张海报会一直停在占位图。
    if (node.matches && node.matches('img[data-src]:not([data-src-done])')) {
      const url = node.getAttribute('data-src');
      node.setAttribute('data-src-done', '1');
      if (url) decryptCover(url).then((d) => { if (d) node.src = d; });
    }
    if (node.classList && node.classList.contains('card') && node.dataset.cover && !node.dataset.coverDone) {
      node.setAttribute('data-cover-done', '1');
      const img = node.querySelector('.cover img');
      if (img) decryptCover(node.dataset.cover).then((d) => { if (d) img.src = d; });
    }
  };
  const mo = new MutationObserver((records) => {
    for (const rec of records) {
      for (const node of rec.addedNodes) scan(node);
    }
  });
  mo.observe(document.body, { childList: true, subtree: true });
  hydrateCovers(document.body);
}

function bindCards(el) {
  el.querySelectorAll('.card').forEach((c) => {
    c.onclick = (event) => {
      if (event.target.closest('.tag-pill')) return;
      const id = c.dataset.id;
      if (/^topic_/.test(id)) location.href = 'topics.html?slug=' + encodeURIComponent(id.replace('topic_', ''));
      else location.href = 'play.html?id=' + encodeURIComponent(id) + '&ep=1';
    };
  });
}

function fill(el, list, empty) {
  el.innerHTML = list && list.length ? gridHtml(list) : `<div class="empty">${esc(empty || '暂无内容')}</div>`;
  bindCards(el);
  hydrateCovers(el);
}

function chips(el, items, activeKey, onPick) {
  el.innerHTML = (items || []).map((i) => `<button class="${i.v === activeKey ? 'active' : ''}" data-v="${esc(i.v)}">${esc(i.n)}</button>`).join('');
  el.querySelectorAll('button').forEach((b) => {
    b.onclick = () => {
      el.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      onPick(b.dataset.v);
    };
  });
}

function setStatus(el, t) { if (el) el.textContent = t || ''; }

function isLegacyLayout() {
  try { return localStorage.getItem(LAYOUT_KEY) === 'legacy'; } catch (e) { return false; }
}

function pageSize() {
  return isLegacyLayout() ? LEGACY_PAGE_SIZE : PAGE_SIZE;
}

function updateLayoutToggleLabel(button) {
  button.textContent = isLegacyLayout() ? '新' : '旧';
  button.setAttribute('aria-label', activeLanguage === 'en'
    ? (isLegacyLayout() ? 'Switch to New Layout' : 'Switch to Old Layout')
    : (isLegacyLayout() ? '切换到新版布局' : '切换到旧版布局'));
}

function toggleLayoutMode() {
  const old = !document.body.classList.contains('legacy-layout');
  document.body.classList.toggle('legacy-layout', old);
  try { localStorage.setItem(LAYOUT_KEY, old ? 'legacy' : 'new'); }
  catch (error) { console.warn('Could not save layout preference', error); }
  document.querySelectorAll('.layout-toggle').forEach(updateLayoutToggleLabel);
  window.dispatchEvent(new Event('hg-layout-change'));
  const filterButton = document.querySelector('#filter-toggle');
  const filters = document.querySelector('#catalog-filters');
  const categoryTabs = document.querySelector('#cat-tabs');
  if (filterButton && filters && categoryTabs) {
    filterButton.setAttribute('aria-expanded', 'true');
    filters.hidden = false;
    categoryTabs.hidden = false;
  }
  document.querySelectorAll('.pagination-bar').forEach((bar) => {
    if (bar._select) bar._select(1);
    else if (bar._refresh) bar._refresh();
  });
  const backToTop = document.querySelector('#back-to-top');
  if (backToTop) backToTop.hidden = !old || window.scrollY < 400;
}

function setupSiteChrome() {
  const header = document.querySelector('.topbar');
  if (!header) return;
  const path = location.pathname;
  const active = path.includes('my.html') ? 'my' : path.includes('tags.html') ? 'tags' : path.includes('ranks') ? 'ranks' : path.includes('topics') ? 'topics' : path.includes('chigua') ? 'chigua' : path.includes('api') ? 'api' : path.includes('blog') ? 'blog' : 'home';
  const links = [
    ['home', '全部剧集', 'index.html'],
    ['ranks', '排行榜', 'ranks.html'],
    ['topics', '专辑专题', 'topics.html'],
    ['tags', '标签', 'tags.html'],
    ['chigua', '花生吃瓜', 'chigua.html'],
    ['api', '接口', 'api.html'],
    ['blog', '博客', BLOG_GATE_URL]
  ];
  header.className = 'site-header';
  header.innerHTML = `<div class="site-header-main">
    <button class="sidebar-toggle" id="sidebar-toggle" type="button" aria-expanded="false" aria-label="展开侧边栏"><span></span><span></span><span></span></button>
    <a class="brand" href="index.html" aria-label="花生首页"><span class="mark">花</span><span><strong>花生</strong><small>短剧 · 专题 · 排行</small></span></a>
    <form class="global-search" id="global-search" hidden><input name="q" aria-label="搜索作品" placeholder="搜索作品名称或标签" autocomplete="off"><button type="submit" aria-label="提交搜索">⌕</button></form>
    <div class="header-actions">
      <button class="search-toggle" id="search-toggle" type="button" aria-expanded="false" aria-label="展开搜索">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"></circle><path d="m15.5 15.5 4.2 4.2"></path></svg>
      </button>
      <button class="account-toggle" id="account-toggle" type="button" aria-expanded="false" aria-label="个人中心">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"></circle><path d="M4.5 20c.5-4 3.2-6 7.5-6s7 2 7.5 6"></path></svg>
      </button>
      <div class="account-popover" id="account-popover" hidden>
        <strong>个人中心</strong><a href="chigua.html">花生吃瓜</a><a href="blog-gate.html">博客</a><a href="api.html">接口</a>
      </div>
    </div>
  </div>
  `;
  const bottomNav = document.createElement('nav');
  bottomNav.className = 'bottom-nav';
  bottomNav.setAttribute('aria-label', '主导航');
  bottomNav.innerHTML = [
    ['home', '全部剧集', 'index.html'],
    ['topics', '专辑专题', 'topics.html'],
    ['ranks', '排行榜', 'ranks.html'],
    ['my', '我的页面', 'my.html']
  ].map(([key, label, href]) => `<a class="${key === active ? 'active' : ''}" href="${href}"${key === active ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  document.body.appendChild(bottomNav);
  const floatingTools = document.createElement('div');
  floatingTools.className = 'floating-tools';
  floatingTools.innerHTML = '<button class="language-toggle" id="language-toggle" type="button" aria-label="切换到英文">E</button><button class="layout-toggle" id="layout-toggle" type="button"></button>';
  document.body.appendChild(floatingTools);
  const isHomePage = path === '/' || path.endsWith('/index.html');
  if (isHomePage) {
    const backToTop = document.createElement('button');
    backToTop.className = 'back-to-top';
    backToTop.id = 'back-to-top';
    backToTop.type = 'button';
    backToTop.textContent = '↑';
    backToTop.setAttribute('aria-label', '回到顶部');
    backToTop.hidden = true;
    backToTop.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
    document.body.appendChild(backToTop);
    window.addEventListener('scroll', () => {
      backToTop.hidden = !isLegacyLayout() || window.scrollY < 400;
    }, { passive: true });
  }
  const legacy = isLegacyLayout();
  document.body.classList.toggle('legacy-layout', legacy);
  const layoutToggle = document.querySelector('#layout-toggle');
  document.querySelectorAll('.layout-toggle').forEach((button) => {
    updateLayoutToggleLabel(button);
    button.onclick = toggleLayoutMode;
  });
  const sidebarToggle = document.querySelector('#sidebar-toggle');
  const params = new URLSearchParams(location.search);
  const drawer = document.createElement('div');
  drawer.className = 'drawer-backdrop';
  drawer.hidden = true;
  drawer.innerHTML = `<aside class="site-drawer" role="dialog" aria-modal="true" aria-label="站点导航">
    <div class="drawer-head"><a class="brand" href="index.html"><span class="mark">花</span><strong>花生</strong></a><button class="drawer-close" type="button" aria-label="关闭侧边栏">×</button></div>
    <nav class="drawer-nav">${links.map(([key, label, href]) => `<a class="${key === active ? 'active' : ''}" href="${href}">${label}</a>`).join('')}</nav>
  </aside>`;
  document.body.appendChild(drawer);
  const closeDrawer = () => {
    drawer.hidden = true;
    sidebarToggle.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('drawer-open');
  };
  sidebarToggle.setAttribute('aria-expanded', 'false');
  sidebarToggle.setAttribute('aria-label', '展开侧边栏');
  sidebarToggle.onclick = () => {
    drawer.hidden = false;
    document.body.classList.add('drawer-open');
    sidebarToggle.setAttribute('aria-expanded', 'true');
    drawer.querySelector('.drawer-close').focus();
  };
  drawer.querySelector('.drawer-close').onclick = closeDrawer;
  drawer.addEventListener('click', (event) => {
    if (event.target === drawer) closeDrawer();
  });
  drawer.querySelectorAll('.drawer-nav a').forEach((link) => { link.onclick = closeDrawer; });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !drawer.hidden) {
      closeDrawer();
      sidebarToggle.focus();
    }
  });
  const searchForm = document.querySelector('#global-search');
  const searchButton = document.querySelector('#search-toggle');
  const searchInput = searchForm.querySelector('input');
  if (params.has('q')) searchInput.value = params.get('q');
  searchButton.onclick = () => {
    const expanded = searchButton.getAttribute('aria-expanded') !== 'true';
    searchForm.hidden = !expanded;
    searchButton.setAttribute('aria-expanded', String(expanded));
    searchButton.setAttribute('aria-label', expanded ? '收起搜索' : '展开搜索');
    if (expanded) searchInput.focus();
  };
  searchForm.onsubmit = (event) => {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get('q').trim();
    if (query) location.href = 'index.html?q=' + encodeURIComponent(query);
  };
  const account = document.querySelector('#account-toggle');
  const popover = document.querySelector('#account-popover');
  document.querySelector('#language-toggle').onclick = () => setLanguage(activeLanguage === 'en' ? 'zh' : 'en');
  account.onclick = () => {
    const open = account.getAttribute('aria-expanded') !== 'true';
    account.setAttribute('aria-expanded', String(open));
    popover.hidden = !open;
  };
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.header-actions') && !event.target.closest('.global-search')) {
      popover.hidden = true;
      account.setAttribute('aria-expanded', 'false');
      if (searchButton.getAttribute('aria-expanded') === 'true' && !event.target.closest('.search-toggle')) {
        searchForm.hidden = true;
        searchButton.setAttribute('aria-expanded', 'false');
        searchButton.setAttribute('aria-label', '展开搜索');
      }
    }
  });
  window.addEventListener('scroll', () => {
    document.querySelectorAll('.pagination-bar[data-infinite-scroll]').forEach((container) => {
      if (!isLegacyLayout() || container._page >= container._pages || container._loading) return;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 500) {
        container._loading = true;
        Promise.resolve(container._select(container._page + 1)).finally(() => { container._loading = false; });
      }
    });
  }, { passive: true });
  const savedLanguage = (() => {
    try { return localStorage.getItem('hg-language') || 'zh'; }
    catch (e) { console.warn('Could not read language preference', e); return 'zh'; }
  })();
  setLanguage(savedLanguage);
  const languageObserver = new MutationObserver((records) => {
    records.forEach((record) => {
      if (record.type === 'characterData') localizeTextNode(record.target);
      else if (record.type === 'attributes') localizeElementAttributes(record.target);
      else record.addedNodes.forEach(localizeSubtree);
    });
  });
  languageObserver.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
}

function renderPagination(container, page, pages, onSelect) {
  if (!container) return;
  pages = Math.max(1, Number(pages) || 1);
  page = Math.min(pages, Math.max(1, Number(page) || 1));
  container._select = onSelect;
  container._page = page;
  container._pages = pages;
  container._refresh = () => renderPagination(container, page, pages, onSelect);
  if (isLegacyLayout()) {
    container.innerHTML = '';
    return;
  }
  const values = new Set([1, pages, page - 1, page, page + 1]);
  const list = [...values].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  let html = `<div class="pagination-pages${pages > 4 ? '' : ' pagination-pages-full'}">`;
  html += `<button type="button" data-page="${page - 1}" aria-label="上一页" ${page === 1 ? 'disabled' : ''}>‹</button>`;
  let previous = 0;
  for (const n of list) {
    if (n - previous > 1) html += '<span class="pagination-ellipsis">…</span>';
    html += `<button type="button" data-page="${n}" class="${n === page ? 'active' : ''}"${n === page ? ' aria-current="page"' : ''}>${n}</button>`;
    previous = n;
  }
  html += `<button type="button" data-page="${page + 1}" aria-label="下一页" ${page === pages ? 'disabled' : ''}>›</button>`;
  html += '</div>';
  if (pages > 4) {
    html += `<form class="pagination-jump"><label for="page-jump">指定页码</label><input id="page-jump" name="page" type="number" min="1" max="${pages}" value="${page}" required aria-label="指定页码"><button type="submit">跳转</button></form>`;
  }
  container.innerHTML = html;
  container.querySelectorAll('button[data-page]').forEach((button) => {
    button.onclick = () => onSelect(Number(button.dataset.page));
  });
  const jump = container.querySelector('.pagination-jump');
  if (jump) jump.onsubmit = (event) => {
    event.preventDefault();
    const input = jump.querySelector('input');
    const target = Number(input.value);
    if (!Number.isInteger(target) || target < 1 || target > pages) {
      input.setCustomValidity(`请输入 1 到 ${pages} 之间的页码`);
      input.reportValidity();
      return;
    }
    input.setCustomValidity('');
    onSelect(target);
  };
}

const CATS_FALLBACK = [
  { type_id: 'ai-duanju', type_name: 'AI成人短剧' },
  { type_id: 'ai-manju', type_name: 'AI成人漫剧' },
  { type_id: 'ai-huanlian', type_name: 'AI换脸' },
  { type_id: 'ai-mogai', type_name: 'AI魔改' }
];
const SORTS_FALLBACK = [
  { n: '最新更新', v: 'latest' },
  { n: '当前热播', v: 'hot' },
  { n: '独家原创', v: 'original' },
  { n: '随机推荐', v: 'random' }
];
const RANK_TABS = [
  { n: '热播榜', v: 'hot' },
  { n: '推荐榜', v: 'recommend' },
  { n: '潜力榜', v: 'potential' }
];
const CHIGUA_TABS = [
  { n: '全部', v: 'all' },
  { n: '热门吃瓜', v: 'remen' },
  { n: 'AI原创', v: 'yuanchuang' }
];

async function loadMeta() {
  return { cats: CATS_FALLBACK, sorts: SORTS_FALLBACK };
}

// ===== 页面级接口：直连源站并归一化 =====
async function getCategory(tid, sort, page, size) {
  const q = '/videos/category/' + encodeURIComponent(tid) + '?page=' + page + '&size=' + size + '&sort=' + encodeURIComponent(sort || 'latest');
  const d = await api(q);
  const items = (d && d.data && d.data.items) || [];
  const pg = (d && d.data && d.data.pagination) || {};
  return { list: items.map(fromItem), page: pg.page || page, total: pg.total || 0, hasMore: items.length >= size };
}

async function getDetail(id) {
  const d = await api('/videos/' + encodeURIComponent(id));
  const it = (d && d.data) || {};
  const eps = [];
  const n = Number(it.episode_count || it.total_episodes || 1);
  for (let i = 1; i <= n; i++) eps.push({ ep: String(i), url: SITE + '/video/' + id + '/' });
  return { item: fromItem(it), episodes: eps, raw: it };
}

async function getTopics() {
  const d = await api('/topics');
  const items = (d && d.data && d.data.items) || [];
  return items.map((t, i) => ({
    vod_id: 'topic_' + (t.slug || i),
    vod_name: cleanTitle(t.title),
    vod_pic: mediaUrl(t.cover || ''),
    vod_remarks: (t.video_count || t.count || 0) + ' 部'
  }));
}

async function getChigua(cate, page, size) {
  const d = await api('/chigua?cate=' + encodeURIComponent(cate || 'all') + '&page=' + page + '&size=' + size);
  const items = (d && d.data && d.data.items) || [];
  return {
    list: items.map((p) => ({
      vod_id: 'post_' + String(p.id),
      vod_name: cleanTitle(p.title || p.content || ''),
      vod_pic: mediaUrl(p.cover || ''),
      vod_remarks: p.created_at || ''
    })),
    total: (d && d.data && d.data.pagination && d.data.pagination.total) || 0
  };
}

async function getSearch(kw, page, size) {
  const d = await api('/search?q=' + encodeURIComponent(kw) + '&page=' + page + '&size=' + size);
  const items = (d && d.data && d.data.items) || [];
  return {
    list: items.map(fromItem),
    total: (d && d.data && d.data.pagination && d.data.pagination.total) || 0
  };
}

// ===== 浏览器端取播放地址：直连源站的加密通道 =====
// 站点把业务接口放在 dx150-edge-v1 通道里，握手是 ECDH P-256，
// 派生用 HKDF-SHA256，载荷是 AES-GCM。全部用 WebCrypto 实现。
const DX_PROTOCOL = 'dx150-edge-v1';
const DX_ENDPOINTS = {
  user: '/api/user/request',
  playback: '/api/playback/request',
  public: '/api/public/request',
  dynamic: '/api/dynamic/request'
};

function dxB64u(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function dxUb64u(v) {
  const s = atob(v.replace(/-/g, '+').replace(/_/g, '/'));
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}
function dxUb64(v) {
  const s = atob(v);
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}
function dxB64(b) {
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
  return btoa(s);
}
function dxNonce(seq) {
  const b = new Uint8Array(12);
  new DataView(b.buffer).setUint32(8, seq, false);
  return b;
}

const dxSessions = {};

async function dxOpen(scope) {
  const enc = new TextEncoder();
  const ecdh = { name: 'ECDH', namedCurve: 'P-256' };
  const pair = await crypto.subtle.generateKey(ecdh, false, ['deriveBits']);
  const pub = await crypto.subtle.exportKey('raw', pair.publicKey);
  const hr = await fetch(SITE + DX_ENDPOINTS[scope], {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ v: 1, type: 'hello', client_pub: dxB64u(new Uint8Array(pub)) })
  });
  if (!hr.ok) throw Error('dx hello ' + hr.status);
  const hello = await hr.json();
  if (!hello || hello.v !== 1 || hello.type !== 'hello') throw Error('dx bad hello');
  const sp = await crypto.subtle.importKey('raw', dxUb64u(hello.server_pub), ecdh, false, []);
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: sp }, pair.privateKey, 256);
  const hkdf = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
  const salt = dxUb64u(hello.salt);
  const info = [DX_PROTOCOL, scope, hello.site, hello.kid, hello.sid].join('\n');
  const mk = (dir, op) => crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode(info + '\n' + dir) },
    hkdf, { name: 'AES-GCM', length: 256 }, false, [op]
  );
  const keys = await Promise.all([mk('req', 'encrypt'), mk('res', 'decrypt')]);
  const lt = Math.floor(Date.now() / 1000);
  const s = {
    info, kid: hello.kid, sid: hello.sid,
    off: hello.server_time - lt,
    exp: lt + hello.expires_at - hello.server_time,
    seq: 0, rk: keys[0], sk: keys[1]
  };
  dxSessions[scope] = s;
  return s;
}

async function dxCall(scope, packet) {
  const enc = new TextEncoder();
  let s = dxSessions[scope];
  if (!s || s.exp <= Math.floor(Date.now() / 1000) + 5) s = await dxOpen(scope);
  const seq = ++s.seq;
  const ts = Math.floor(Date.now() / 1000) + s.off;
  const iv = dxNonce(seq);
  const params = (dir) => ({
    name: 'AES-GCM', iv,
    additionalData: enc.encode([s.info, dir, seq, ts].join('\n'))
  });
  const cipher = await crypto.subtle.encrypt(params('req'), s.rk, enc.encode(JSON.stringify({ request: packet })));
  const r = await fetch(SITE + DX_ENDPOINTS[scope], {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ v: 1, type: 'call', kid: s.kid, sid: s.sid, seq, ts, ciphertext: dxB64u(new Uint8Array(cipher)) })
  });
  if (!r.ok) { delete dxSessions[scope]; throw Error('dx call ' + r.status); }
  const j = await r.json();
  const plain = await crypto.subtle.decrypt(params('res'), s.sk, dxUb64u(j.ciphertext));
  const inner = JSON.parse(new TextDecoder().decode(plain));
  return { status: inner.status, body: new TextDecoder().decode(dxUb64(inner.body)) };
}

function dxPacket(method, path, obj) {
  const bytes = new TextEncoder().encode(obj === undefined ? '' : JSON.stringify(obj));
  return { method, path, body: dxB64(bytes), content_type: obj === undefined ? '' : 'application/json', visitor_id: '' };
}

// 取播放地址。
// 实测：源站加密端点对 Origin 为 github.io 的请求返回 403，
// 而浏览器跨域 POST 必然带 Origin，所以播放这一步必须走 Worker。
// 好在只此一步，列表、封面、m3u8、分片全部由浏览器直连。
async function getPlay(id, ep) {
  const path = '/play?url=' + encodeURIComponent(SITE + '/video/' + id + '/') + '&ep=' + ep;
  const sig = await signHeaders('/api' + path);
  const r = await fetch(WORKER + '/api' + path, { headers: Object.assign({ 'Accept': 'application/json, text/plain, */*' }, sig) });
  if (!r.ok) throw Error('play HTTP ' + r.status);
  const d = await r.json();
  if (!d || !d.url) throw Error('无播放地址');
  return { url: d.url, proxy: d.proxy || '', hevc: d.hevc || '', source: d.source || 'worker', declaredDuration: d.declaredDuration || 0 };
}

// 页面就绪即开始监听新卡片并解封面
if (typeof document !== "undefined") {
  const boot = () => {
    setupSiteChrome();
    bootCoverObserver();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
}
