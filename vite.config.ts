import { defineConfig, loadEnv, type Plugin } from 'vite';
import {execFileSync} from 'node:child_process';

const commit=process.env.GITHUB_SHA??execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const dirty=execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim().length>0;

// CP03 prototype isolation: the viewmodel rig is reachable only from the DEV/QA bridge.
// Its call site is already dead code in ordinary production builds, but Rollup still loads
// the dynamically imported module and would emit its GLB assets, so stub it out there.
const COAST_STUB='\0tideland-coast-showcase-stub';
const PROTOTYPE_STUB='\0tideland-viewmodel-prototype-stub';
function stripViewmodelPrototype(enabled:boolean):Plugin{
  return {name:'tideland-strip-viewmodel-prototype',apply:'build',enforce:'pre',
    resolveId(source){if(enabled&&/(^|\/)rendering\/coastShowcase(\.ts)?$/.test(source))return COAST_STUB;return enabled&&/(^|\/)viewmodel\/ViewmodelRig(\.ts)?$/.test(source)?PROTOTYPE_STUB:null;},
    load(id){if(id===COAST_STUB)return 'export const CoastShowcase=null;';return id===PROTOTYPE_STUB?'export const ViewmodelRig=null;':null;}};
}

export default defineConfig(({mode})=>{
  const env={...loadEnv(mode,process.cwd(),'VITE_'),...process.env};
  return {
    base: './',
    define:{__TIDELAND_COMMIT__:JSON.stringify(`${commit}${dirty?'-dirty':''}`)},
    plugins:[stripViewmodelPrototype(env.VITE_TIDELAND_QA!=='1')],
  };
});
