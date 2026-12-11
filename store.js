// 저장소: KV_URL(Render Key Value, redis://...)이 있으면 그곳에, 없으면 서버 메모리에 저장합니다.
// 외부 패키지 없이 Redis 프로토콜을 직접 씁니다.
'use strict';
const net = require('net');
const tls = require('tls');

function encode(args) {
  let s = `*${args.length}\r\n`;
  for (const a of args) { const b = Buffer.from(String(a)); s += `$${b.length}\r\n${b}\r\n`; }
  return s;
}

// 응답 하나를 읽어 [값, 다음 위치]를 돌려줍니다. 데이터가 모자라면 null.
function parse(buf, i) {
  if (i >= buf.length) return null;
  const end = buf.indexOf('\r\n', i);
  if (end < 0) return null;
  const t = String.fromCharCode(buf[i]), line = buf.toString('utf8', i + 1, end);
  if (t === '+') return [line, end + 2];
  if (t === '-') return [new Error(line), end + 2];
  if (t === ':') return [Number(line), end + 2];
  if (t === '$') {
    const n = Number(line);
    if (n < 0) return [null, end + 2];
    if (buf.length < end + 2 + n + 2) return null;
    return [buf.toString('utf8', end + 2, end + 2 + n), end + 2 + n + 2];
  }
  if (t === '*') {
    const n = Number(line);
    if (n < 0) return [null, end + 2];
    const out = []; let j = end + 2;
    for (let k = 0; k < n; k++) { const r = parse(buf, j); if (!r) return null; out.push(r[0]); j = r[1]; }
    return [out, j];
  }
  return [new Error('bad reply'), buf.length];
}

class Redis {
  constructor(url) {
    this.url = new URL(url);
    this.queue = []; this.buf = Buffer.alloc(0); this.up = false;
    this.connect();
  }
  connect() {
    const u = this.url, opts = { host: u.hostname, port: Number(u.port || 6379) };
    const secure = u.protocol === 'rediss:';
    const sock = this.sock = secure ? tls.connect({ ...opts, servername: u.hostname }) : net.connect(opts);
    sock.setKeepAlive(true, 30000);
    sock.on(secure ? 'secureConnect' : 'connect', () => {
      this.up = true; this.buf = Buffer.alloc(0);
      const waiting = this.queue.splice(0);
      if (u.password) {
        const auth = u.username ? ['AUTH', decodeURIComponent(u.username), decodeURIComponent(u.password)] : ['AUTH', decodeURIComponent(u.password)];
        this.queue.push({ ok() {}, no(e) { console.error('store auth:', e.message); } });
        sock.write(encode(auth));
      }
      for (const q of waiting) { this.queue.push(q); sock.write(q.raw); }
    });
    sock.on('data', d => {
      this.buf = Buffer.concat([this.buf, d]);
      let r;
      while (this.queue.length && (r = parse(this.buf, 0))) {
        this.buf = this.buf.subarray(r[1]);
        const q = this.queue.shift();
        r[0] instanceof Error ? q.no(r[0]) : q.ok(r[0]);
      }
    });
    sock.on('error', e => console.error('store:', e.message));
    sock.on('close', () => {
      this.up = false;
      for (const q of this.queue.splice(0)) q.no(new Error('disconnected'));
      setTimeout(() => this.connect(), 2000);
    });
  }
  cmd(...args) {
    return new Promise((ok, no) => {
      const q = { ok, no, raw: encode(args) };
      this.queue.push(q);                     // 연결 전이면 연결되는 순간 보냅니다
      if (this.up) this.sock.write(q.raw);
      setTimeout(() => {
        if (!this.queue.includes(q)) return;
        if (this.up) this.sock.destroy();      // 응답이 멈춘 연결은 끊고 다시 연결
        else { this.queue.splice(this.queue.indexOf(q), 1); no(new Error('not connected')); }
      }, 5000);
    });
  }
}

// 메모리 저장소: Redis와 같은 모양의 명령 몇 가지만 흉내 냅니다.
class Memory {
  constructor() { this.m = new Map(); }
  async cmd(c, k, ...a) {
    const m = this.m; c = c.toUpperCase();
    if (c === 'LPUSH') { const l = m.get(k) || []; l.unshift(...a.reverse()); m.set(k, l); return l.length; }
    if (c === 'LTRIM') { const l = m.get(k) || []; m.set(k, l.slice(+a[0], +a[1] + 1)); return 'OK'; }
    if (c === 'LRANGE') { const l = m.get(k) || []; return l.slice(+a[0], +a[1] < 0 ? undefined : +a[1] + 1); }
    if (c === 'SADD') { const s = m.get(k) || new Set(); a.forEach(x => s.add(String(x))); m.set(k, s); return 1; }
    if (c === 'SREM') { const s = m.get(k) || new Set(); a.forEach(x => s.delete(String(x))); return 1; }
    if (c === 'SMEMBERS') return [...(m.get(k) || [])];
    if (c === 'HINCRBY') { const h = m.get(k) || {}; h[a[0]] = (+h[a[0]] || 0) + +a[1]; m.set(k, h); return h[a[0]]; }
    if (c === 'HSET') { const h = m.get(k) || {}; for (let i = 0; i < a.length; i += 2) h[a[i]] = String(a[i + 1]); m.set(k, h); return 1; }
    if (c === 'HGETALL') { const h = m.get(k) || {}; return Object.entries(h).flat().map(String); }
    if (c === 'PFADD') { const s = m.get(k) || new Set(); a.forEach(x => s.add(x)); m.set(k, s); return 1; }
    if (c === 'PFCOUNT') return (m.get(k) || new Set()).size;
    if (c === 'SCARD') return (m.get(k) || new Set()).size;
    if (c === 'SET') { const exI = a.findIndex(x => String(x).toUpperCase() === 'EX'); m.set(k, { v: String(a[0]), exp: exI >= 0 ? Date.now() + +a[exI + 1] * 1000 : 0 }); return 'OK'; }
    if (c === 'GET') { const v = m.get(k); if (!v) return null; if (v.exp && v.exp < Date.now()) { m.delete(k); return null; } return v.v; }
    if (c === 'TTL') { const v = m.get(k); return v && v.exp ? Math.max(0, Math.round((v.exp - Date.now()) / 1000)) : -2; }
    if (c === 'DEL') { m.delete(k); return 1; }
    if (c === 'EXPIRE') return 1;
    return null;
  }
}

function createStore(url) {
  const db = url ? new Redis(url) : new Memory();
  const run = (...a) => db.cmd(...a).catch(e => { console.error('store:', e.message); return null; });
  const hash = arr => { const o = {}; if (Array.isArray(arr)) for (let i = 0; i < arr.length; i += 2) o[arr[i]] = Number(arr[i + 1]) || 0; return o; };
  const DAY_TTL = 400 * 86400;
  return {
    kind: url ? 'kv' : 'memory',
    // 백업: 신고·이용정지·금지어·확인 표시 (통계와 매너 평가는 제외)
    async exportAll() { return { v: 1, at: new Date().toISOString(), reports: await this.reports(1000), banned: await this.banned(), words: await this.words(), handled: await this.handled() }; },
    async importAll(d) {
      const have = new Set((await this.reports(1000)).map(r => r.id || r.at));
      const add = (Array.isArray(d.reports) ? d.reports : []).filter(r => r && typeof r === 'object' && !have.has(r.id || r.at)).reverse();
      for (const r of add) await run('LPUSH', 'uy:reports', JSON.stringify(r));
      await run('LTRIM', 'uy:reports', 0, 999);
      const str = a => (Array.isArray(a) ? a : []).filter(x => typeof x === 'string' && x.length <= 80);
      for (const c of str(d.banned)) await run('SADD', 'uy:banned', c);
      for (const w of str(d.words)) await run('SADD', 'uy:words', w);
      for (const h of str(d.handled)) await run('SADD', 'uy:handled', h);
      return { reports: add.length };
    },
    // 투명 모니터링: 끝난 대화의 텍스트 기록을 보관 (사진은 메모리에만, 여기엔 [사진]으로만 남김)
    async saveConvo(rec) { await run('LPUSH', 'uy:convos', JSON.stringify(rec)); await run('LTRIM', 'uy:convos', 0, 499); run('EXPIRE', 'uy:convos', 7 * 86400); },
    async convos(n = 100) { const l = await run('LRANGE', 'uy:convos', 0, n - 1); return (l || []).map(s => { try { return JSON.parse(s); } catch (e) { return null; } }).filter(Boolean); },
    // 프로필(연령대·성별): 브라우저 식별값 기준 30일 고정
    async getProfile(cid) { const v = await run('GET', 'uy:prof:' + cid); try { return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    async setProfile(cid, p) { await run('SET', 'uy:prof:' + cid, JSON.stringify(p), 'EX', 30 * 86400); },
    async words() { return (await run('SMEMBERS', 'uy:words')) || []; },
    async addWord(w) { await run('SADD', 'uy:words', w); },
    async delWord(w) { await run('SREM', 'uy:words', w); },
    async handled() { return (await run('SMEMBERS', 'uy:handled')) || []; },
    async handle(id) { await run('SADD', 'uy:handled', id); },
    async addReport(rep) { await run('LPUSH', 'uy:reports', JSON.stringify(rep)); await run('LTRIM', 'uy:reports', 0, 999); },
    async reports(n = 200) { const l = await run('LRANGE', 'uy:reports', 0, n - 1); return (l || []).map(s => { try { return JSON.parse(s); } catch (e) { return null; } }).filter(Boolean); },
    async ban(cid) { await run('SADD', 'uy:banned', cid); },
    async unban(cid) { await run('SREM', 'uy:banned', cid); },
    async banned() { return (await run('SMEMBERS', 'uy:banned')) || []; },
    async count(day, field, by = 1) { const k = 'uy:stats:' + day; await run('HINCRBY', k, field, by); run('EXPIRE', k, DAY_TTL); },
    async setMax(day, field, v) { const k = 'uy:stats:' + day; const cur = hash(await run('HGETALL', k)); if (!(cur[field] >= v)) await run('HSET', k, field, v); },
    async visitor(day, cid) { const k = 'uy:uv:' + day; await run('PFADD', k, cid); run('EXPIRE', k, DAY_TTL); },
    async day(day) { const s = hash(await run('HGETALL', 'uy:stats:' + day)); s.visitors = Number(await run('PFCOUNT', 'uy:uv:' + day)) || 0; return s; },
    // 서로 다른 사람에게 받은 신고 수 (최근 24시간)
    async reportedBy(target, reporter) { const k = 'uy:rep:' + target; await run('SADD', k, reporter); await run('EXPIRE', k, 86400); return Number(await run('SCARD', k)) || 0; },
    async tempBan(cid, sec) { await run('SET', 'uy:tban:' + cid, '1', 'EX', sec); },
    async tempBanLeft(cid) { if (!(await run('GET', 'uy:tban:' + cid))) return 0; return Number(await run('TTL', 'uy:tban:' + cid)) || 0; },
    async liftTempBan(cid) { await run('DEL', 'uy:tban:' + cid); },
    async rate(cid, good) { const k = 'uy:manner:' + cid; await run('HINCRBY', k, good ? 'up' : 'down', 1); run('EXPIRE', k, 180 * 86400); },
    async manner(cid) { const h = hash(await run('HGETALL', 'uy:manner:' + cid)); return { up: h.up || 0, down: h.down || 0 }; },
  };
}

module.exports = { createStore };
