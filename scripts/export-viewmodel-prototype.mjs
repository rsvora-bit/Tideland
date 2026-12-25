import {existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {delimiter,join,resolve} from 'node:path';

const candidates=[process.env.BLENDER_BIN,'blender','/Applications/Blender.app/Contents/MacOS/Blender'].filter(Boolean);
const onPath=name=>(process.env.PATH??'').split(delimiter).map(dir=>join(dir,name)).find(existsSync);
const executable=candidates.map(candidate=>candidate==='blender'?onPath(candidate):candidate).find(candidate=>candidate&&existsSync(candidate));
if(!executable){console.error('Blender was not found. Set BLENDER_BIN to its executable path.');process.exit(1);}
const blenderArgs=['--background','--factory-startup','--python',resolve('tools/viewmodel-prototype/build_fp_prototype.py')];
const requested=process.argv.slice(2);
// Pass-through flags, e.g. --no-previews.
if(requested.length)blenderArgs.push('--',...requested);
const result=spawnSync(executable,blenderArgs,{stdio:'inherit'});
if(result.error)throw result.error;
process.exit(result.status??1);
