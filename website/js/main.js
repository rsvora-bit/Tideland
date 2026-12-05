const $=(selector,root=document)=>root.querySelector(selector);
const make=(tag,className,text)=>{const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;};
const safeLink=(href,label,className)=>{const a=make('a',className,label);a.href=href;a.rel='noopener noreferrer';return a;};
const asDate=date=>new Date(`${date}T00:00:00Z`);
const formatDate=date=>new Intl.DateTimeFormat('en',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(asDate(date)).toUpperCase();
const navToggle=$('.nav-toggle'),nav=$('#primary-nav');
navToggle.addEventListener('click',()=>{const open=navToggle.getAttribute('aria-expanded')!=='true';navToggle.setAttribute('aria-expanded',String(open));nav.classList.toggle('open',open);});
nav.addEventListener('click',event=>{if(event.target.closest('a')){nav.classList.remove('open');navToggle.setAttribute('aria-expanded','false');}});
const revealError=(target,message)=>{const host=$(target);if(host)host.replaceChildren(make('p','history-empty',message));};
let versionData=null;
try{
 const [versions,dev,roadmap,bench,github]=await Promise.all(['versions','development','roadmap','benchmarks','github-snapshot'].map(name=>fetch(`data/${name}.json`).then(r=>{if(!r.ok)throw Error(`${name}: HTTP ${r.status}`);return r.json();})));
 versionData=versions.versions;
 renderHistory(versionData);
 renderGallery(versionData);
 renderDevelopment(dev,github);
 renderRoadmap(roadmap);
 renderBenchmarks(bench);
}catch(error){console.error('Project data could not be loaded',error);revealError('#history-list','Release data could not be loaded. The public game and archive remain available from the links above.');revealError('#roadmap-list','Roadmap data could not be loaded. See the repository roadmap documentation.');revealError('#gallery-grid','Gallery data could not be loaded.');}
function renderHistory(versions){
 const host=$('#history-list');host.replaceChildren();
 for(const item of versions){
  const row=make('article','history-row');row.dataset.version=item.version;
  row.append(make('div','history-version',item.version));row.append(make('h3','history-name',item.name));
  row.append(make('p','history-summary',item.summary));
  const actions=make('div','history-actions');
  if(item.published)actions.append(safeLink(item.release,'RELEASE ↗'));else actions.append(make('span','draft-pill','DRAFT ONLY'));
  actions.append(safeLink(item.play,'PLAY ↗'));actions.append(safeLink(`https://github.com/rsvora-bit/Tideland/commit/${item.commit}`,'SOURCE ↗'));
  row.append(actions);host.append(row);
 }
}
function renderDevelopment(dev,github){
 const start=asDate(dev.projectStartDate),today=new Date();const days=Math.max(0,Math.floor((Date.UTC(today.getFullYear(),today.getMonth(),today.getDate())-start.getTime())/86400000));
 $('#project-start').textContent=formatDate(dev.projectStartDate);$('#days-active').textContent=String(days);$('#commit-count').textContent=Number(dev.metrics.commitCount).toLocaleString('en');$('#tag-count').textContent=String(dev.metrics.semanticTagCount);$('#capture-count').textContent=String(dev.metrics.historicalCaptureCount);$('#checkpoint-status').textContent=dev.currentCheckpoint.toUpperCase();
 const stats=github.repositoryStats||{};const foot=$('.stat-panel-foot');const live=make('span','reduced-data',github.syncedAt?`GitHub snapshot ${formatDate(github.syncedAt.slice(0,10))}`:'GitHub stats not cached');foot.append(live);
 if(stats.stargazers!==null&&stats.stargazers!==undefined){const ext=make('span','reduced-data',`${stats.stargazers} stars · ${stats.forks} forks`);foot.append(ext);}
}
function renderRoadmap(data){
 const filter=$('#roadmap-filter'),host=$('#roadmap-list');
 for(const status of data.statuses){const option=make('option','',status);option.value=status;filter.append(option);}
 const render=()=>{host.replaceChildren();for(const item of data.items){if(filter.value!=='ALL'&&item.status!==filter.value)continue;const card=make('article','roadmap-card');const head=make('div','roadmap-card-head');head.append(make('h3','',item.title));const status=make('span','status',item.status);status.dataset.status=item.status;head.append(status);card.append(head,make('p','',item.summary));host.append(card);}if(!host.childElementCount)host.append(make('p','history-empty','No roadmap items use this status yet.'));};
 filter.addEventListener('change',render);render();
}
function renderGallery(versions){
 const host=$('#gallery-grid'),filter=$('#gallery-filter'),a=$('#compare-a'),b=$('#compare-b');host.replaceChildren();
 const shots=versions.flatMap(v=>v.screenshots.map(s=>({...s,version:v.version,name:v.name,commit:v.commit,date:v.date}))).sort((x,y)=>y.date.localeCompare(x.date)||x.version.localeCompare(y.version));
 const shotFor=(version,scene='menu')=>shots.find(x=>x.version===version&&x.scene===scene);
 for(const v of versions){const o=make('option','',`${v.version} · ${v.name}`);o.value=v.version;filter.append(o);}
 for(const v of versions.filter(x=>shotFor(x.version))){for(const select of [a,b]){const opt=make('option','',v.version);opt.value=v.version;select.append(opt);}}
 a.value='v0.15.0';b.value='v0.14.1';
 const draw=()=>{host.replaceChildren();for(const item of shots){if(filter.value!=='ALL'&&filter.value!==item.version)continue;const fig=make('figure','gallery-card');fig.tabIndex=0;fig.setAttribute('role','button');fig.setAttribute('aria-label',`Open ${item.version} ${item.scene} screenshot`);const img=make('img');img.src=item.file;img.alt=`${item.version} ${item.scene} from source commit ${item.commit}`;img.loading='lazy';const label=make('span','scene-label',item.scene.replaceAll('-',' ').toUpperCase());const cap=make('figcaption');cap.append(make('strong','',item.version),make('span','',item.name));fig.append(img,label,cap);const open=()=>showDialog(item);fig.addEventListener('click',open);fig.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});host.append(fig);}if(!host.childElementCount)host.append(make('p','history-empty','No verified screenshots for this selection yet.'));};
 filter.addEventListener('change',()=>{$('#comparison').hidden=true;draw();});draw();
 $('#compare-button').addEventListener('click',()=>{const left=shotFor(a.value),right=shotFor(b.value),box=$('#comparison');box.replaceChildren();if(!left||!right){box.append(make('p','history-empty','This pair does not have matching menu captures at the shared 1920×1080 viewport.'));box.hidden=false;return;}for(const item of [left,right]){const figure=make('figure');const img=make('img');img.src=item.file;img.alt=`${item.version} menu comparison screenshot`;const cap=make('figcaption');cap.append(make('strong','',item.version),make('span','',item.commit.slice(0,12)));figure.append(img,cap);box.append(figure);}box.hidden=false;box.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});});
}
function showDialog(item){const dialog=$('#image-dialog'),img=$('#dialog-image');img.src=item.file;img.alt=`${item.version} ${item.scene} from source commit ${item.commit}`;$('#dialog-caption').textContent=`${item.version} · ${item.scene} · source ${item.commit} · ${item.date}`;dialog.showModal();}
$('#image-dialog').addEventListener('click',event=>{if(event.target===event.currentTarget)event.currentTarget.close();});$('.dialog-close').addEventListener('click',()=>$('#image-dialog').close());
function renderBenchmarks(data){if(data.protocol)$('#protocol-id').textContent=data.protocol;if(data.results?.length){const host=$('#benchmark-summary');host.classList.add('has-results');host.replaceChildren(make('p','history-empty',`${data.results.length} benchmark result(s) available. Detailed charts are enabled after the first validated compatible run.`));}}
