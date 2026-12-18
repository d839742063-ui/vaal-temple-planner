'use strict';
// Pure board simulation. No browser, screenshots or save files required.
const assert=require('node:assert/strict');
const T=require('./planner.js'),Q=require('./queen.js');
const ix=a=>a.charCodeAt(0)-65+9*(Number(a[1])-1);
const full=Object.fromEntries(Array.from({length:9},(_,r)=>['E'+(r+1),'R15']));
function state(goal,layout,hand=[],blocked=[]){
  const board=Array(81).fill(null);
  for(const [a,t] of Object.entries({E9:'R15',...layout}))if(t)board[ix(a)]={t};
  return {goal,board,hand,blocked:blocked.map(ix),ban:[],limit:3,medals:[]};
}
const view=s=>T.build(s.board,s.limit);
const rating=(s,square,card='R15',detour=null)=>Q.adjust(s,view(s),card,ix(square),detour);
const reference=Q.templates();
for(const goal of ['queen','split']){
  const ref=reference[goal];
  assert.equal(Object.values(ref).filter(t=>t==='R15').length,9);
  assert.equal(Object.values(ref).filter(t=>t==='prize').length,goal==='queen'?24:16);
  for(let n=1;n<=9;n++)assert.equal(ref[ix('E'+n)],'R15');
  for(const col of ['A','I'])for(let n=1;n<=9;n++)
    assert.equal(ref[ix(col+n)],goal==='queen'||n%2?'prize':undefined);
  for(const col of ['C','G'])for(const n of [5,6,7])assert.equal(ref[ix(col+n)],goal==='queen'?'prize':undefined);
  for(const col of ['B','H'])for(const n of [5,7,9])assert.equal(ref[ix(col+n)],goal==='split'?'prize':undefined);
  const entry=state(goal,{E8:'R15',F7:'key'});
  const early=state(goal,{E8:'R15',E7:'R15',F7:'key'});
  const both=state(goal,{...full,F7:'key'});
  assert.equal(Q.final(entry,view(entry),view(early)),false);
  assert.equal(Q.final(entry,view(entry),view(both)),true);
  assert.equal(Q.final(early,view(early),view(early)),true);
  assert.match(Q.report(entry,view(entry)).next,/暂留 E7.*同轮.*F7/);
  assert.match(Q.report(early,view(early)).next,/优先接到 E1/);
  assert.match(Q.report(both,view(both)).next,/先完成皇家谒见厅/);
  const unfinished=state(goal,{...full,E1:null});
  for(const a of ['D1','F1','D2','F2','D3','F3'])assert.equal(rating(unfinished,a),-Infinity);
  assert.ok(rating(unfinished,'D2','R15',[ix('D2')])>0);
  assert.equal(rating(unfinished,'D2','guard',[ix('D2')]),-Infinity);
  for(const a of ['D1','F1'])assert.ok(rating(both,a,'guard')>0);
  assert.equal(rating(both,'A9'),-Infinity);
  assert.ok(rating(both,'D6')<0,'没有已知秘藏时不能凭借参考位修支线');
  const pending=state(goal,{...full,C2:'key',H9:'prize'});
  assert.ok(rating(pending,'D2','guard')>0);
  assert.ok(rating(pending,'F9')<0,'尚未接钥匙时优先钥匙');
  const marked=state(goal,{...full,C6:'prize',H9:'prize'});
  const text=Q.report(marked,view(marked));
  assert.match(text.progress,/秘藏 0\/2/);
  assert.match(text.next,goal==='queen'?/沿列.*D6.*C6/:/分组.*F9.*H9/);
  assert.equal(rating(marked,'D6')>rating(marked,'F9'),goal==='queen');
  const locked=state(goal,{...full,C6:'prize',H9:'prize'},[],['D6','F9']);
  assert.doesNotMatch(Q.report(locked,view(locked)).next,/从 (D6|F9) /);
  // Exercise the full scoring integration once both video layouts are installed.
  if(T.templates.split){
    const moves=(s)=>T.solve(s).steps.map(m=>T.label(m.i));
    assert.deepEqual(moves(state(goal,{F7:'key'},['R5','R5'])),['E8']);
    assert.deepEqual(moves(state(goal,{F7:'key'},Array(8).fill('R5'))),['E8','E7','E6','E5','E4','E3','E2','E1']);
    const already=state(goal,{E8:'R15',F7:'key'},['R5']);
    assert.equal(T.alternative(already),null,'不能用强制备选绕过钥匙限制');
    assert.deepEqual(moves({...marked,hand:['R15']}),[goal==='queen'?'D6':'F9']);
    const follow={...marked,hand:['R15','R15','R15']};
    for(const m of T.solve(follow).steps){
      assert.ok(T.legal(view(follow),m.i,m.k));
      assert.notEqual(ref[m.i],'prize');
      follow.board=follow.board.slice();follow.board[m.i]={t:m.k};
    }
    assert.match(Q.report(follow,view(follow)).progress,/秘藏 2\/2/);
  }
}
// Second video, 10:14–11:30. Only actual board prizes count. No hand or
// placement candidates can be inferred from the illustrated reserve positions.
const outside=Object.fromEntries(['A','I'].flatMap(col=>Array.from({length:9},(_,r)=>[col+(r+1),'prize'])));
const moves=s=>T.solve(s).steps.map(m=>T.label(m.i));
const empty=state('queen',{});
assert.match(Q.report(empty,view(empty)).next,/75 级.*筑师.*皇家谒见厅.*女王/);
const reward=state('queen',{...full,A4:'prize',I5:'prize',A6:'arch',I7:'guard'});
reward.rewardPhase=true;
assert.match(Q.report(reward,view(reward)).progress,/外侧 2\/18/);
assert.match(Q.report(reward,view(reward)).next,/亮格.*C、G.*D、F.*A、I/);
assert.deepEqual(moves(reward),[]);
const idle=state('queen',{...full,...outside},['R15','guard','R5']);
assert.match(Q.report(idle,view(idle)).progress,/外侧 18\/18/);
assert.deepEqual(moves(idle),[]);
assert.equal(T.alternative(idle),null);
idle.board[ix('F7')]={t:'key'};
assert.match(Q.report(idle,view(idle)).next,/隔轮.*取决于/);
assert.deepEqual(moves(idle),[]);
for(const [target,entry] of [['C4','D4'],['G3','F3'],['C6','D6'],['G9','F9']]){
  const s=state('queen',{...full,...outside,[target]:'prize'},['R15','R15']);
  assert.deepEqual(moves(s),[entry]);
  assert.ok(Q.report(s,view(s)).next.includes(entry+' 接向 '+target));
}
const architect=state('queen',{...full,...outside,G3:'arch',C6:'prize'},['R15']);
assert.deepEqual(moves(architect),['F3']);
assert.match(Q.report(architect,view(architect)).next,/F3.*G3 筑师/);
const crossing=state('queen',{...full,I6:'arch'},['R15','R15','R15']);
assert.deepEqual(moves(crossing),['F6','G6','H6'],'图解虚位 G6 不应截断实际筑师路线');
const detour=state('queen',{...full,H6:'prize'},Array(3).fill('R15'),['G6']);
for(const {i,k} of T.solve(detour).steps){
  assert.notEqual(i,ix('G6'));
  assert.ok(T.allowed(detour,view(detour),k).includes(i));
  detour.board[i]={t:k};
}
assert.ok(view(detour).reached[ix('H6')]);
const separate=state('split',{...full,...outside});
assert.doesNotMatch(Q.report(separate,view(separate)).progress,/外侧/);
console.log('PASS queen layouts, key timing, visible prizes, outer reserves, direct and detour routes');
