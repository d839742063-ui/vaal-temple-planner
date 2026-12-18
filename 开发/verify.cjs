'use strict';
// Run with node verify.cjs. No browser, network, or save files are needed.
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const P = require('./planner.js');
const startTime = performance.now();
const seed = 0xA721210;
let randomState = seed;
function pick(items) {
  randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
  return items[Math.floor(randomState * items.length / 2 ** 32)];
}
const modes = ['forge', 'queen', 'snake','split','hydra'];
const roads = [3, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15].map(n => 'R' + n);
const index = square => square.charCodeAt(0) - 65 + 9 * (Number(square[1]) - 1);
const indices = Array.from({length: 81}, (_, i) => i);
const stats = { tests: 0, plans: 0, checked: 0, steps: 0, random: 0 };
const failed = [];
function test(name, fn) {
  try {
    fn();
    stats.tests++;
  } catch (e) {
    failed.push(name);
    console.error('失败', name, '\n' + e.stack);
  }
}
function state(goal, layout, hand = [], extra = {}) {
  const board = Array(81).fill(null);
  for (const [square, cell] of Object.entries(layout)) {
    assert.match(square, /^[A-I][1-9]$/);
    board[index(square)] = typeof cell === 'string' ? { t: cell } : { ...cell };
  }
  return { goal, board, hand: [...hand], limit: 3, blocked: [], ban: [], ...extra };
}
function view(layout, limit = 3) {
  return P.build(state('forge', layout).board, limit);
}
function freeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.values(o).forEach(freeze);
    Object.freeze(o);
  }
  return o;
}
// Compute neighbours directly. Do not reuse planner.dirs for direction checks.
function neighbours(i) {
  return [i >= 9 ? i - 9 : -1, i % 9 < 8 ? i + 1 : -1,
          i < 72 ? i + 9 : -1, i % 9 > 0 ? i - 1 : -1];
}
function roadFits(v, i, card) {
  const bits = Number(card.slice(1));
  if (i === index('E9')) return !!(bits & 4);
  return neighbours(i).some((j, dir) =>
    j >= 0 && (bits & (1 << dir)) && v.reached[j] && /^R\d+$/.test(v.t[j]));
}
// Verify connectivity and cycle count independently using the returned edge set.
function checkGraph(v) {
  const seen = new Set(v.t[76] ? [76] : []);
  let edgeCount = 0;
  for (const i of seen) {
    for (const j of v.adj[i]) {
      assert.ok(neighbours(i).includes(j), '非法跨行或对角相连');
      assert.ok(v.adj[j].includes(i), '相邻关系必须双向');
      seen.add(j);
      if (i < j) edgeCount++;
    }
  }
  assert.deepEqual([...seen].sort((a,b) => a-b), indices.filter(i => v.reached[i]));
  assert.equal(v.loops, seen.size ? edgeCount - seen.size + 1 : 0);
  assert.equal(v.queen, seen.has(index('E1')));
}
// Reapply every move on a separate board. A repeated card consumes one copy.
function replay(s, steps) {
  const board = s.board.slice(), hand = s.hand.slice();
  let v = P.build(board, s.limit);
  checkGraph(v);
  for (const {i, k} of steps) {
    const here = k + '@' + P.label(i);
    const at = hand.indexOf(k);
    assert.ok(at >= 0, '重复消耗或凭空生成手牌 ' + here);
    assert.ok(Number.isInteger(i) && i >= 0 && i < 81 && !board[i], '覆盖已有格 ' + here);
    assert.ok(!s.blocked.includes(i), '占用保留格 ' + here);
    assert.ok(!s.ban.includes(k + '@' + i), '使用已排除的组合 ' + here);
    assert.ok(P.legal(v, i, k) && P.allowed(s, v, k).includes(i), '不能按顺序放置 ' + here);
    if (P.road(k)) assert.ok(roadFits(v, i, k), '道路方向不通 ' + here);
    if (k === 'sac') assert.ok(!v.t.includes('sac'), '重复献祭室');
    hand.splice(at, 1);
    board[i] = {t: k};
    const w = P.build(board, s.limit);
    checkGraph(w);
    assert.ok(w.reached[i], '新放房间不可达 ' + here);
    assert.ok(v.wave.every(j => w.reached[j]), '转换后切断旧路 ' + here);
    if (s.goal === 'snake') assert.ok(w.loops <= v.loops, '蛇形新增环路 ' + here);
    for (const j of w.occupied) assert.ok(w.level[j] >= 1 && w.level[j] <= s.limit);
    v = w;
  }
  assert.equal(hand.length, s.hand.length - steps.length);
  return { board, hand, v };
}
function plan(s, repeat = false) {
  const before = JSON.stringify(s);
  freeze(s);
  const result = P.solve(s);
  assert.ok(Array.isArray(result.steps) && result.steps.length <= s.hand.length);
  assert.ok(Number.isInteger(result.checked) && result.checked >= result.steps.length);
  if (repeat) assert.deepEqual(P.solve(JSON.parse(before)).steps, result.steps, '同盘同手应可复现');
  const after = replay(s, result.steps);
  assert.equal(JSON.stringify(s), before, '模拟改变了原盘或手牌，无法安全撤销');
  stats.plans++;
  stats.checked += result.checked;
  stats.steps += result.steps.length;
  return { ...after, steps: result.steps };
}

test('坐标、边界和道路的四个方向', () => {
  assert.equal(P.start, 76);
  assert.equal(P.end, 4);
  for (const i of indices) {
    assert.equal(index(P.label(i)), i);
    assert.deepEqual(P.dirs[i], neighbours(i));
  }
  const empty = view({}), entry = view({ E9: 'R15' });
  for (const k of roads) {
    assert.equal(P.legal(empty, 76, k), roadFits(empty, 76, k));
    for (const i of indices) {
      assert.equal(P.legal(entry, i, k), !entry.t[i] && roadFits(entry, i, k), k + '@' + P.label(i));
    }
  }
  const middle = view({ E9: 'R5', E8: 'R5', D8: 'R10', D7: 'R5' });
  assert.ok(P.legal(middle, index('D9'), 'R3'));
  assert.ok(!P.legal(middle, index('D9'), 'R12'));
  assert.ok(!P.legal(middle, -1, 'guard'));
  assert.ok(!P.legal(middle, 81, 'guard'));
  assert.ok(!P.legal(middle, 1.5, 'guard'));
  assert.ok(!P.legal(view({E9:'R5', F9:'smith'}), index('G9'), 'R15'));
});
test('无手牌、空盘方向不合、满盘、断开的孤岛', () => {
  for (const g of modes) {
    assert.deepEqual(plan(state(g, {}, [])).steps, []);
    assert.deepEqual(plan(state(g, {}, ['R10', 'R3'])).steps, []);
    const board = indices.map(() => ({t: 'R15'}));
    assert.deepEqual(plan(state(g, {}, ['R15', 'vault'], {board})).steps, []);
  }
  const v = view({ E9: 'R15', A2: 'R15' });
  assert.ok(!P.legal(v, index('A3'), 'R15') && !P.legal(v, index('A3'), 'smith'));
});
test('保留格、单卡禁放和重复卡数量', () => {
  const s = state('queen', {E9: 'R15'}, ['R5','R5','R5','R15'], {
    blocked: [index('E6')], ban: ['R5@' + index('E8')]
  });
  const r = plan(s, true);
  assert.equal(r.board[index('E8')].t, 'R15');
  assert.equal(r.board[index('E7')].t, 'R5');
  assert.equal(r.board[index('E6')], null);
  assert.equal(r.hand.filter(k => k === 'R5').length, 2);
});
test('铁匠起盘先铺路，后接铁匠、魔像、供电', () => {
  const r = plan(state('forge', {}, ['golem','smith','power','R15']), true);
  assert.deepEqual(r.steps[0], {i: index('E9'), k: 'R15'});
  assert.equal(r.steps.length, 4);
  const smith = r.v.t.indexOf('smith');
  assert.ok(r.steps.findIndex(m => m.k === 'smith') < r.steps.findIndex(m => m.k === 'golem'));
  assert.equal(r.v.power[smith], 1);
  assert.equal(r.v.level[smith], 3);
});
test('女王主路、建筑师和皇家谒见厅', () => {
  const a = plan(state('queen', {E9:'R15', E8:'R15', D7:'arch'}, ['R5']));
  assert.ok(a.v.reached[index('D7')]);
  assert.ok(!a.v.queen);
  const spine = Object.fromEntries([2,3,4,5,6,7,8,9].map(n => ['E' + n, 'R15']));
  const b = plan(state('queen', {...spine,C2:'key'}, ['R15','R15']), true);
  assert.ok(b.v.queen && b.v.reached[b.v.key]);
  assert.equal(b.steps.length, 2);
  const c = plan(state('queen', {...spine,C2:'key'}, ['R5']));
  assert.ok(c.v.queen && !c.v.reached[c.v.key], '连到 E1 不等于已完成皇家谒见厅');
  const d = plan(state('queen', {...spine,C2:'key'}, ['arm','mage']));
  assert.ok(d.v.queen && d.v.reached[d.v.key], '普通房也能补齐最后一格');
  for (const t of ['key', 'prize', 'arch']) {
    const v = view({ E9: 'R15', D9: 'smith', C9: t });
    assert.ok(v.reached[index('C9')]);
    assert.ok(!P.legal(v, index('B9'), 'R15'), '不能从特殊房单独延伸通路');
  }
});
test('蛇形沿边并按依赖关系延伸，唯一落点成环时停手', () => {
  const edge = plan(state('snake', {E9:'R15', D9:'guard', C9:'cmd'}, ['arm','guard']), true);
  assert.equal(edge.board[index('B9')]?.t, 'guard');
  assert.equal(edge.board[index('A9')]?.t, 'arm');
  const layout = {E9:'R15', D9:'R15', E8:'R15'};
  const s = state('snake', layout, ['R15'], { blocked: indices.filter(i => i !== index('D8')) });
  assert.deepEqual(P.allowed(s, view(layout), 'R15'), [index('D8')]);
  assert.equal(view({...layout,D8:'R15'}).loops, 1);
  assert.equal(plan(s).steps.length, 0);
  const prior = plan(state('snake', {...layout, D8:'R15'}, ['guard','arm']));
  assert.ok(prior.steps.length > 0, '原盘有环时仍能继续推荐');
  assert.equal(prior.v.loops, 1);
});
test('房间转换不能切断已连通的上游', () => {
  const layout = {E9:'R15', D9:'arm', C9:'guard'};
  assert.ok(view(layout).reached[index('C9')]);
  assert.ok(!view({...layout, B9:'flesh'}).reached[index('C9')]);
  const blocked = indices.filter(i => i !== index('B9'));
  const r = plan(state('snake', layout, ['flesh'], {blocked}));
  assert.deepEqual(r.steps, []);
});
test('腐化之室已有奇术师时，第二间需另有接入点', () => {
  const layout = {E9:'R15', D9:'corrupt', C9:'mage'};
  assert.ok(!P.legal(view(layout), index('D8'), 'mage'));
  assert.ok(P.legal(view({...layout,E8:'R15'}), index('D8'), 'mage'));
});
test('房间转换、独占、相邻升级与上限', () => {
  const g = view({ E9:'R15', D9:'guard', C9:'cmd', B9:'guard', C8:'guard' });
  assert.equal(g.level[index('C9')], 3);
  assert.ok(!P.legal(g, index('D8'), 'spy'));
  const l = view({ E9:'R15', D9:'guard', C9:'spy', D8:'arm' });
  assert.equal(l.t[index('D9')], 'legion');
  assert.equal(l.level[index('D9')], 3);
  assert.equal(view({E9:'R15', D9:'guard', C9:'flesh'}).t[index('D9')], 'asc');
  const m = view({E9:'R15',D9:{t:'sac',lv:3},C9:'mage',D8:'corrupt',C8:'mage'});
  assert.ok(!P.legal(m, index('F9'), 'sac'));
  assert.equal(m.level[index('C9')], 3);
  assert.equal(m.level[index('D8')], 3);
  const f = {E9:'R15', D9:'power', F9:{t:'smith', plus:true}, G9:'golem'};
  assert.equal(view(f, 3).level[index('F9')], 3);
  assert.equal(view(f, 4).level[index('F9')], 4);
});
test('供电距离、出口、多路径去重、两个电源和阻断', () => {
  const direct = view({ E9:'R5' });
  assert.ok(!P.legal(direct, index('D9'), 'power'));
  assert.ok(P.legal(direct, index('E8'), 'power'));
  const line = { D9:'power',E9:'R15',E8:'R15',E7:'R15',D8:'smith',F8:'smith',E6:'smith' };
  const v = view(line);
  assert.equal(v.power[index('F8')], 1);
  assert.equal(v.power[index('E6')], 0);
  assert.equal(view({...line, C9:'mage'}).power[index('E6')], 1);
  assert.equal(view({...line, E8:'guard'}).power[index('F8')], 0);
  assert.equal(view({E9:'R15',E8:'R15',D9:'power',D8:'R15',F8:'golem'}).power[index('F8')], 1);
  const two = view({E9:'R15', E8:'R15', D9:'power', F9:'power', E7:'golem'});
  assert.equal(two.power[index('E7')], 2);
  assert.equal(two.level[index('E7')], 3);
});
test('额外手牌、逐步确认、撤销并重算', () => {
  const s = state('forge', {E9:'R15', D9:'power', F9:'smith'},
    ['R15','R5','R5','smith','golem','power','mage','arm']);
  const original = JSON.stringify(s);
  const a = plan(s);
  assert.ok(a.steps.length >= 2);
  const first = replay(s, [a.steps[0]]);
  const b = plan({...s, board:first.board, hand:first.hand});
  assert.ok(b.steps.length > 0);
  assert.equal(first.hand.length, 7);
  assert.equal(JSON.stringify(s), original);
  assert.deepEqual(plan(s).steps, a.steps);
});

test('中路 E8 已占用时可以从侧面绕到 E7', () => {
  for(const g of ['forge','queen']) {
    const r=plan(state(g, {E9:'R15', E8:'guard'}, ['R15','R5','R5','R15']));
    assert.equal(r.v.reached[index('E7')],1);
    assert.equal(r.v.t[index('E8')],'guard');
    assert.equal(r.steps.length,4);
  }
});
test('铁匠示例一手可落六张，接通魔像与发电机', () => {
  const r=plan(state('forge',{E9:'R15',F3:'arch'}, ['R15','power','smith','golem','smith','arm']));
  assert.equal(r.steps.length,6);
  assert.equal(r.v.level[index('D9')],3);
  assert.equal(r.v.level[index('B9')],2);
  assert.equal(r.v.t[index('C9')],'golem');
  assert.equal(r.v.t[index('F8')],'power');
  assert.equal(r.v.t[index('A9')],'arm');
});

// Reuse each generated position for all five layouts. The following turn starts
// from one played board, so sparse starts and midgame branches are both covered.
for (let run = 1; run <= 6; run++) {
  let board = state('queen', {E9:'R15', E8:pick(roads.filter(k => P.mask(k) & 4)),
    B3:'arch', H2:run % 2 ? 'key' : 'prize'}).board;
  for (let turn = 1; turn <= 3; turn++) {
    const hand = [pick(roads), pick(roads), pick(P.types), pick(P.types), pick(P.types), pick(P.types)];
    const frontier = P.build(board).front;
    const blocked = frontier.length ? [pick(frontier)] : [];
    const ban = frontier.length ? [pick(hand) + '@' + pick(frontier)] : [];
    const limit = pick([3,4]);
    const chosen = pick(modes);
    const snapshot = board;
    for (const goal of modes) {
      test('固定种子 ' + run + '/' + turn + ' ' + goal + ' ' + hand.join(','), () => {
        const r = plan(state(goal, {}, hand, {board: snapshot, blocked, ban, limit}));
        if (goal === chosen) board = r.board;
        stats.random++;
      });
    }
  }
}
const sec = ((performance.now() - startTime)/1000).toFixed(2);
console.log('种子 0x' + seed.toString(16), '通过', stats.tests, '失败', failed.length,
  '共', stats.plans, '次规划，含', stats.random, '次随机组合，检查', stats.checked,
  '个候选，逐步回放', stats.steps, '张牌，用时', sec, '秒');
if (failed.length) process.exitCode = 1;
