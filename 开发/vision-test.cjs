'use strict';
const assert=require('node:assert/strict'),V=require('./vision.js'),{fileList,load,refs,coord}=require('./measure.cjs');
const examples={
 'novo-1.0':'R15 vault power power golem guard',
 energia:'arm mage alch R13 mage R3',
 cheio:'R10 alch R12 cmd',
 medalhoes:'R6 golem spy smith R15 R13',
 reforcadas:'spy R7',workshop:'golem R14 action',
 sacrificio:'R3 R11 R15 action',
 restritas:'key prize prize prize prize prize',
 baha3:'power arm R13 R12 guard R11',
 baha7:'guard vault R9 mage sac R15',
 'cn-sacrifice':'R12 power cmd action mage mage',
 en1:'cmd guard R3 flesh golem sac',
 en2:'sac arm power flesh smith R14',
 en7:'mage mage R5 guard cmd R15',
 en8:'mage guard',en9:'R3',en10:'arm R15 guard R15 R3',
 other3:'mage mage R5 guard cmd R15',
 other9:'flesh R15 arm R12 arm R10'
};
const wide='F3:arch E7:R15 F7:guard E8:R15 F8:R11 B9:guard C9:R15 D9:R14 E9:R15';
const narrow='G2:arch D8:guard E8:R14 F8:R15 G8:R11 H8:guard D9:R15 E9:R15 F9:R15';
const boards={
 'novo-1.0':wide+' E6:guard',energia:wide+' F9:power',en7:narrow+' G7:R7',other3:narrow+' G7:R7',
 en8:narrow+' G5:R5 G6:R15 F7:mage G7:R15 H7:cmd'
};
module.exports={examples,boards};
if(require.main===module)(async()=>{
 let cardN=0,boardN=0,regular=0,checked=0;
 for(const f of fileList){
  const name=f.split('/')[1].replace(/\.[^\.]+$/,'');
  const im=await load(f);
  const res=V.scan(im,refs,V.locate(im,refs));
  assert.equal(res.boardOK,name!=='cn-sacrifice',f+' board visibility');
  if(name in examples){
   assert.equal(res.handOK,true,f+' hand presence');
   assert.deepEqual(res.hand.map(c=>c.k),examples[name].split(' '),name);
   cardN+=res.hand.length;regular+=res.hand.filter(c=>!['action','key','prize'].includes(c.k)).length;
   checked++;
  }else assert.equal(res.handOK,false,f+' should not fabricate a hand');
  if(boards[name]){
   const expected=Object.fromEntries(boards[name].split(' ').map(s=>s.split(':')));
   res.board.forEach((c,i)=>assert.equal(c.k,expected[coord(i)]||'',name+' '+coord(i)));
   boardN++;
  }
 }
 assert.equal(checked,Object.keys(examples).length);assert.equal(boardN,Object.keys(boards).length);
 console.log('PASS '+fileList.length+' frames, '+checked+' hands, '+cardN+' card slots, '+regular+' playable cards, '+boardN+' boards with all 81 cells checked (types/visible paths).');
})().catch(e=>{console.error(e);process.exitCode=1});
