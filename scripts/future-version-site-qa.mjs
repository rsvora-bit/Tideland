import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),temp=await fs.mkdtemp(path.join(os.tmpdir(),'tideland-future-version-'));
const git=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
try{
 const repo=path.join(temp,'repo'),output=path.join(temp,'project'),sourceSha=git(root,'rev-parse','HEAD');
 execFileSync('git',['clone','--shared','--quiet',root,repo]);
 const branch='dev/v0.16.0-interface';git(repo,'checkout','--quiet','-B',branch,sourceSha);git(repo,'tag','v0.16.0',sourceSha);
 const changelog=await fs.readFile(path.join(repo,'CHANGELOG.md'),'utf8');await fs.writeFile(path.join(repo,'CHANGELOG.md'),`## v0.16.0 / EA-16.0 — Simulated Unreleased Candidate (2026-12-06)\n\n- Regression fixture only; no remote tag or Release was created.\n\n${changelog}`);
 await fs.copyFile(path.join(root,'scripts/build-project-site.mjs'),path.join(repo,'scripts/build-project-site.mjs'));
 execFileSync(process.execPath,['scripts/build-project-site.mjs',output],{cwd:repo,stdio:'inherit'});
 const data=JSON.parse(await fs.readFile(path.join(repo,'website/data/versions.json'),'utf8'));
 if(data.versions.length!==16)throw new Error(`Future semver regression expected 16 versions; found ${data.versions.length}`);
 const candidate=data.versions.find(version=>version.version==='v0.16.0');if(!candidate||candidate.commit!==sourceSha||candidate.play!=='https://rsvora-bit.github.io/Tideland/versions/v0.16.0/'||candidate.published)throw new Error('Simulated v0.16.0 metadata has incorrect source SHA, play URL, or publication status');
 if(data.versions[0]?.version!=='v0.16.0'||data.publicRelease?.version!=='v0.15.0')throw new Error('Tag chronology or latest-public-release selection is incorrect');
 for(const version of data.versions){const expected=git(repo,'rev-parse',`${version.version}^{commit}`);if(version.commit!==expected)throw new Error(`Source SHA mismatch for ${version.version}`);}
 await fs.writeFile(path.join(temp,'root-index.html'),'existing game root must remain intact\n');
 const assembled=path.join(temp,'pages');await fs.mkdir(path.join(assembled,'versions','v0.15.0'),{recursive:true});await fs.writeFile(path.join(assembled,'index.html'),'existing game root must remain intact\n');await fs.writeFile(path.join(assembled,'versions','v0.15.0','index.html'),'existing archive must remain intact\n');
 execFileSync(process.execPath,['scripts/assemble-project-site.mjs',assembled],{cwd:repo,stdio:'inherit'});
 if(await fs.readFile(path.join(assembled,'index.html'),'utf8')!=='existing game root must remain intact\n'||await fs.readFile(path.join(assembled,'versions','v0.15.0','index.html'),'utf8')!=='existing archive must remain intact\n'||!(await fs.stat(path.join(assembled,'project','index.html'))).isFile())throw new Error('Pages assembly changed the existing game root/archive or omitted /project');
 console.log(JSON.stringify({status:'PASS',sourceSha,versions:16,latestTag:data.versions[0].version,latestPublishedRelease:data.publicRelease.version,projectPath:'/project/',rootAndArchivePreserved:true},null,2));
}finally{await fs.rm(temp,{recursive:true,force:true});}
