import {spawnSync} from 'node:child_process';

const child=spawnSync(process.execPath,['scripts/prepare-selected-vegetation-lods.mjs','shrub_02','src/rendering/approvedShrub02Sources.json'],{stdio:'inherit',env:{...process.env,TIDELAND_VEGETATION_SOURCE:process.env.TIDELAND_SHRUB_02_SOURCE||process.env.TIDELAND_VEGETATION_SOURCE}});
if(child.error)throw child.error;
process.exitCode=child.status??1;
