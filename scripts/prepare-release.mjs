/**
 * Turns the version in development into the released one, in one step and with the real date of the release:
 *   node scripts/prepare-release.mjs 2027-01-31
 * Changes package.json, package-lock.json, src/config/version.ts, CHANGELOG.md, README.md and docs/releases, then runs verify-release-metadata.
 * It commits, tags and publishes nothing.
 */
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

const date=process.argv[2];
if(!/^\d{4}-\d{2}-\d{2}$/.test(date??'')||Number.isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw new Error('Give the date of the release: node scripts/prepare-release.mjs YYYY-MM-DD');
const files=new Map(),read=file=>files.get(file)?.text??(()=>{const raw=fs.readFileSync(file,'utf8'),crlf=raw.includes('\r\n');files.set(file,{text:raw.replace(/\r\n/g,'\n'),crlf});return files.get(file).text;})();
/** Every change must meet its place exactly once; otherwise nothing is written. */
const change=(file,from,to)=>{const text=read(file),found=typeof from==='string'?text.split(from).length-1:(text.match(new RegExp(from.source,`${from.flags.replace('g','')}g`))??[]).length;if(found!==1)throw new Error(`${file}: expected one place, found ${found}: ${from}`);files.get(file).text=text.replace(from,typeof to==='string'?()=>to:to);};

const config='src/config/version.ts',source=read(config),field=name=>source.match(new RegExp(`${name}='([^']+)'`))[1],old=field('GAME_VERSION'),next=field('NEXT_VERSION');
if(old===next)throw new Error(`v${next} is already the released version.`);
const build=`EA-${next.split('.').slice(1).join('.')}`,oldBuild=field('GAME_BUILD'),upcoming=/export const UPCOMING:ChangeEntry\|null=\{version:NEXT_VERSION,date:'[^']+',title:'([^']+)',changes:\[\n([\s\S]*?)\n\]\};/.exec(source);
if(!upcoming)throw new Error('UPCOMING has no entry to release.');
const [,title,changes]=upcoming;

change(config,`GAME_VERSION='${old}'`,`GAME_VERSION='${next}'`);change(config,`GAME_BUILD='${oldBuild}'`,`GAME_BUILD='${build}'`);change(config,/GAME_RELEASE_DATE='[^']+'/,`GAME_RELEASE_DATE='${date}'`);
change(config,upcoming[0],'export const UPCOMING:ChangeEntry|null=null;');
change(config,'export const CHANGELOG:ChangeEntry[]=[\n',`export const CHANGELOG:ChangeEntry[]=[\n  {version:'${next}',date:'${date}',title:'${title}',changes:[\n${changes.replace(/^ {2}/gm,'    ')}\n  ]},\n`);
change('package.json',`"version": "${old}"`,`"version": "${next}"`);
{const lock=JSON.parse(read('package-lock.json'));lock.version=next;lock.packages[''].version=next;files.get('package-lock.json').text=`${JSON.stringify(lock,null,2)}\n`;}
change('CHANGELOG.md',`## Unreleased — v${next}\n`,`## v${next} / ${build} — ${title} (${date})\n`);change('CHANGELOG.md',`${title}, in development, not released. `,`${title}. `);
change('README.md',/\*\*Release · v[^*]+\*\*/,`**Release · v${next} — ${title}**`);change('README.md',`## New in \`v${next}\` (in development)`,`## New in \`v${next}\``);
change('README.md',' of the development branch in **Ultra**',' in **Ultra**');change('README.md','These features are not in the published release yet; most of them appear','Most of these features appear');
change('README.md',`\n- \`v${next}\` is the development branch, not a release.`,'');files.get('README.md').text=read('README.md').replaceAll('rev 16<br />in development','rev 16');
change('README.md',`**Source version:** v${old} / ${oldBuild}`,`**Source version:** v${next} / ${build}`);change('README.md',`This branch develops v${next}; the version number changes with the release. `,'');
change('README.md',`| \`v${next}\` | In development |`,`| \`v${next}\` | ${date} |`);
change(`docs/releases/v${next}.md`,'Not published. The date is set with the release.',`Release date ${date}.`);

for(const [file,{text,crlf}] of files)fs.writeFileSync(file,crlf?text.replace(/\n/g,'\r\n'):text);
console.log(`v${old} → v${next} / ${build} (${date}): ${[...files.keys()].join(', ')}`);
execFileSync(process.execPath,['scripts/verify-release-metadata.mjs'],{stdio:'inherit'});
