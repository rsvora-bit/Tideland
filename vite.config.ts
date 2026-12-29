import { defineConfig, loadEnv, type Plugin } from 'vite';
import {execFileSync} from 'node:child_process';

const commit=process.env.GITHUB_SHA??execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const dirty=execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim().length>0;

// Keep the interactive prototype hook out of ordinary production builds while allowing the
// separately audited authored-V4 runtime entrypoint to load the shared rig implementation.
const COAST_STUB='\0tideland-coast-showcase-stub';
const PROTOTYPE_STUB='\0tideland-viewmodel-prototype-stub';
function stripViewmodelPrototype(enabled:boolean):Plugin{
  return {name:'tideland-strip-viewmodel-prototype',apply:'build',enforce:'pre',
    resolveId(source){
      if(enabled&&/(^|\/)rendering\/coastShowcase(\.ts)?$/.test(source))return COAST_STUB;
      return enabled&&/(^|\/)viewmodel\/ViewmodelRig(\.ts)?$/.test(source)?PROTOTYPE_STUB:null;
    },
    load(id){if(id===COAST_STUB)return 'export const CoastShowcase=null;';return id===PROTOTYPE_STUB?'export const ViewmodelRig=null;':null;}};
}

// The two big libraries stay the same between versions of the game: in files of their own a browser
// fetches them beside the game and keeps them when only the game changes. Only node_modules are
// named here, so the order in which the modules of the game run cannot change.
function vendorChunk(id:string):string|undefined{
  if(id.includes('/node_modules/@dimforge/rapier3d-compat/'))return 'physics';
  return /\/node_modules\/three\/build\//.test(id)?'three':undefined;
}

export default defineConfig(({mode})=>{
  const env={...loadEnv(mode,process.cwd(),'VITE_'),...process.env};
  return {
    base: './',
    define:{__TIDELAND_COMMIT__:JSON.stringify(`${commit}${dirty?'-dirty':''}`)},
    plugins:[stripViewmodelPrototype(env.VITE_TIDELAND_QA!=='1')],
    build:{rollupOptions:{output:{manualChunks:vendorChunk}}},
  };
});
