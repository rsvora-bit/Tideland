import { defineConfig } from 'vite';
import {execFileSync} from 'node:child_process';

const commit=process.env.GITHUB_SHA??execFileSync('git',['rev-parse','--short=12','HEAD'],{encoding:'utf8'}).trim();
const dirty=execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim().length>0;
export default defineConfig({
  base: './',
  define:{__TIDELAND_COMMIT__:JSON.stringify(`${commit}${dirty?'-dirty':''}`)},
});
