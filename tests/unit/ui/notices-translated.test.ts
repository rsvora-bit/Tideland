import {describe,expect,it} from 'vitest';
// @ts-expect-error Vitest runs in Node; the browser tsconfig intentionally omits Node typings.
import {readdirSync,readFileSync} from 'node:fs';
// @ts-expect-error Vitest runs in Node; the browser tsconfig intentionally omits Node typings.
import {join} from 'node:path';
import {messageText} from '../../../src/ui/v19/messages';

const files=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap((e:{name:string;isDirectory():boolean})=>e.isDirectory()?files(join(dir,e.name)):/(?<!\.test)\.ts$/.test(e.name)?[join(dir,e.name)]:[]);
const TEXT=/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/y;
/** Texts a call of `notify` can show, unless the call chooses the language itself. */
function notices(source:string):string[]{
  const out:string[]=[];for(const call of source.matchAll(/\bui\.notify\(/g)){let i=call.index+call[0].length,depth=1;const texts:string[]=[];const from=i;
    while(i<source.length&&depth>0){TEXT.lastIndex=i;const text=TEXT.exec(source);if(text){/* a word compared with is not shown */if(!/[=!]==?$/.test(source.slice(from,i))&&!/^\s*\]/.test(source.slice(TEXT.lastIndex)))texts.push(text[0].slice(1,-1).replace(/\\(['"`])/g,'$1'));i=TEXT.lastIndex;continue;}const c=source[i++];if(c==='(')depth++;else if(c===')')depth--;}
    if(!/language|\bcs\b|\bcs\(\)/.test(source.slice(from,i)))out.push(...texts);}
  return out;
}
/** Both ways a choice inside a text can go; other inserted values become a number. */
function wordings(raw:string):string[]{const pick=/\$\{[^}]*?\?'([^']*)':'([^']*)'\}/.exec(raw);return pick?[1,2].flatMap(i=>wordings(raw.replace(pick[0],()=>pick[i]!))):[raw.replace(/\$\{[^}]*\}/g,'7')];}
describe('notices of the game',()=>{
  it('all have a Czech wording',()=>{
    const missing=new Set<string>();for(const file of ['src/app','src/survival','src/entities','src/combat'].flatMap(files))for(const raw of notices(readFileSync(file,'utf8')))for(const text of wordings(raw))if(/[A-Za-z]{3}.* /.test(text)&&messageText(text,true)===text)missing.add(text);
    expect([...missing]).toEqual([]);
  });
});
