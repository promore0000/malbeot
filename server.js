// 우연톡 랜덤채팅 서버 — 외부 패키지 없이 Node.js 18 이상에서 실행됩니다.
// 실시간 전달: 서버 → 브라우저는 SSE(EventSource), 브라우저 → 서버는 fetch POST.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createStore } = require('./store');

const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || '';          // 신고 열람용 비밀번호 (꼭 설정하세요)
const SITE_URL = (process.env.SITE_URL || 'https://wooyeontalk.onrender.com').replace(/\/+$/, '');
// 구글 Search Console 소유권 확인 코드 (HTML 태그 방식의 content 값만)
const VERIFY = (process.env.GOOGLE_SITE_VERIFICATION || '').replace(/[^A-Za-z0-9_\-]/g, '');
// 구글 애드센스 (승인 후 두 값을 넣으면 입장 화면 아래에만 광고가 나옵니다. 대화 중에는 나오지 않습니다)
const AD_CLIENT = /^ca-pub-\d{10,20}$/.test(process.env.ADSENSE_CLIENT || '') ? process.env.ADSENSE_CLIENT : '';
const AD_SLOT = /^\d{6,20}$/.test(process.env.ADSENSE_SLOT || '') ? process.env.ADSENSE_SLOT : '';
const ADS_ON = !!(AD_CLIENT && AD_SLOT);
const INDEX = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8')
  .split('%%SITE_URL%%').join(SITE_URL)
  .replace('%%VERIFY%%', VERIFY ? `<meta name="google-site-verification" content="${VERIFY}">` : '')
  .replace('%%ADS_HEAD%%', ADS_ON ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AD_CLIENT}" crossorigin="anonymous"></script>` : '')
  .replace('%%AD_SLOT%%', ADS_ON ? `<div class="ad"><ins class="adsbygoogle" style="display:block" data-ad-client="${AD_CLIENT}" data-ad-slot="${AD_SLOT}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>` : '');
const PAGES = require('./pages')({ SITE_URL, OPERATOR: process.env.OPERATOR_NAME || '', CONTACT: process.env.OPERATOR_EMAIL || '', IV_ON: !!(process.env.PORTONE_STORE_ID && process.env.PORTONE_CHANNEL_KEY && process.env.PORTONE_API_SECRET), RC_ON: !!(process.env.RECAPTCHA_SITE_KEY && process.env.RECAPTCHA_SECRET), ADS_ON });
const ROBOTS = `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nDisallow: /events\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE_URL}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>\n  <url><loc>${SITE_URL}/terms</loc><changefreq>yearly</changefreq><priority>0.3</priority></url>\n  <url><loc>${SITE_URL}/privacy</loc><changefreq>yearly</changefreq><priority>0.3</priority></url>\n</urlset>\n`;
const store = createStore(process.env.KV_URL || '');
// 아이콘·공유 미리보기 이미지와 홈 화면 추가용 정보
const IMG = {};
for (const f of ['og.png', 'icon.png', 'icon-192.png', 'apple-touch-icon.png']) IMG['/' + f] = fs.readFileSync(path.join(__dirname, 'public', 'img', f));
const MANIFEST = JSON.stringify({
  name: '우연톡 - 익명 1:1 랜덤채팅', short_name: '우연톡', lang: 'ko', start_url: '/', display: 'standalone',
  background_color: '#ffffff', theme_color: '#ff5a3c', description: '가입 없이 바로, 우연히 만난 누군가와 1:1로 이야기해요',
  icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
});
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

// 휴대폰 본인인증 (포트원 V2). 세 값을 모두 넣으면 켜지고, 하나라도 없으면 지금처럼 체크박스로 확인합니다.
const PO_STORE = process.env.PORTONE_STORE_ID || '';
const PO_CHANNEL = process.env.PORTONE_CHANNEL_KEY || '';
const PO_SECRET = process.env.PORTONE_API_SECRET || '';
const PO_BASE = process.env.PORTONE_API_BASE || 'https://api.portone.io';
const IV_ON = !!(PO_STORE && PO_CHANNEL && PO_SECRET);
const TOKEN_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
// 관리자 인증: 타이밍 안전 비교 + 쿠키(키를 매번 URL에 넣지 않도록)
function tsEq(a, b) {
  a = String(a == null ? '' : a); b = String(b == null ? '' : b);
  const ab = Buffer.from(a), bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  try { return crypto.timingSafeEqual(ab, bb); } catch (e) { return false; }
}
const adminToken = crypto.createHmac('sha256', TOKEN_SECRET + ':admin').update('v1').digest('hex');
function adminAuthed(req, url) {
  if (!ADMIN_KEY) return null;
  const k = url.searchParams.get('key');
  if (k && tsEq(k, ADMIN_KEY)) return 'key';
  const ck = /(?:^|;\s*)uy_admin=([a-f0-9]+)/.exec(req.headers.cookie || '');
  if (ck && tsEq(ck[1], adminToken)) return 'cookie';
  return null;
}
function admitAdmin(req, res, url, how) {
  const au = adminAuthed(req, url);
  if (!au) { if (how === 'html') html(res, 403, '<!DOCTYPE html><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>권한 없음</title><p>운영자 비밀번호가 필요해요.</p>'); else json(res, 403, { error: 'forbidden' }); return false; }
  if (au === 'key') res.setHeader('Set-Cookie', `uy_admin=${adminToken}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`);
  return true;
}
const TOKEN_DAYS = 30;
const usedIv = new Set();          // 한 번 쓴 본인인증 번호는 다시 못 씀
const banned = new Set();          // 운영자가 이용 정지한 사람 (저장소에서 불러옴)

const b64 = s => Buffer.from(s).toString('base64url');
const sign = s => crypto.createHmac('sha256', TOKEN_SECRET).update(s).digest('base64url');
function makeToken(uid) {
  const body = b64(JSON.stringify({ u: uid, exp: Date.now() + TOKEN_DAYS * 864e5 }));
  return body + '.' + sign(body);
}
function readToken(t) {
  if (typeof t !== 'string' || t.length > 400) return null;
  const [body, sig] = t.split('.');
  if (!body || !sig) return null;
  const a = Buffer.from(sign(body)), b = Buffer.from(sig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString()); return p.exp > Date.now() && typeof p.u === 'string' ? p : null; }
  catch (e) { return null; }
}
// 청소년보호법 기준: 그해 19세가 되는 사람부터 이용 가능 (연 나이)
function adultByYear(birthDate) {
  const m = /^(\d{4})-\d{2}-\d{2}$/.exec(String(birthDate || ''));
  if (!m) return false;
  const yearKST = new Date(Date.now() + 9 * 3600e3).getUTCFullYear();
  return yearKST - Number(m[1]) >= 19;
}
async function checkIdentity(id) {
  const r = await fetch(PO_BASE + '/identity-verifications/' + encodeURIComponent(id), {
    headers: { Authorization: 'PortOne ' + PO_SECRET },
  });
  if (!r.ok) return { error: 'lookup' };
  const iv = await r.json();
  if (iv.status !== 'VERIFIED' || !iv.verifiedCustomer) return { error: 'not_verified' };
  const c = iv.verifiedCustomer;
  if (!adultByYear(c.birthDate)) return { error: 'minor' };
  const key = c.ci || c.di || '';
  if (!key) return { error: 'no_ci' };
  const uid = crypto.createHmac('sha256', TOKEN_SECRET + ':uid').update(key).digest('hex').slice(0, 32);
  return { uid };
}

// 프로필: 연령대·성별 (만 19세 이상만 이용하므로 19~24세부터)
const AGES = ['19~24세', '25~34세', '35~44세', '45세 이상'];
const GENDERS = ['남성', '여성'];
// 로봇 확인(구글 reCAPTCHA v2). 두 값을 넣으면 켜짐
const RC_SITE = process.env.RECAPTCHA_SITE_KEY || '';
const RC_SECRET = process.env.RECAPTCHA_SECRET || '';
const RC_ON = !!(RC_SITE && RC_SECRET);
async function checkCaptcha(token, ip) {
  if (typeof token !== 'string' || !token || token.length > 4000) return false;
  try {
    const r = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret: RC_SECRET, response: token, remoteip: ip || '' }),
    });
    const d = await r.json();
    return d.success === true;
  } catch (e) { return false; }
}

const TAGS = ['아무 얘기', '음악', '게임', '고민 상담', '영화·드라마', '공부·일'];
const extraBad = new Set();       // 운영자 화면에서 추가한 금지어 (저장소에 보관)
const BAD = ['씨발', '시발', 'ㅅㅂ', '병신', 'ㅂㅅ', '좆', '개새', '지랄', '섹스', '몸캠', '조건만남', '야동', '죽어'];

// sid(접속 하나) → 사용자 상태
const users = new Map();
// cid(브라우저 하나, 재접속해도 유지) → 차단한 cid 목록
const blocks = new Map();
const queue = []; // 대기 중인 sid
const AUTO_BAN_REPORTS = 3;
// 투명 모니터링(입장 화면에 명시, 동의 후 입장): 진행 중/최근 대화와 사진을 운영자가 열람
const MON_ON = process.env.MONITOR !== 'off';     // 기본 켜짐. 끄려면 MONITOR=off
const convos = new Map();            // 진행 중 pairId -> 대화 기록(사진 포함, 메모리)
const recentConvos = [];             // 끝난 대화 (메모리, 최근 200개, 사진 포함)
const photoStore = new Map();        // photoId -> { data, at } (메모리에만, 짧게 보관)
const PHOTO_KEEP = 300, PHOTO_TTL = 6 * 3600 * 1000, PHOTO_BYTES_CAP = 60 * 1024 * 1024;
let photoBytes = 0;
function sweepPhotos() {
  const now = Date.now();
  for (const [id, pp] of photoStore) if (now - pp.at > PHOTO_TTL) { photoBytes -= pp.data.length; photoStore.delete(id); }
  while ((photoStore.size > PHOTO_KEEP || photoBytes > PHOTO_BYTES_CAP) && photoStore.size) {
    const first = photoStore.keys().next().value;
    photoBytes -= photoStore.get(first).data.length; photoStore.delete(first);
  }
}
function putPhoto(data) { const id = crypto.randomBytes(8).toString('hex'); photoStore.set(id, { data, at: Date.now() }); photoBytes += data.length; sweepPhotos(); return id; }
setInterval(sweepPhotos, 10 * 60 * 1000);
function finalizeConvo(pid) {
  const cv = pid && convos.get(pid);
  if (!cv || cv.ended) return;
  cv.ended = true; cv.endedAt = Date.now();
  recentConvos.unshift(cv); if (recentConvos.length > 200) recentConvos.length = 200;
  // 텍스트 기록만 저장소에 7일 보관 (사진 원본은 메모리에만 짧게 두어 유출·장기보관 위험을 줄임)
  store.saveConvo({ id: cv.id, at: new Date(cv.at).toISOString(), a: cv.a.nick, b: cv.b.nick, tag: cv.tag,
    msgs: cv.msgs.map(m => ({ nick: m.nick, text: m.photoId ? '[사진]' : String(m.text || ''), at: m.at })) });
  setTimeout(() => convos.delete(cv.id), 60000);
}
// 사진: 서로 '사진 주고받기'를 켜고, 둘 다 몇 마디 나눈 뒤부터. 서버에 저장하지 않고 전달만 합니다.
const PHOTO_MAX = 700 * 1024;      // data URL 길이 기준 (약 500KB 사진)
const PHOTO_AFTER = 3;             // 둘 다 메시지를 이만큼 보낸 뒤부터
const PHOTO_GAP = 20 * 1000;       // 사진 사이 최소 간격
const PHOTO_PER_CHAT = 10;
function photoState(u, p) {
  if (!p || !u.pair) return 'no_partner';
  const mine = u.pair.log.filter(m => m.cid === u.cid && !m.photo).length;
  const theirs = u.pair.log.filter(m => m.cid === p.cid && !m.photo).length;
  if (mine < PHOTO_AFTER || theirs < PHOTO_AFTER) return 'too_early';
  if (!u.photoOn) return 'me_off';
  if (!p.photoOn) return 'partner_off';
  return 'ok';
}
function photoInfo(u) {
  const p = u.partner && users.get(u.partner);
  return { state: photoState(u, p), meOn: !!u.photoOn, partnerOn: !!(p && p.photoOn), after: PHOTO_AFTER };
}
store.banned().then(l => l.forEach(c => banned.add(c)));
store.words().then(l => l.forEach(w => extraBad.add(w)));
let peakDay = '', peak = 0;
const ipConns = new Map();

function clean(t) {
  t = String(t || '').replace(/[\u0000-\u001f​-‏‪-‮]/g, '').slice(0, 150).trim();
  t = t.replace(/01[016789][\s.\-]*\d{3,4}[\s.\-]*\d{4}/g, '[연락처 가림]');
  t = t.replace(/(https?:\/\/|www\.)\S+/gi, '[링크 가림]');
  t = t.replace(/(카톡|카카오톡|오픈채팅|라인|텔레|인스타)\s*(아이디|id|ID)?\s*[:：]?\s*[A-Za-z0-9_.\-]{4,}/g, '[아이디 가림]');
  for (const w of BAD) t = t.split(w).join('*'.repeat(w.length));
  for (const w of extraBad) t = t.split(w).join('*'.repeat(w.length));
  return t;
}
const okId = s => typeof s === 'string' && /^[A-Za-z0-9-]{16,64}$/.test(s);

function send(u, event, data) {
  if (u && u.res) u.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}
function isBlocked(a, b) {
  return (blocks.get(a.cid) || new Set()).has(b.cid) || (blocks.get(b.cid) || new Set()).has(a.cid);
}
function block(a, b) {
  if (!blocks.has(a.cid)) blocks.set(a.cid, new Set());
  blocks.get(a.cid).add(b.cid);
}
function unqueue(sid) {
  const i = queue.indexOf(sid);
  if (i >= 0) queue.splice(i, 1);
}

function match() {
  for (let i = 0; i < queue.length; i++) {
    const a = users.get(queue[i]);
    if (!a) { queue.splice(i--, 1); continue; }
    let best = -1;
    for (let j = i + 1; j < queue.length; j++) {
      const b = users.get(queue[j]);
      if (!b || b.cid === a.cid || isBlocked(a, b)) continue;
      if (a.last === b.cid && b.last === a.cid) continue; // 방금 대화한 상대는 건너뜀
      if (best < 0) best = j;
      if (b.tag === a.tag) { best = j; break; }        // 같은 주제를 먼저
    }
    if (best < 0) continue;
    const b = users.get(queue[best]);
    queue.splice(best, 1); queue.splice(i, 1); i--;
    const pairId = crypto.randomUUID();
    const log = [];
    a.partner = b.sid; b.partner = a.sid; a.pair = b.pair = { id: pairId, log };
    a.state = b.state = 'chat';
    a.rateFor = b.rateFor = null;
    a.photoOn = b.photoOn = false; a.photos = b.photos = 0; a.lastPhoto = b.lastPhoto = 0;
    store.count(today(), 'matches');
    if (MON_ON) convos.set(pairId, { id: pairId, a: { cid: a.cid, nick: a.nick, gender: a.gender, age: a.age }, b: { cid: b.cid, nick: b.nick, gender: b.gender, age: b.age }, tag: a.tag, at: Date.now(), msgs: [], ended: false });
    Promise.all([store.manner(a.cid), store.manner(b.cid)]).then(([ma, mb]) => {
      send(a, 'matched', { nick: b.nick, tag: b.tag, manner: mb, gender: b.gender, age: b.age });
      send(b, 'matched', { nick: a.nick, tag: a.tag, manner: ma, gender: a.gender, age: a.age });
    });
  }
}

function endChat(u, reason) {
  if (!u || !u.partner) return;
  const p = users.get(u.partner);
  u.last = p ? p.cid : null;
  const pid = u.pair && u.pair.id, talked = !!(u.pair && u.pair.log.length);
  if (MON_ON) finalizeConvo(pid);
  u.rateFor = p && talked ? { cid: p.cid, pid } : null;
  u.partner = null; u.pair = null; u.state = 'idle';
  if (p) {
    p.rateFor = talked ? { cid: u.cid, pid } : null;
    p.last = u.cid; p.partner = null; p.pair = null; p.state = 'idle';
    send(p, 'ended', { reason });
  }
}

function stats() {
  const online = users.size, waiting = queue.length;
  const d = today();
  if (d !== peakDay) { peakDay = d; peak = 0; }
  if (online > peak) { peak = online; store.setMax(d, 'peak', peak); }
  for (const u of users.values()) send(u, 'stats', { online, waiting });
}
setInterval(stats, 3000);
setInterval(() => { for (const u of users.values()) if (u.res) u.res.write(': ping\n\n'); }, 20000);

// 무료 서버가 잠들지 않도록 10분마다 자기 주소로 접속합니다 (Render에서만, KEEPALIVE=off로 끌 수 있음)
const REDIRECTING = !!process.env.REDIRECT_TO;
if (process.env.RENDER && !REDIRECTING && process.env.KEEPALIVE !== 'off') {
  setInterval(() => { fetch(SITE_URL + '/healthz').catch(() => {}); }, 10 * 60 * 1000);
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function html(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
  res.end(body);
}

function readBody(req, max = 4000) {
  return new Promise((ok, no) => {
    let s = '';
    req.on('data', c => { s += c; if (s.length > max) { no(new Error('too big')); req.destroy(); } });
    req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch (e) { no(e); } });
  });
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

// 예전 주소로 운영할 때: REDIRECT_TO에 새 주소를 넣으면 모든 접속을 새 주소로 넘깁니다
const REDIRECT_TO = (process.env.REDIRECT_TO || '').replace(/\/+$/, '');

const CSP = [
  "default-src 'self'", "base-uri 'self'", "object-src 'none'", "frame-ancestors 'none'", "form-action 'self'",
  "img-src 'self' data: blob: https:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "script-src 'self' 'unsafe-inline' https://www.google.com https://www.gstatic.com https://cdn.portone.io https://*.portone.io https://pagead2.googlesyndication.com https://partner.googleadservices.com https://tpc.googlesyndication.com https://www.googletagservices.com",
  "connect-src 'self' https://www.google.com https://*.portone.io https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net",
  "frame-src https://www.google.com https://*.portone.io https://googleads.g.doubleclick.net https://tpc.googlesyndication.com",
].join('; ');
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  // 보안 헤더 (모든 응답)
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), interest-cohort=()');
  res.setHeader('Content-Security-Policy', CSP);
  // 운영자 화면은 비밀번호가 URL에 있을 수 있으니 리퍼러를 아예 보내지 않음(키 유출 방지)
  res.setHeader('Referrer-Policy', url.pathname.startsWith('/admin') ? 'no-referrer' : 'strict-origin-when-cross-origin');
  if (REDIRECT_TO && /^https:\/\//.test(REDIRECT_TO)) {
    res.writeHead(301, { Location: REDIRECT_TO + url.pathname + url.search });
    return res.end();
  }
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
    return res.end(INDEX);
  }
  if (req.method === 'GET' && IMG[url.pathname]) {
    res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' });
    return res.end(IMG[url.pathname]);
  }
  if (req.method === 'GET' && url.pathname === '/manifest.webmanifest') {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8' });
    return res.end(MANIFEST);
  }
  if (req.method === 'GET' && url.pathname === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (req.method === 'GET' && (url.pathname === '/terms' || url.pathname === '/privacy')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
    return res.end(PAGES[url.pathname.slice(1)]);
  }
  if (req.method === 'GET' && url.pathname === '/robots.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end(ROBOTS);
  }
  if (req.method === 'GET' && url.pathname === '/sitemap.xml') {
    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
    return res.end(SITEMAP);
  }

  // 실시간 수신 통로
  if (req.method === 'GET' && url.pathname === '/events') {
    const sid = url.searchParams.get('sid');
    let cid = url.searchParams.get('cid');
    if (!okId(sid) || !okId(cid) || users.has(sid)) return json(res, 400, { error: 'bad id' });
    // 본인인증을 마친 사람은 사람 단위로 차단·이용정지가 걸리도록 인증 아이디를 씁니다
    const tok = IV_ON ? readToken(url.searchParams.get('token')) : null;
    if (tok) cid = 'v-' + tok.u;
    if ((ipConns.get(ip) || 0) >= 6) return json(res, 429, { error: 'too many' });
    ipConns.set(ip, (ipConns.get(ip) || 0) + 1);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 3000\n\n');
    const u = { sid, cid, ip, res, verified: !!tok, state: 'idle', partner: null, pair: null, nick: '', tag: TAGS[0], lastMsg: 0, last: null };
    users.set(sid, u);
    send(u, 'stats', { online: users.size, waiting: queue.length });
    store.visitor(today(), cid); store.count(today(), 'visits');
    req.on('close', () => {
      endChat(u, '상대의 연결이 끊어졌어요.');
      unqueue(sid); users.delete(sid);
      ipConns.set(ip, Math.max(0, (ipConns.get(ip) || 1) - 1));
    });
    return;
  }

  // 본인인증 설정 (브라우저에 공개해도 되는 값만)
  if (req.method === 'GET' && url.pathname === '/config') {
    const base = IV_ON ? { iv: true, storeId: PO_STORE, channelKey: PO_CHANNEL } : { iv: false };
    return json(res, 200, { ...base, recaptcha: RC_ON ? RC_SITE : '', ages: AGES, genders: GENDERS });
  }

  // 운영자: 전송된 사진 원본 보기 (메모리에 남아 있는 동안)
  if (req.method === 'GET' && url.pathname === '/admin/photo') {
    if (!admitAdmin(req, res, url, 'json')) return;
    const pp = photoStore.get(String(url.searchParams.get('id') || ''));
    if (!pp) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('사진 보관 기간이 지났어요'); }
    const mm = /^data:(image\/[a-z]+);base64,(.+)$/.exec(pp.data);
    if (!mm) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': mm[1], 'Cache-Control': 'private, no-store' });
    return res.end(Buffer.from(mm[2], 'base64'));
  }
  // 운영자: 진행 중 / 최근 대화 열람 (사진 포함)
  if (req.method === 'GET' && url.pathname === '/admin/watch') {
    if (!admitAdmin(req, res, url, 'html')) return;
    const live = [...convos.values()].filter(c => !c.ended).sort((a, b) => b.at - a.at);
    const ended = recentConvos.slice(0, 40);
    const saved = await store.convos(60);
    return html(res, 200, require('./pages').watch({ esc, live, ended, saved, k: encodeURIComponent(ADMIN_KEY), on: MON_ON, havePhoto: id => photoStore.has(id) }));
  }
  // 운영자 이용정지: /admin/ban?key=비밀번호&cid=신고목록의cid
  if (req.method === 'GET' && url.pathname === '/admin/ban') {
    if (!admitAdmin(req, res, url, 'json')) return;
    const c = String(url.searchParams.get('cid') || '').slice(0, 80);
    if (!c) return json(res, 400, { error: 'cid' });
    banned.add(c); await store.ban(c);
    for (const x of users.values()) if (x.cid === c) { endChat(x, '상대의 연결이 끊어졌어요.'); unqueue(x.sid); send(x, 'banned', {}); }
    if (url.searchParams.get('back')) { res.writeHead(303, { Location: '/admin' }); return res.end(); }
    return json(res, 200, { ok: true, banned: banned.size });
  }
  // 금지어 추가·삭제, 신고 확인 처리 (운영자 화면의 버튼이 부름)
  if (req.method === 'GET' && (url.pathname === '/admin/words' || url.pathname === '/admin/handle')) {
    if (!admitAdmin(req, res, url, 'json')) return;
    if (url.pathname === '/admin/words') {
      const add = String(url.searchParams.get('add') || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 20);
      const del = String(url.searchParams.get('del') || '').slice(0, 20);
      if (add.length >= 1) { extraBad.add(add); await store.addWord(add); }
      if (del) { extraBad.delete(del); await store.delWord(del); }
    } else {
      const id = String(url.searchParams.get('id') || '').slice(0, 40);
      if (id) await store.handle(id);
    }
    res.writeHead(303, { Location: '/admin' + (url.pathname === '/admin/words' ? '#words' : '#reports') }); return res.end();
  }
  // 백업 받기 / 복원하기
  if (url.pathname === '/admin/backup' || url.pathname === '/admin/restore') {
    if (!admitAdmin(req, res, url, 'json')) return;
    if (req.method === 'GET' && url.pathname === '/admin/backup') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="wooyeontalk-backup-${today()}.json"`, 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify(await store.exportAll()));
    }
    if (req.method === 'POST' && url.pathname === '/admin/restore') {
      let s = '';
      try {
        await new Promise((ok, no) => { req.on('data', c => { s += c; if (s.length > 5e6) { no(new Error('big')); req.destroy(); } }); req.on('end', ok); });
        const d = JSON.parse(s); const r = await store.importAll(d);
        (await store.banned()).forEach(c => banned.add(c)); (await store.words()).forEach(w => extraBad.add(w));
        return json(res, 200, { ok: true, ...r });
      } catch (e) { return json(res, 400, { error: 'bad file' }); }
    }
  }
  if (req.method === 'GET' && url.pathname === '/admin/unban') {
    if (!admitAdmin(req, res, url, 'json')) return;
    const c = String(url.searchParams.get('cid') || '').slice(0, 80);
    banned.delete(c); await store.unban(c); await store.liftTempBan(c);
    res.writeHead(303, { Location: '/admin' }); return res.end();
  }

  // 운영자 화면: /admin?key=비밀번호 (통계, 신고, 이용정지)
  if (req.method === 'GET' && url.pathname === '/admin') {
    if (!admitAdmin(req, res, url, 'html')) return;
    const days = [];
    for (let i = 0; i < 14; i++) { const d = new Date(Date.now() + 9 * 3600e3 - i * 864e5).toISOString().slice(0, 10); days.push([d, await store.day(d)]); }
    const reps = await store.reports(100), bans = await store.banned(), k = encodeURIComponent(ADMIN_KEY);
    const handled = new Set(await store.handled());
    return html(res, 200, require('./pages').admin({ esc, days, reps, bans, k, online: users.size, waiting: queue.length, storeKind: store.kind, IV_ON, ADS_ON, handled, baseWords: BAD, extraWords: [...extraBad] }));
  }

  // 운영자 신고 열람: /admin/reports?key=비밀번호
  if (req.method === 'GET' && url.pathname === '/admin/reports') {
    if (!admitAdmin(req, res, url, 'json')) return;
    const list = await store.reports(200);
    return json(res, 200, { count: list.length, reports: list });
  }

  if (req.method !== 'POST' || !url.pathname.startsWith('/api/')) return json(res, 404, { error: 'not found' });

  // 휴대폰 본인인증 결과 확인 → 30일짜리 이용권(token) 발급
  if (url.pathname === '/api/verify') {
    if (!IV_ON) return json(res, 400, { error: 'off' });
    let b; try { b = await readBody(req); } catch (e) { return json(res, 400, { error: 'bad body' }); }
    const id = String(b.identityVerificationId || '');
    if (!/^[A-Za-z0-9_-]{8,80}$/.test(id) || usedIv.has(id)) return json(res, 400, { error: 'bad id' });
    let r; try { r = await checkIdentity(id); } catch (e) { r = { error: 'lookup' }; }
    if (r.error) return json(res, r.error === 'minor' ? 403 : 400, { error: r.error });
    usedIv.add(id);
    if (banned.has('v-' + r.uid)) return json(res, 403, { error: 'banned' });
    return json(res, 200, { token: makeToken(r.uid), days: TOKEN_DAYS });
  }
  let body;
  try { body = await readBody(req, url.pathname === '/api/photo' ? PHOTO_MAX + 2000 : 4000); } catch (e) { return json(res, 400, { error: 'bad body' }); }
  const u = users.get(body.sid);
  if (!u) return json(res, 400, { error: 'no session' });
  const act = url.pathname.slice(5);

  if (act === 'join') {
    if (banned.has(u.cid)) return json(res, 403, { error: 'banned' });
    const left = await store.tempBanLeft(u.cid);
    if (left > 0) return json(res, 403, { error: 'suspended', hours: Math.ceil(left / 3600) });
    if (IV_ON ? !u.verified : body.adult !== true) return json(res, 400, { error: 'adult' });
    if (body.terms !== true) return json(res, 400, { error: 'terms' });
    // 로봇 확인: 접속마다 한 번
    if (RC_ON && !u.human) {
      if (!(await checkCaptcha(body.captcha, u.ip))) return json(res, 400, { error: 'captcha' });
      u.human = true;
    }
    // 프로필: 처음 정한 값을 30일 동안 고정
    let prof = await store.getProfile(u.cid);
    if (!prof || !AGES.includes(prof.age) || !GENDERS.includes(prof.gender)) {
      if (!AGES.includes(body.age) || !GENDERS.includes(body.gender)) return json(res, 400, { error: 'profile' });
      prof = { age: body.age, gender: body.gender, at: Date.now() };
      await store.setProfile(u.cid, prof);
    }
    u.age = prof.age; u.gender = prof.gender;
    endChat(u, '상대가 대화를 끝냈어요.');
    u.nick = clean(body.nick).slice(0, 12) || '익명';
    u.tag = TAGS.includes(body.tag) ? body.tag : TAGS[0];
    u.state = 'wait';
    unqueue(u.sid); queue.push(u.sid);
    match(); stats();
    return json(res, 200, { ok: true, profile: { age: u.age, gender: u.gender } });
  }
  if (act === 'cancel') { unqueue(u.sid); u.state = 'idle'; return json(res, 200, { ok: true }); }
  if (act === 'leave') { endChat(u, '상대가 대화를 끝냈어요.'); return json(res, 200, { ok: true }); }

  const p = u.partner && users.get(u.partner);
  if (act === 'send') {
    if (!p) return json(res, 409, { error: 'no partner' });
    const now = Date.now();
    if (now - u.lastMsg < 600) return json(res, 429, { error: 'slow' });
    u.lastMsg = now;
    const text = clean(body.text);
    if (!text) return json(res, 400, { error: 'empty' });
    // 도배 방지: 같은 말 3번 연속, 또는 1분에 30개 넘게
    u.recent = (u.recent || []).filter(t => now - t < 60000); u.recent.push(now);
    if (u.recent.length > 30) return json(res, 429, { error: 'flood' });
    if (text === u.lastText && ++u.repeat >= 2) return json(res, 429, { error: 'repeat' });
    if (text !== u.lastText) { u.lastText = text; u.repeat = 0; }
    u.pair.log.push({ from: u.nick, cid: u.cid, text, at: now });
    if (u.pair.log.length > 40) u.pair.log.shift();
    if (MON_ON) { const cv = convos.get(u.pair.id); if (cv) cv.msgs.push({ cid: u.cid, nick: u.nick, text, at: now }); }
    send(p, 'msg', { text });
    send(u, 'photo_state', photoInfo(u)); send(p, 'photo_state', photoInfo(p));
    store.count(today(), 'messages');
    return json(res, 200, { ok: true, text });
  }
  if (act === 'photo_toggle') {
    if (!p) return json(res, 409, { error: 'no partner' });
    u.photoOn = body.on === true;
    send(u, 'photo_state', photoInfo(u)); send(p, 'photo_state', photoInfo(p));
    return json(res, 200, { ok: true });
  }
  if (act === 'photo') {
    if (!p) return json(res, 409, { error: 'no partner' });
    const stt = photoState(u, p);
    if (stt !== 'ok') return json(res, 403, { error: stt });
    const now = Date.now();
    if (now - u.lastPhoto < PHOTO_GAP) return json(res, 429, { error: 'photo_slow', wait: Math.ceil((PHOTO_GAP - (now - u.lastPhoto)) / 1000) });
    if (u.photos >= PHOTO_PER_CHAT) return json(res, 429, { error: 'photo_limit' });
    const src = typeof body.data === 'string' ? body.data : '';
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(src);
    if (!m || src.length > PHOTO_MAX) return json(res, 400, { error: 'bad_photo' });
    const bin = Buffer.from(m[2], 'base64');
    const magic = { jpeg: [0xff, 0xd8, 0xff], png: [0x89, 0x50, 0x4e, 0x47], webp: [0x52, 0x49, 0x46, 0x46] }[m[1]];
    if (!magic.every((b, i) => bin[i] === b)) return json(res, 400, { error: 'bad_photo' });
    u.lastPhoto = now; u.photos++;
    // 신고 증거용으로는 사진 자체가 아니라 식별값(해시)만 남깁니다
    const hash = crypto.createHash('sha256').update(bin).digest('hex').slice(0, 16);
    u.pair.log.push({ from: u.nick, cid: u.cid, text: `[사진 ${hash}]`, photo: true, at: now });
    if (u.pair.log.length > 40) u.pair.log.shift();
    if (MON_ON) { const id = putPhoto(src); const cv = convos.get(u.pair.id); if (cv) cv.msgs.push({ cid: u.cid, nick: u.nick, photoId: id, at: now }); }
    send(p, 'photo', { src });
    store.count(today(), 'photos');
    return json(res, 200, { ok: true });
  }
  if (act === 'typing') { if (p) send(p, 'typing', { on: !!body.on }); return json(res, 200, { ok: true }); }
  if (act === 'block' || act === 'report') {
    if (!p) return json(res, 409, { error: 'no partner' });
    block(u, p);
    if (act === 'report') {
      const rep = { id: crypto.randomBytes(6).toString('hex'), at: new Date().toISOString(), reason: clean(body.reason).slice(0, 30), reporter: { nick: u.nick, cid: u.cid, ip: u.ip }, target: { nick: p.nick, cid: p.cid, ip: p.ip }, log: u.pair.log.slice(-20) };
      store.addReport(rep); store.count(today(), 'reports');
      // 24시간 안에 서로 다른 3명에게 신고받으면 24시간 자동 정지
      store.reportedBy(p.cid, u.cid).then(n => {
        if (n < AUTO_BAN_REPORTS) return;
        store.tempBan(p.cid, 86400);
        for (const x of users.values()) if (x.cid === p.cid) { endChat(x, '상대의 연결이 끊어졌어요.'); unqueue(x.sid); send(x, 'suspended', { hours: 24 }); }
      });
    }
    endChat(u, '상대가 대화를 끝냈어요.');
    u.rateFor = null;                          // 신고·차단한 쪽은 평가 화면을 띄우지 않음
    if (act === 'report') store.rate(p.cid, false); // 신고는 '별로였어요'로 함께 기록
    return json(res, 200, { ok: true });
  }
  if (act === 'rate') {
    const r = u.rateFor;
    if (!r) return json(res, 409, { error: 'nothing to rate' });
    u.rateFor = null;
    await store.rate(r.cid, body.good === true);
    return json(res, 200, { ok: true });
  }
  return json(res, 404, { error: 'unknown' });
});

server.listen(PORT, () => console.log(`우연톡 서버 실행 중: http://localhost:${PORT}`));
