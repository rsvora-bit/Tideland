export type EnvArtAssetSet='v1'|'v2'|'v3'|'industrial'|'world';
export function envArtAssetUrl(baseUrl:string,set:EnvArtAssetSet,rel:string,development:boolean):string{
  if(development)return `/assets-qa/env-art/${rel}`;
  const base=baseUrl.endsWith('/')?baseUrl:`${baseUrl}/`;
  return `${base}${set==='world'?'assets/world-art':'qa/env-art'}/${rel}`;
}
