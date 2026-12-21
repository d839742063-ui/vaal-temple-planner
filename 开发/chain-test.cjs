'use strict';
const assert=require('node:assert/strict');
const T=require('./planner.js'), id=l=>T.ids.find(i=>T.label(i)===l);
function make(goal,squares,h='',extra={}) {
 const board=Array(81).fill(null);
 board[76]={t:'R15'};
 let cells={};
 if(typeof squares==='number')cells=T.routeGuide(goal).find(c=>c.time===squares).cells;
 else if(typeof squares==='string'&&squares)for(const sq of squares.split(' ')){const [l,t]=sq.split(':');cells[id(l)]=t||T.templates[goal][id(l)]||'R15'}
 else if(typeof squares==='object') cells=squares;
 for(const [i,k] of Object.entries(cells))board[i]={t:k};
 return {goal,board,hand:h?h.split(' '):[],limit:3,blocked:[],ban:[],medals:[],sacrifices:0,...extra};
}
const open='D9 C9 F9 G9 H9 I9',med='E8 E7 E6',hfull=T.templates.hydra;
const examples=[
 make('snake','','R15 arm guard spy flesh doc'),
 make('snake','','R15 R15 arm guard spy alch'),
 make('snake','','R15 golem smith guard spy arm'),
 make('snake',open,'R15 arm guard spy flesh doc'),
 make('snake',open+' E8','R15 arm guard spy flesh doc'),
 make('snake',open+' E8 E7','arm guard spy flesh doc vault'),
 make('snake',open+' E8 E7 D7 C7 B7','R15 arm guard spy flesh doc'),
 make('snake',open+' E8 E7 D7 C7 B7','R15 golem guard spy flesh doc',{sacrifices:1}),
 make('snake',med,'smith golem smith mage corrupt smith'),
 make('snake',478,'R15 R15 R15 arm guard spy'),
 make('snake',478,'R15 R15 R15 arm guard mage',{sacrifices:1}),
 make('snake',478,'mage alch',{sacrifices:1}),
 make('hydra','','R15 R15 R15 arm guard spy'),
 make('hydra','E8 E7','R15 R15 arm guard spy alch'),
 make('hydra','E8 E7 E6 E5','arm guard spy flesh doc vault'),
 make('hydra',hfull,'arm guard spy alch mage corrupt'),
 make('hydra',hfull,'smith golem arm guard mage corrupt')
];

// Replay every prefix, including the real one-at-a-time confirmation flow.
// Keep the fixture list stable so we can compare planned hand usage.
function replay(initial,replan=false){
 const s=structuredClone(initial);
 let moves=T.solve(s).steps,placed=0;
 while(moves.length){
   const {i,k}=moves.shift(),j=s.hand.indexOf(k),v=T.build(s.board,s.limit);
   assert.ok(j>=0,'duplicate card consumption');
   assert.ok(T.allowed(s,v,k).includes(i),k+' at '+T.label(i));
   s.hand.splice(j,1);s.board[i]={t:k};placed++;
   const w=T.build(s.board,s.limit);
   assert.ok(w.reached[i]&&v.wave.every(a=>w.reached[a]),'lost access at '+T.label(i));
   for(const a of T.chains.inspect(s.goal,v,s.board).main){
     assert.ok(w.level[a]>=v.level[a]&&w.power[a]>=v.power[a],'downgraded '+T.label(a));
     assert.ok(v.adj[a].every(b=>w.adj[a].includes(b)),'lost edge at '+T.label(a));
   }
   if(w.loops>v.loops){
     assert.equal(moves.length,0);
     assert.ok(T.cutSite(s,w,s.board)>=0);
     assert.deepEqual(T.solve(s).steps,[],'must not assume sacrifice succeeded');
   }
   if(replan)moves=T.solve(s).steps;
 }
 return {s,placed,v:T.build(s.board,s.limit)};
}
const sizes=examples.map(s=>replay(s).placed);
// Check the old fixture minima per hand. Opening hands 4/5 used to spend
// two extra cards each by closing the only usable approach to I6. They
// must instead have two live routes, verified with fresh hands below.
const usage=[2,6,4,2,4,3,6,6,6,6,6,1];
usage.forEach((min,n)=>assert.ok(sizes[n]>=min,'underused hand '+n));
for(const test of [4,5]){
 for(const replan of [false,true]){
   const mid=replay(examples[test],replan);
   assert.ok(T.chains.approach(mid.v),'lost B8');
   const pair=replay({...mid.s,hand:['mage','corrupt']},replan);
   assert.equal(pair.v.t[id('I7')],'corrupt');
   const next=replay({...pair.s,sacrifices:1,hand:['R15','R15','R15','R15','mage']},replan);
   assert.equal(next.v.t[id('I6')],'mage');
   assert.equal(T.cutSite(next.s,next.v,next.s.board),id('H6'));
 }
}
assert.ok(sizes.slice(12).every(n=>n===6));
for(const test of [1,6,7,8,9,10,12,13,14,15,16]){
 const {s,placed,v}=replay(examples[test],true);
 assert.equal(placed,6,'confirm/recalculate case '+test);
 if(test===9)assert.ok(T.canMerge(v)&&!v.t[id('F1')]&&!v.loops);
 if(test===10)assert.equal(T.cutSite(s,v,s.board),id('F9'));
}
const locked=structuredClone(examples[10]);locked.board[id('F9')].lock=true;
assert.equal(replay(locked).v.t[id('F1')]||null,null);
const filler=make('snake',478,'arm guard spy flesh doc vault');
assert.ok(replay(filler).placed>=3);
const restricted=make('snake',478,'R15 R15 R15 arm guard spy',{blocked:[id('F7')],ban:['guard@'+id('E5')]});
const limited=replay(restricted).s.board;
assert.ok(!limited[id('F7')]&&limited[id('E5')]?.t!=='guard');
const detour=make('snake',open+' E8 D8:arm','R15 R15 R15 R15 R15 R15 R15 golem',{sacrifices:1});
assert.equal(T.chains.approach(T.build(detour.board)).map(T.label).join(' '),'E8 E7 E6 D6 C6 C7 B7 B8');
const corner=replay(detour);
assert.equal(corner.v.t[id('B9')],'golem');
assert.equal(T.cutSite(corner.s,corner.v,corner.s.board),id('B8'));
const first=make('snake','D9 C9 E8 E7','arm');
assert.ok(T.chains.approach(T.build(replay(first).s.board)),'preserve future B8 approach');
const main=[{i:id('D9'),k:'golem'},{i:id('C9'),k:'smith'}];
const preview=T.chains.scenario(make('snake',''),main,0);
assert.ok(preview.loss.broken.includes(id('C9')));
assert.ok(!preview.leaf);
const mid=make('snake','D9 C9 E8 E7');
const tip=T.chains.scenario(mid,[{i:id('E6'),k:'guard'}],0);
assert.ok(tip.leaf&&tip.stats.exposed.includes(id('C9'))&&!tip.loss.broken.length);
mid.board[id('C9')].lock=true;
assert.ok(!T.chains.inspect('snake',T.build(mid.board),mid.board).exposed.includes(id('C9')));
const h=make('hydra',hfull),rv=T.chains.inspect('hydra',T.build(h.board),h.board);
assert.ok(rv.risk.includes(id('H8')),'corruption room could connect nearby smiths when spent');
console.log('PASS chain prefixes, confirmation, detour, sacrifice pause, future dependencies, device risk. Usage:',sizes.join(' '));
