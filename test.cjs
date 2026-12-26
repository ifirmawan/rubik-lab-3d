const assert = require('node:assert/strict');
const {initialCube,apply,parse,inverse,isSolved,signature,moveFrom}=require('./cube.js');
const initial=signature(initialCube());
for (const f of 'UDRLFBMES') {
 const c=initialCube();
 for(let i=0;i<4;i++)apply(c,parse(f));
 assert.equal(signature(c),initial,f+' four turns');
 for (const suffix of ['',"'","2"]) {
  const cube=initialCube(); let t=f+suffix;
  apply(cube,parse(t)); assert(!isSolved(cube),t);
  apply(cube,parse(inverse(t))); assert.equal(signature(cube),initial,t);
 }
}
for(let i=0;i<100;i++){
 const cube=initialCube();const moves=Array.from({length:40},()=>{let f='UDRLFBMES'[Math.floor(Math.random()*9)],s=['',"'",'2'][Math.floor(Math.random()*3)];return f+s});
 moves.forEach(t=>apply(cube,parse(t)));moves.reverse().forEach(t=>apply(cube,parse(inverse(t))));
 assert.equal(signature(cube),initial);
}
assert.equal(moveFrom(0,1,-1),'R');assert.equal(moveFrom(0,1,1),"R'");assert.equal(moveFrom(1,0,1),'E');
console.log('All cube engine tests passed.');
