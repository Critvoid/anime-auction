'use strict';
/**
 * Anime Cinema Auction — realtime server.
 * Serves the static front end from ./public and runs every room over WebSocket (/ws).
 * The server is authoritative: it owns the clock, validates every bid, and tracks budgets.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const D = require('./public/data.js');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MAX_PLAYERS = 10;
const MAX_ROOMS = 300;
const BETWEEN_MS = 4500;
const FIRST_LOT_BONUS_MS = 3000;
const HOST_GRACE_MS = 30000;
const ROOM_IDLE_MS = 30 * 60 * 1000;

const DEFAULT_CFG = { unis: Object.keys(D.UNI), tiers: ['S', 'A', 'B'], count: 30, order: 'shuffle', timer: 20, extend: 8, step: 10, budget: 2500 };
const rooms = new Map();

/* ---------- helpers ---------- */
const now = () => Date.now();
const rid = () => crypto.randomBytes(8).toString('hex');
function genCode() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let n = 0; n < 50; n++) {
    let s = '';
    for (let i = 0; i < 5; i++) s += a[crypto.randomInt(a.length)];
    if (!rooms.has(s)) return s;
  }
  return null;
}
function cleanName(v) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18);
}
function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function sanitizeCfg(c, prev) {
  const out = Object.assign({}, prev);
  if (!c || typeof c !== 'object') return out;
  const int = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  if (Array.isArray(c.unis)) out.unis = c.unis.filter(u => D.UNI[u]).filter((u, i, a) => a.indexOf(u) === i);
  if (Array.isArray(c.tiers)) out.tiers = c.tiers.filter(t => D.PRICE[t]).filter((t, i, a) => a.indexOf(t) === i);
  out.count = int(c.count, 3, 200, out.count);
  out.order = c.order === 'premium' ? 'premium' : 'shuffle';
  out.timer = int(c.timer, 5, 120, out.timer);
  out.extend = int(c.extend, 0, 15, out.extend);
  out.step = int(c.step, 1, 500, out.step);
  out.budget = int(c.budget, 200, 20000, out.budget);
  return out;
}

/* ---------- room model ---------- */
function newRoom(code, hostPid) {
  return {
    code, hostId: hostPid, status: 'lobby', cfg: Object.assign({}, DEFAULT_CFG),
    order: [], lot: 0, phase: 'bidding', endsAt: 0, nextAt: 0, high: null, feed: [], result: null,
    players: new Map(), sales: {}, hostGoneAt: 0, lastActive: now(),
  };
}
const spent = (room, pid) => Object.values(room.sales).reduce((a, s) => a + (s.pid === pid ? s.price : 0), 0);
const purse = (room, pid) => room.cfg.budget - spent(room, pid);
const curChar = room => D.BY[room.order[room.lot]];
const nextMin = room => (room.high ? room.high.amount + room.cfg.step : curChar(room).base);

function publicState(room) {
  const t = now();
  const players = {};
  for (const [pid, p] of room.players) players[pid] = { name: p.name, joinedAt: p.joinedAt, roles: p.roles, online: !!p.ws };
  return {
    t: 'state', code: room.code, hostId: room.hostId, status: room.status, cfg: room.cfg, order: room.order, lot: room.lot,
    phase: room.phase, endsIn: Math.max(0, room.endsAt - t), nextIn: Math.max(0, room.nextAt - t),
    high: room.high, feed: room.feed, result: room.result, players, sales: room.sales,
  };
}
function broadcast(room) {
  room.lastActive = now();
  const msg = JSON.stringify(publicState(room));
  for (const p of room.players.values()) if (p.ws && p.ws.readyState === 1) p.ws.send(msg);
}
function send(ws, obj) { if (ws.readyState === 1) ws.send(JSON.stringify(obj)); }

/* ---------- auction engine ---------- */
function startAuction(room) {
  const cfg = room.cfg;
  let ids = shuffle(D.pool(cfg)).map(c => c.id);
  if (cfg.order === 'premium') ids.sort((a, b) => D.TIER_RANK[D.BY[a].t] - D.TIER_RANK[D.BY[b].t]);
  ids = ids.slice(0, cfg.count);
  if (!ids.length) return 'Pick at least one anime and one tier.';
  Object.assign(room, { status: 'live', order: ids, lot: 0, phase: 'bidding', endsAt: now() + cfg.timer * 1000 + FIRST_LOT_BONUS_MS, nextAt: 0, high: null, feed: [], result: null, sales: {} });
  return null;
}
function anyoneCanAfford(room) {
  const base = curChar(room).base;
  for (const pid of room.players.keys()) if (purse(room, pid) >= base) return true;
  return false;
}
function finishLot(room) {
  const hi = room.high;
  const sale = { lot: room.lot, id: room.order[room.lot], pid: hi ? hi.pid : '', name: hi ? hi.name : '', price: hi ? hi.amount : 0 };
  room.sales[room.lot] = sale;
  room.result = sale;
  room.phase = 'between';
  room.nextAt = now() + BETWEEN_MS;
}
function nextLot(room) {
  const lot = room.lot + 1;
  if (lot >= room.order.length) { room.status = 'done'; return; }
  room.lot = lot; room.phase = 'bidding'; room.high = null; room.feed = []; room.result = null;
  room.endsAt = now() + (anyoneCanAfford(room) ? room.cfg.timer * 1000 : 2200);
}
function placeBid(room, pid, amount, lot) {
  if (room.status !== 'live' || room.phase !== 'bidding') return 'Bidding is closed for this lot.';
  if (lot !== room.lot) return 'That lot has already ended.';
  const t = now();
  if (t >= room.endsAt) return 'Time is up!';
  const p = room.players.get(pid);
  if (!p) return 'You are not in this room.';
  const amt = Math.floor(Number(amount));
  if (!(amt > 0 && amt < 1e7)) return 'Invalid amount.';
  if (room.high && room.high.pid === pid) return 'You are already the highest bidder.';
  const min = nextMin(room);
  if (amt < min) return 'Someone bid first — minimum is now ₹' + min.toLocaleString('en-IN') + ' Cr.';
  if (amt > purse(room, pid)) return 'Not enough purse.';
  room.high = { pid, name: p.name, amount: amt };
  room.feed = [{ n: p.name, a: amt }, ...room.feed].slice(0, 8);
  const ext = room.cfg.extend * 1000;
  if (ext && room.endsAt - t < ext) room.endsAt = t + ext;
  return null;
}
function tickRoom(room) {
  const t = now();
  if (room.status === 'live') {
    if (room.phase === 'bidding' && t >= room.endsAt) { finishLot(room); broadcast(room); }
    else if (room.phase === 'between' && t >= room.nextAt) { nextLot(room); broadcast(room); }
  }
  // promote a new host if the host has been gone a while
  const host = room.players.get(room.hostId);
  if (!host || !host.ws) {
    if (!room.hostGoneAt) room.hostGoneAt = t;
    else if (t - room.hostGoneAt > HOST_GRACE_MS) {
      const next = [...room.players.entries()].filter(([, p]) => p.ws).sort((a, b) => a[1].joinedAt - b[1].joinedAt)[0];
      if (next) { room.hostId = next[0]; room.hostGoneAt = 0; broadcast(room); }
    }
  } else room.hostGoneAt = 0;
}
setInterval(() => {
  const t = now();
  for (const [code, room] of rooms) {
    tickRoom(room);
    const online = [...room.players.values()].some(p => p.ws);
    if (!online && t - room.lastActive > ROOM_IDLE_MS) rooms.delete(code);
  }
}, 100);

/* ---------- websocket protocol ---------- */
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }
  let p = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
    res.end(buf);
  });
});
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });

function detach(ws) {
  const room = ws.room && rooms.get(ws.room);
  if (!room) return;
  const p = room.players.get(ws.pid);
  if (p && p.ws === ws) {
    p.ws = null;
    if (room.status === 'lobby' && ws.pid !== room.hostId && ws.left) room.players.delete(ws.pid);
    broadcast(room);
  }
  ws.room = null;
}

wss.on('connection', ws => {
  ws.isAlive = true; ws.room = null; ws.pid = null; ws.tokens = 30; ws.lastTok = now();
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('close', () => detach(ws));
  ws.on('error', () => {});
  ws.on('message', raw => {
    const t = now();
    ws.tokens = Math.min(30, ws.tokens + (t - ws.lastTok) / 50); ws.lastTok = t;   // ~20 msgs/sec
    if (ws.tokens < 1) return;
    ws.tokens -= 1;
    let m; try { m = JSON.parse(raw.toString()); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;
    try { handle(ws, m); } catch (e) { console.error(e); send(ws, { t: 'err', msg: 'Server error.' }); }
  });
});

function attach(ws, room, pid) {
  const p = room.players.get(pid);
  if (p.ws && p.ws !== ws) { const old = p.ws; p.ws = null; old.room = null; try { old.close(4000, 'replaced'); } catch (e) {} }
  p.ws = ws; ws.room = room.code; ws.pid = pid; ws.left = false;
  send(ws, { t: 'joined', pid, code: room.code, name: p.name });
  broadcast(room);
}

function handle(ws, m) {
  if (m.t === 'create') {
    if (ws.room) return send(ws, { t: 'err', msg: 'Already in a room.' });
    const name = cleanName(m.name); if (!name) return send(ws, { t: 'err', msg: 'Enter your name first.' });
    if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'err', msg: 'Server is busy. Try again in a few minutes.' });
    const code = genCode(); if (!code) return send(ws, { t: 'err', msg: 'Could not create a room.' });
    const pid = rid(); const room = newRoom(code, pid); rooms.set(code, room);
    room.players.set(pid, { name, joinedAt: now(), roles: {}, ws: null });
    return attach(ws, room, pid);
  }
  if (m.t === 'join') {
    const code = String(m.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    const room = rooms.get(code);
    if (!room) return send(ws, { t: 'err', code: 'noroom', msg: 'No room with code ' + code + '. Check the code and try again.' });
    const existing = typeof m.pid === 'string' && room.players.get(m.pid);
    if (existing) return attach(ws, room, m.pid);
    const name = cleanName(m.name); if (!name) return send(ws, { t: 'err', msg: 'Enter your name first.' });
    if (room.status !== 'lobby') return send(ws, { t: 'err', msg: 'That auction has already started.' });
    if (room.players.size >= MAX_PLAYERS) return send(ws, { t: 'err', msg: 'This room is full (' + MAX_PLAYERS + ' players).' });
    const pid = rid();
    room.players.set(pid, { name, joinedAt: now(), roles: {}, ws: null });
    return attach(ws, room, pid);
  }
  const room = ws.room && rooms.get(ws.room);
  if (!room) return;
  const isHost = ws.pid === room.hostId;
  switch (m.t) {
    case 'cfg':
      if (!isHost || room.status !== 'lobby') return;
      room.cfg = sanitizeCfg(m.cfg, room.cfg); return broadcast(room);
    case 'start': {
      if (!isHost || room.status !== 'lobby') return;
      const err = startAuction(room);
      if (err) return send(ws, { t: 'err', msg: err });
      return broadcast(room);
    }
    case 'bid': {
      const err = placeBid(room, ws.pid, m.amount, m.lot);
      if (err) return send(ws, { t: 'bidres', ok: false, msg: err });
      send(ws, { t: 'bidres', ok: true });
      return broadcast(room);
    }
    case 'skip':
      if (!isHost || room.status !== 'live' || room.phase !== 'bidding') return;
      room.high = null; room.feed = []; room.endsAt = now(); return;   // next tick closes it as unsold
    case 'end':
      if (!isHost || room.status !== 'live') return;
      room.status = 'done'; return broadcast(room);
    case 'role': {
      if (room.status !== 'done') return;
      const sale = Object.values(room.sales).find(s => s.id === m.id && s.pid === ws.pid);
      if (!sale) return;
      const role = D.ROLES.includes(m.role) ? m.role : '';
      const p = room.players.get(ws.pid);
      if (role) p.roles[sale.id] = role; else delete p.roles[sale.id];
      return broadcast(room);
    }
    case 'leave': {
      ws.left = true;
      const p = room.players.get(ws.pid);
      if (room.status === 'lobby' && ws.pid !== room.hostId) room.players.delete(ws.pid);
      else if (p) p.ws = null;
      ws.room = null; broadcast(room); return;
    }
  }
}

// keep-alive (many hosts drop idle sockets after ~60s)
setInterval(() => {
  wss.clients.forEach(ws => { if (!ws.isAlive) return ws.terminate(); ws.isAlive = false; try { ws.ping(); } catch (e) {} });
}, 25000);

server.listen(PORT, '0.0.0.0', () => console.log('Anime Cinema Auction running on http://localhost:' + PORT));
module.exports = { server, rooms };
