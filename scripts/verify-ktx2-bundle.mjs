import {readdir,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const assets=await readdir('dist/assets');
for(const [file,pattern] of [['basis_transcoder.js',/^basis_transcoder[-.].*\.js$/],['basis_transcoder.wasm',/^basis_transcoder[-.].*\.wasm$/]]){
  const expected=hash(await readFile('node_modules/three/examples/jsm/libs/basis/'+file));
  const matching=[];
  for(const name of assets.filter(name=>pattern.test(name)))if(hash(await readFile('dist/assets/'+name))===expected)matching.push(name);
  if(matching.length!==1)throw Error('Missing or mismatched version-pinned transcoder: '+file);
  console.log('PASS bundled transcoder',matching[0],expected);
}
