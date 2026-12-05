import {execFileSync} from 'node:child_process';
const target=process.argv[2]||'site';
execFileSync(process.execPath,['scripts/build-project-site.mjs',`${target}/project`],{stdio:'inherit'});
console.log(`Project site assembled under ${target}/project/; the existing root and /versions/ paths are untouched.`);
