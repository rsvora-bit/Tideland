import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const target=path.join(root,'website/data/github-snapshot.json');
const api='https://api.github.com/repos/rsvora-bit/Tideland';
const headers={Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'Tideland-project-site-build'};
try{
  const [repo,releases,tags,commits]=await Promise.all([
    fetch(api,{headers}),fetch(`${api}/releases?per_page=100`,{headers}),fetch(`${api}/tags?per_page=100`,{headers}),fetch(`${api}/commits?per_page=1`,{headers})
  ]);
  for(const response of [repo,releases,tags,commits])if(!response.ok)throw new Error(`GitHub API HTTP ${response.status}`);
  const [r,rs,ts,cs]=await Promise.all([repo.json(),releases.json(),tags.json(),commits.json()]);
  const snapshot={schema:1,repository:'rsvora-bit/Tideland',syncedAt:new Date().toISOString(),source:'GitHub REST API, fetched at build time without an access token.',offlineFallback:true,
    repositoryStats:{stargazers:r.stargazers_count,forks:r.forks_count,openIssues:r.open_issues_count},
    releases:rs.map(x=>({tag:x.tag_name,title:x.name||x.tag_name,url:x.html_url,publishedAt:x.published_at})),
    tags:ts.map(x=>({name:x.name,commit:x.commit.sha})),
    latestCommit:cs[0]?{sha:cs[0].sha,date:cs[0].commit.committer.date,url:cs[0].html_url}:null};
  await fs.writeFile(target,JSON.stringify(snapshot,null,2)+'\n');
  console.log(`Updated GitHub snapshot: ${snapshot.releases.length} releases, ${snapshot.tags.length} tags.`);
}catch(error){
  try{await fs.access(target);console.warn(`GitHub snapshot refresh unavailable (${error.message}); keeping last saved snapshot.`);}
  catch{console.error(`GitHub snapshot unavailable and no saved snapshot exists: ${error.message}`);process.exitCode=1;}
}
