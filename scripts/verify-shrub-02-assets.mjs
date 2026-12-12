import {spawnSync} from 'node:child_process';

const child=spawnSync(process.execPath,['scripts/verify-selected-vegetation-lods.mjs','shrub_02','src/rendering/approvedShrub02Sources.json'],{stdio:'inherit'});
if(child.error)throw child.error;
process.exitCode=child.status??1;
