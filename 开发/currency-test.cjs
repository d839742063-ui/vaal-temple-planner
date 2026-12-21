'use strict';
// Regression fixtures for the currency snake. Each round gets a new hand.
// Run without screenshots or a desktop bridge using node currency-test.cjs.
const assert=require('node:assert/strict'),T=require('./planner.js');
const at=name=>name.charCodeAt(0)-65+9*(Number(name[1])-1);
const view=s=>T.build(s.board,s.limit);
const opening='D9 C9 F9 G9 H9 I9 E8 E7';
function setup(layout){
 const board=Array(81).fill(null);
 for(const square of ('E9 '+layout).split(' ')){
   const [name,type]=square.split(':');
   const i=at(name);
   assert.ok(!board[i],name+' appears twice');
   board[i]={t:type||T.templates.snake[i]||'R15'};
 }
 const s={goal:'snake',board,hand:[],medals:[],sacrifices:0,limit:3,blocked:[],ban:[]};
 const v=view(s);
 assert.equal(v.loops,0);
 assert.equal(v.wave.length,v.occupied.length);
 return s;
}
function play(s,hand,swords,confirm){
 s.hand=hand.split(' ');s.sacrifices=swords;
 const snapshot=structuredClone(s),played=[];
 let steps=T.solve(s).steps;
 assert.deepEqual(s,snapshot,'planning mutated live state');
 while(steps.length){
   const {i,k,medalSlot}=steps.shift(),name=T.label(i),v=view(s);
   assert.equal(medalSlot,undefined);
   assert.ok(T.allowed(s,v,k).includes(i),'illegal '+k+' at '+name);
   const n=s.hand.indexOf(k);
   assert.ok(n>=0,'card already used or unavailable '+k);
   s.hand.splice(n,1);s.board[i]={t:k};played.push(name);
   const w=view(s);
   assert.ok(w.reached[i]&&v.wave.every(j=>w.reached[j]),'lost connectivity at '+name);
   for(const j of T.chains.inspect('snake',v,s.board).main){
     assert.ok(w.power[j]>=v.power[j]&&w.level[j]>=v.level[j],'downgraded '+T.label(j));
     assert.ok(v.adj[j].every(a=>w.adj[j].includes(a)),'lost edge at '+T.label(j));
   }
   if(w.loops>v.loops){
     assert.equal(steps.length,0,'must stop at a temporary loop');
     assert.ok(T.cutSite(s,w,s.board)>=0,'no safe cut after '+name);
   }
   if(confirm)steps=T.solve(s).steps;
 }
 assert.equal(played.length+s.hand.length,snapshot.hand.length);
 return played;
}
function verifyCut(s,name){
 const i=at(name),v=view(s);
 assert.equal(v.loops,1);
 assert.equal(T.cutSite(s,v,s.board),i,'expected cut at '+name);
 const probe={...s,hand:['arm','R15']};
 assert.deepEqual(T.solve(probe).steps,[],'pause until the cut is confirmed');
 assert.equal(T.alternative(probe),null);
 s.board[i]=null;
 const w=view(s);
 assert.equal(w.loops,0);
 for(const j of v.wave)if(j!==i){
   assert.ok(w.reached[j]&&w.t[j]===v.t[j]&&w.level[j]>=v.level[j]&&w.power[j]>=v.power[j],
     'unsafe cut '+name+' affected '+T.label(j));
 }
 s.sacrifices--;
 s.board[at('I9')].lv=w.level[at('I9')]+1;
}
const spare='arm guard spy flesh doc vault';
for(const confirm of [false,true]){
 for(const started of [false,true]){
   // The old solver filled E6/F6 or D6/F7. Even a hand of Paths plus
   // a usable sacrifice could no longer reach H6 in the following round.
   const s=setup(opening+(started?' I8 I7 D7 C7 B7':''));
   const buffered=play(s,spare,0,confirm);
   assert.ok(buffered.length>0,'do not reserve every unused square when a spare fits');
   assert.equal(view(s).loops,0);
   if(!started)assert.deepEqual(play(s,'mage corrupt',0,confirm),['I8','I7']);
   const paths=Array(started?5:7).fill('R15').join(' ');
   const moves=play(s,paths+' mage',1,confirm);
   assert.equal(moves.at(-1),'I6','lost right approach after '+buffered.join(' '));
   assert.equal(view(s).t[at('I6')],'mage');
   verifyCut(s,'H6');
   assert.deepEqual(play(s,'corrupt',0,confirm),['I5']);
   console.log('PASS '+(confirm?'confirm':'batch')+' right approach with '+buffered.length+' spare cards, '+moves.join(' '));
 }
}
const corners=[
 {layout:opening+' I8 I7 B9 A9 A8 A7 A6 A5 A4 A3 A2 A1 B1 D7 C7 C6 C5 C4 C3 C2:R15',hand:'alch',want:['C1'],cut:'C2'},
 {layout:opening+' I8 I7 I6 I5 I4 I3 I2 I1 E6 F6 G6 G5 G4 G3 G2:R15',hand:'mage corrupt',want:['G1','H1'],cut:'G2'}
];
for(const {layout,hand,want,cut} of corners){
 for(const confirm of [false,true]){
   const s=setup(layout);
   assert.deepEqual(play(s,hand,1,confirm),want);
   for(const condition of ['noSword','unverified','locked','upgraded','capped','dependent']){
     const before=setup(layout),after=structuredClone(s),count=condition==='noSword'?0:1;
     for(const b of [before,after]){
       b.sacrifices=count;
       if(condition==='unverified')b.sacReview=true;
       if(condition==='locked')b.board[at(cut)].lock=true;
       if(condition==='upgraded')b.board[at(cut)].plus=true;
       if(condition==='capped')b.board[at('I9')].lv=b.limit;
       // A side room whose sole connection uses the requested cut.
       if(condition==='dependent')b.board[at(cut==='C2'?'D2':'F2')]={t:'guard'};
     }
     assert.equal(T.cutSite(after,view(after),after.board),-1,condition+' should veto '+cut);
     const moves=play(before,hand,count,confirm);
     assert.ok(!moves.includes(want.at(-1))&&view(before).loops===0,condition+' unsafe corner '+cut);
   }
   verifyCut(s,cut);
   if(cut==='C2')assert.deepEqual(play(s,'mage corrupt',0,confirm),['D1','E1']);
 }
 console.log('PASS '+want.join(' → ')+' via '+cut+', connected after removal, unsafe cuts rejected');
}
// The bridge and both corruption rooms can also be in this same hand.
// Use the fillers before closing, with no assumed post-sacrifice moves.
for(const confirm of [false,true]){
 const s=setup(opening+' I8 I7 I6 I5 I4 I3 I2 E6 F6 G6 G5 G4 G3');
 const moves=play(s,'corrupt mage corrupt R15 arm spy',1,confirm);
 assert.equal(moves.length,6);
 assert.equal(view(s).t[at('I1')],'corrupt');
 assert.equal(view(s).t[at('G1')],'corrupt');
 assert.ok(moves.indexOf('G2')>=0&&moves.indexOf('G2')<moves.indexOf('G1'));
 assert.equal(moves.at(-1),'H1');
 verifyCut(s,'G2');
}
console.log('PASS all six cards including duplicate corruption rooms, then pause at H1');
// Multiple copies of the first inner room need only one G8 reservation.
for(const confirm of [false,true]){
 const positions=T.routeGuide('snake').find(c=>c.time===478).cells;
 const s=setup(Object.keys(positions).map(Number).filter(i=>i!==T.start).map(T.label).join(' '));
 const moves=play(s,'mage mage alch alch alch alch',1,confirm);
 assert.equal(moves.length,5);
 assert.equal(moves.at(-1),'F1');
 assert.deepEqual(s.hand,['alch']);
 verifyCut(s,'F9');
 assert.deepEqual(play(s,s.hand.join(' '),0,confirm),['G8']);
}
const ends=setup(opening+' E6 E5:guard');
const watched=T.chains.watch(ends,view(ends),ends.board);
assert.ok(watched.loose.includes(at('E5')));
assert.equal(watched.warnings.get(at('C9')).next,at('D9'));
ends.board[at('C9')].lock=true;
assert.ok(!T.chains.watch(ends,view(ends),ends.board).atRisk.includes(at('C9')));
console.log('PASS 5 + 1 with duplicate alchemy, last copy reserved for G8, exposed and protected tails');
