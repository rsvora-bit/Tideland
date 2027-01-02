import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const site=path.join(root,'website');
const out=path.resolve(process.argv[2]||'site/project');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const read=async p=>await fs.readFile(path.join(root,p),'utf8');
const changelog=await read('CHANGELOG.md');
const headings=[...changelog.matchAll(/^## (v\d+\.\d+\.\d+)[^\n]*$/gm)];
const knownTags=new Set(git('tag','--list','v[0-9]*').split('\n'));
const screenshots=JSON.parse(await read('website/assets/screenshots/releases/index.json')).screenshots;
const github=JSON.parse(await read('website/data/github-snapshot.json'));
const githubReleases=new Map((github.releases||[]).filter(r=>r.publishedAt&&r.url).map(r=>[r.tag,r]));
const versions=[];
for(let i=0;i<headings.length;i++){
 const match=headings[i];
 const version=match[1];if(!knownTags.has(version))continue;
 const body=changelog.slice(match.index+match[0].length,headings[i+1]?.index??changelog.length);
 const heading=match[0].replace(/^## /,'');
 const tagCommit=git('rev-parse',`${version}^{commit}`);
 const commitDate=git('show','-s','--format=%aI',tagCommit).slice(0,10);
 const titleText=heading.match(/—\s*(.*?)\s*\(\d{4}-\d{2}-\d{2}\)/)?.[1]||heading.replace(/^v\S+\s*\/\s*EA-[^—]+—\s*/,'').replace(/\s*\(\d{4}-\d{2}-\d{2}\)$/,'');
 const bullets=[...body.matchAll(/^- (.+)$/gm)].map(x=>x[1].trim());
 const release=githubReleases.get(version);
 const snaps=screenshots.filter(s=>s.tag===version&&s.sourceCommit===tagCommit).map(s=>({scene:s.scene,file:`assets/screenshots/releases/${s.screenshot}`,sourceCommit:s.sourceCommit}));
 versions.push({version,name:titleText,summary:bullets[0]||`${titleText} is recorded in the historical changelog.`,highlights:bullets.slice(0,4),date:release?.publishedAt?.slice(0,10)||commitDate,commit:tagCommit,play:`https://rsvora-bit.github.io/Tideland/versions/${version}/`,release:release?.url||null,published:Boolean(release),screenshots:snaps});
}
versions.sort((a,b)=>{const pa=a.version.slice(1).split('.').map(Number),pb=b.version.slice(1).split('.').map(Number);for(let n=0;n<3;n++)if(pa[n]!==pb[n])return pb[n]-pa[n];return 0;});
if(!versions.length)throw new Error('No source-backed semantic versions were found in CHANGELOG.md and local Git tags.');
const publicRelease=versions.find(version=>version.published)??null;
const versionData={schema:2,source:'Generated at build time from CHANGELOG.md, semantic-version tags, the saved GitHub Release snapshot and the verified historical screenshot index.',publicRelease:publicRelease?{version:publicRelease.version,name:publicRelease.name,commit:publicRelease.commit,play:publicRelease.play,release:publicRelease.release}:null,versions};
await fs.writeFile(path.join(site,'data/versions.json'),JSON.stringify(versionData,null,2)+'\n');
for(const item of versions)for(const shot of item.screenshots){await fs.access(path.join(site,shot.file));}
const start=git('log','--all','--reverse','--format=%aI').split('\n')[0].slice(0,10);
const tagCount=git('tag','--list','v[0-9]*').split('\n').filter(Boolean).length;
const commitCount=Number(git('rev-list','--count','--all'));
const captures=screenshots.length;
const devPath=path.join(site,'data/development.json');const dev=JSON.parse(await fs.readFile(devPath,'utf8'));
dev.projectStartDate=start;dev.currentPublicVersion=publicRelease?.version??null;
// The public label follows verified tag + Release data, not a hardcoded candidate status.
if(publicRelease?.version==='v0.19.0'){
 dev.currentCheckpoint='v0.19.0 — Player Experience published on GitHub; v0.20.0 — World & Survival Overhaul planned next';
}else if(publicRelease?.version==='v0.18.0'){
 dev.currentCheckpoint='v0.18.0 — Living World published on GitHub; v0.19.0 — Player Experience Overhaul planned next';
}else if(publicRelease?.version==='v0.17.0'){
 dev.currentCheckpoint='v0.17.0 — World Overhaul published on GitHub; Living World follow-up planned';
}else if(publicRelease){
 const next=(await read('src/config/version.ts')).match(/NEXT_VERSION='([^']+)'/)?.[1];
 dev.currentCheckpoint=`${publicRelease.version} — ${publicRelease.name} published on GitHub${next&&`v${next}`!==publicRelease.version?`; v${next} in development`:''}`;
}
dev.metrics={...dev.metrics,commitCount,semanticTagCount:tagCount,historicalCaptureCount:captures,releaseDraftCount:versions.length};
await fs.writeFile(devPath,JSON.stringify(dev,null,2)+'\n');
// Only the matching published release completes the scoped milestone, not the full art rollout.
const roadmapPath=path.join(site,'data/roadmap.json');
const roadmap=JSON.parse(await fs.readFile(roadmapPath,'utf8'));
if(versions.some(v=>v.version==='v0.17.0'&&v.published)){
 const milestone=roadmap.items.find(item=>item.id==='graphics-overhaul');
 if(milestone){milestone.status='COMPLETED';milestone.summary='World Overhaul milestone published: permanent Development Island, 61 material profiles, reversible art previews and Developer Tools 2.0. Original normal-world defaults remain active; full art rollout is a separate follow-up.';}
}
if(versions.some(v=>v.version==='v0.18.0'&&v.published)){
 const living=roadmap.items.find(item=>item.id==='living-world');
 if(living){living.status='COMPLETED';living.summary='Living World milestone published: 128 m spatial tree culling, authored per-instance LODs, shoreline dampness, and three-tier CI routing; isolated CP03/CP05/CP06/CP07 candidates remain opt-in.';}
}
if(versions.some(v=>v.version==='v0.19.0'&&v.published)){
 const player=roadmap.items.find(item=>item.title.startsWith('v0.19.0'));
 if(player){player.status='COMPLETED';player.summary='Published: a new look of the island, hands and tools, swimming, storms, a rebuilt interface with a relief map and a drawn research tree, loot by the roads, a field kitchen and spatial audio.';}
}
await fs.writeFile(roadmapPath,JSON.stringify(roadmap,null,2)+'\n');
await fs.mkdir(path.dirname(out),{recursive:true});
async function copyTree(source,destination){
 await fs.mkdir(destination,{recursive:true});
 for(const entry of await fs.readdir(source,{withFileTypes:true})){
  const from=path.join(source,entry.name),to=path.join(destination,entry.name);
  if(entry.isDirectory())await copyTree(from,to);
  else if(entry.isFile()){
   const bytes=await fs.readFile(from);let same=false;
   try{const current=await fs.readFile(to);same=current.equals(bytes);}catch(error){if(error.code!=='ENOENT')throw error;}
   if(!same)await fs.writeFile(to,bytes);
  }
 }
}
await copyTree(site,out);
console.log(`Built project site at ${out}; ${versions.length} versions, ${tagCount} semantic tags, ${commitCount} commits.`);
