'use strict';
// Run with node video-plan-test.cjs. Replays the public guide diagrams as
// board fixtures. Every move must come from the current hand, never the guide.
const assert=require('node:assert/strict');
const T=require('./planner.js');
const at=a=>a.charCodeAt(0)-65+9*(Number(a[1])-1);
const names=list=>list.split(' ').map(at);
const view=s=>T.build(s.board,s.limit);
function chapter(goal,seconds){
  const item=T.routeGuide(goal).find(c=>c.time===seconds);
  assert.ok(item,goal+' missing video chapter at '+seconds+'s');
  return item;
}
function state(goal,cells={},extra={}){
  const board=Array(81).fill(null);
  board[T.start]={t:'R15'};
  for(const [i,k] of Object.entries(cells)){
    assert.ok(T.road(k)||T.types.includes(k)||T.special.includes(k),'illustration marker on a live board '+k);
    board[i]={t:k};
  }
  return {goal,board,hand:[],limit:3,blocked:[],ban:[],medals:[],sacrifices:0,...extra};
}
function deal(s,cards){
  s.hand=cards.split(' ');
  const snapshot=structuredClone(s),steps=T.solve(s).steps;
  assert.deepEqual(s,snapshot,'solver edited saved progress');
  let v=view(s);
  for(const [n,{i,k}] of steps.entries()){
    const name=T.label(i)+' '+k;
    assert.ok(!s.board[i]&&T.allowed(s,v,k).includes(i),'invalid placement '+name);
    const index=s.hand.indexOf(k);
    assert.ok(index>=0,'card unavailable '+name);
    s.hand.splice(index,1);
    s.board[i]={t:k};
    const w=view(s);
    assert.ok(w.reached[i]&&v.wave.every(j=>w.reached[j]),'broken connection at '+name);
    if(s.goal==='snake'&&w.loops>v.loops){
      assert.equal(n,steps.length-1,'the closing tile must end this plan');
      assert.ok(T.cutSite(s,w,s.board)>=0,'loop with no verified cut');
    }
    v=w;
  }
  return steps.map(m=>T.label(m.i));
}
function cut(s,where){
  const v=view(s),i=at(where);
  assert.equal(v.loops,1);
  assert.equal(T.cutSite(s,v,s.board),i);
  s.hand=['alch','arm','guard','R15'];
  assert.deepEqual(T.solve(s).steps,[],'pause for actual removal');
  assert.equal(T.alternative(s),null,'a fallback must also wait');
  s.board[i]=null;
  const after=view(s);
  assert.equal(after.loops,0);
  for(const j of v.wave.filter(j=>j!==i)){
    assert.ok(after.reached[j]&&v.t[j]===after.t[j]&&after.level[j]>=v.level[j]&&after.power[j]>=v.power[j],
      'unsafe removal at '+where+' affects '+T.label(j));
  }
  s.sacrifices--;
  s.board[v.t.indexOf('sac')].lv++;
}
// Use timestamps, since chapters can be inserted between the two diagrams.
for(const goal of ['queen','split','forge','snake','hydra']){
  const chapters=T.routeGuide(goal);
  assert.ok(chapters.length);
  for(const c of chapters){
    assert.ok(c.title&&c.body&&c.focus.length&&c.voice&&c.bvid&&c.voiceTime>=0);
    assert.ok(c.focus.every(i=>T.ids.includes(i)&&c.cells[i]),'invalid focus at '+c.time);
    assert.ok(Object.values(c.cells).every(Boolean),'undefined tile at '+c.time);
  }
}
for(const goal of ['queen','split']){
  const ref=T.templates[goal];
  const actual=Object.keys(ref).filter(i=>ref[i]==='prize').map(Number);
  assert.equal(actual.length,goal==='queen'?24:16);
  const diagram=chapter(goal,goal==='queen'?120:158);
  assert.ok(actual.every(i=>diagram.cells[i]==='prize'));
  const short=state(goal,{[at('F7')]:'key'});
  assert.deepEqual(deal(short,'R5 R5'),['E8']);
  const long=state(goal,{[at('F7')]:'key'});
  assert.equal(deal(long,'R5 R5 R5 R5 R5 R5 R5 R5').length,8);
  assert.ok(view(long).queen&&view(long).reached[at('F7')]);
  assert.equal(view(long).occupied.length,10,'guide rewards must not become rooms');
  long.board[at('C6')]={t:'prize'};long.board[at('H9')]={t:'prize'};
  assert.deepEqual(deal(long,'R15'),[goal==='queen'?'D6':'F9']);
}
console.log('PASS queen and split layouts, same-hand key and distinct reward routes');

// Only hand contents are supplied. The solver must choose the generator side
// from the actual E8 path, then reproduce both full clusters over six deals.
for(const path of ['R15','R12']){
  const s=state('forge');
  const mirror=i=>path==='R12'?T.pos(8-T.x(i),T.y(i)):i;
  for(const h of [
    'R5 R5 R5 R5 R5 '+path,'smith golem smith arm guard smith',
    'golem smith arm guard smith golem','smith arm guard power mage alch',
    'smith golem smith arm guard smith','golem smith arm guard'
  ]){
    deal(s,h);
    assert.deepEqual(s.hand,[]);
  }
  const v=view(s);
  assert.equal(v.wave.length,35);
  assert.equal(v.loops,0);
  assert.equal(v.t[at('E8')],path);
  assert.equal(v.t[mirror(at('F8'))],'power');
  for(const [i,k] of Object.entries(T.templates.forge)){
    const j=mirror(+i);
    assert.ok(T.road(k)?T.road(v.raw[j]):v.raw[j]===k,'wrong workshop at '+T.label(j));
  }
  for(const i of names('D7 D8 D9 F7 F9').map(mirror)){
    assert.equal(v.t[i],'smith');
    assert.ok(v.power[i]&&v.level[i]===3);
  }
  assert.match(T.report(s,v).progress,/5\/5/);
}
console.log('PASS 35 connected forge tiles and five powered smiths in both orientations');

// B9 cannot attach to C9 by itself. Finish a temporary branch via B8 first.
const start=Object.fromEntries(names('E9 F9 G9 H9 I9 D9 C9').map(i=>[i,T.templates.snake[i]]));
const left=state('snake',start,{sacrifices:1});
left.board[at('I9')].lv=1;
assert.equal(T.legal(view(left),at('B9'),'golem'),false);
const branch='R15 R15 R15 R15 R15 R15 golem';
const noSword=state('snake',start);
assert.ok(!deal(noSword,branch).some(a=>a==='B9'||a==='A8'));
assert.equal(view(noSword).loops,0);
assert.deepEqual(deal(left,branch),['E8','E7','D7','C7','B7','B8','B9']);
cut(left,'B8');
assert.deepEqual(deal(left,'smith'),['A9']);
console.log('PASS temporary path to B9, pause, safe B8 removal and A9 continuation');

const open=chapter('snake',478).cells,closed=chapter('snake',518).cells;
assert.equal(open[at('F1')],undefined);
assert.equal(closed[at('F1')],'mage');
assert.equal(chapter('snake',527).cells[at('F9')],'cut');
function outer(cells=open){
  const s=state('snake',cells,{hand:['mage'],sacrifices:1});
  s.board[at('I9')].lv=1;
  return s;
}
const hazards={
  noSword:s=>s.sacrifices=0,
  protected:s=>s.board[at('F9')].lock=true,
  modified:s=>s.board[at('F9')].plus=true,
  missingChamber:s=>s.board[at('I9')]=null,
  maxTier:s=>s.board[at('I9')].lv=s.limit,
  maxTierIV:s=>s.board[at('I9')].lv=s.limit=4,
  uncertain:s=>s.sacReview=true,
  pendingRedraw:s=>s.redraw=true,
  extraLink:s=>s.board[at('F8')]={t:'R15'}
};
for(const [name,change] of Object.entries(hazards)){
  const before=outer(),after=outer(closed);
  change(before);change(after);
  assert.ok(!T.solve(before).steps.some(m=>m.i===at('F1')),name+' allowed an unsafe merge');
  assert.notEqual(T.alternative(before)?.i,at('F1'),name+' unsafe fallback');
  assert.equal(T.cutSite(after,view(after),after.board),-1,name+' allowed an unsafe cut');
}
for(const extra of [{hand:[]},{blocked:[at('F1')]},{ban:['mage@'+at('F1')]}]){
  const s=Object.assign(outer(),extra);
  assert.ok(!T.solve(s).steps.some(m=>m.i===at('F1')));
  assert.notEqual(T.alternative(s)?.i,at('F1'));
}
const live=outer();
assert.deepEqual(deal(live,'mage'),['F1']);
assert.ok(T.joined(view(live)));
cut(live,'F9');
assert.equal(T.template('snake',view(live))[at('F9')],undefined);
assert.ok(!deal(live,'R15').includes('F9'),'do not refill the removed bridge');
console.log('PASS F1 merge safeguards, pause and F9 removal');

// Resume exactly from the post-cut diagram, without the optional buffer card.
const inner=outer(closed);
cut(inner,'F9');
for(const i of names('G8 G7 H7 H6 H5 H4 H3 H2 G2 F2 E2 D2 C2 B2')){
  const substitute=i===at('F2')||i===at('B2');
  if(substitute)assert.equal(T.legal(view(inner),i,'cmd'),false);
  const k=substitute?'arm':T.templates.snake[i];
  assert.deepEqual(deal(inner,k),[T.label(i)]);
  assert.equal(view(inner).loops,0);
}
assert.equal(view(inner).wave.length,45);
assert.match(T.report(inner,view(inner)).progress,/14\/14/);
console.log('PASS 14 inner placements from G8 to B2 with two armoury substitutions');

const heads=state('hydra',T.templates.hydra,{limit:4});
const hv=view(heads),stats=T.hydra.inspect(hv);
assert.equal(hv.loops,0);assert.equal(hv.wave.length,32);
assert.equal(stats.powered,5);assert.equal(stats.smiths,10);
assert.deepEqual(stats.tails.map(t=>t.tail.length),[3,3,1,1,1,2]);
const replace=structuredClone(heads);
replace.board[at('A9')]=null;replace.board[at('A8')]=null;replace.board[at('A7')]=null;
assert.equal(T.report(replace,view(replace)).buffers[0].n,0);
assert.deepEqual(deal(replace,'arm'),['A9']);
const shortHeads=deal(heads,'guard alch');
assert.equal(view(heads).loops,0);assert.equal(shortHeads.length,2);
assert.equal(T.hydra.inspect(view(heads)).tails.filter(t=>t.tail.length>1).length,5);
const over=state('hydra',T.templates.hydra,{limit:4});
for(const i of names('D9 D8 D7 F9 F7'))over.board[i].plus=true;
assert.equal(T.hydra.inspect(view(over)).tier4,5);
const emptyHydra=state('hydra',{});
for(const cards of ['R15 R15 R15 R15 power sac','smith golem smith arm smith golem','smith arm smith golem smith arm','smith golem smith arm smith golem','smith arm']){
  deal(emptyHydra,cards);assert.equal(view(emptyHydra).loops,0);
}
assert.equal(T.hydra.inspect(view(emptyHydra)).powered,5);
assert.equal(T.hydra.inspect(view(emptyHydra)).smiths,10);
console.log('PASS six hydra heads, weakest tail rebuild, distinct buffers, five powered smiths and tier cap');
