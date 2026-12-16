import manifest from './developmentKtx2Manifest.json';

export const KTX2_CHANNELS=['albedo','normal','roughness'] as const;
export type Ktx2Channel=typeof KTX2_CHANNELS[number];
export const APPROVED_KTX2_MATERIAL_IDS=['rock-01','ground-085','rock-face','coast-sand-01','forrest-ground-01','snow-03','pine-bark','wood-planks','corrugated-iron'] as const;
export type Ktx2MaterialId=typeof APPROVED_KTX2_MATERIAL_IDS[number];
export type PilotMaterialId=Ktx2MaterialId;
export type PilotResolution=512|1024|2048;
export type Ktx2Encoding='etc1s'|'uastc';
export interface Ktx2Variant {
  id:Ktx2MaterialId;channel:Ktx2Channel;resolution:PilotResolution;encoding:Ktx2Encoding;
  colorSpace:'srgb'|'linear';semantic:'color'|'normal-rgb-gl'|'roughness-scalar';
  sourceSha256:string;sha256:string;bytes:number;mipCount:number;
}
export function parseDevelopmentKtx2Manifest(value:unknown):readonly Ktx2Variant[]{
  if(!value||typeof value!=='object')throw new Error('Invalid KTX2 manifest');
  const root=value as {schemaVersion?:unknown;variants?:unknown};
  if(root.schemaVersion!==1||!Array.isArray(root.variants))throw new Error('Invalid KTX2 manifest version or variants');
  const seen=new Set<string>(),result:Ktx2Variant[]=[];
  for(const raw of root.variants){
    if(!raw||typeof raw!=='object')throw new Error('Invalid KTX2 variant');
    const v=raw as Ktx2Variant;
    if(!(APPROVED_KTX2_MATERIAL_IDS as readonly string[]).includes(v.id)||!KTX2_CHANNELS.includes(v.channel)||![512,1024,2048].includes(v.resolution)||!['etc1s','uastc'].includes(v.encoding))throw new Error('Unapproved KTX2 variant identity');
    const expectedSemantic={albedo:'color',normal:'normal-rgb-gl',roughness:'roughness-scalar'}[v.channel];
    if(v.semantic!==expectedSemantic||v.colorSpace!==(v.channel==='albedo'?'srgb':'linear')||(v.channel==='normal'&&v.encoding!=='uastc'))throw new Error('Invalid KTX2 channel semantics or encoding');
    if(!/^[a-f0-9]{64}$/.test(v.sourceSha256)||!/^[a-f0-9]{64}$/.test(v.sha256)||!Number.isSafeInteger(v.bytes)||v.bytes<=0||v.mipCount!==Math.log2(v.resolution)+1)throw new Error('Invalid KTX2 provenance or mip chain');
    const key=`${v.id}/${v.resolution}/${v.channel}`;
    if(seen.has(key))throw new Error('Duplicate KTX2 variant: '+key);
    seen.add(key);result.push(Object.freeze({...v}));
  }
  for(const v of result)if(!KTX2_CHANNELS.every(channel=>seen.has(`${v.id}/${v.resolution}/${channel}`)))throw new Error('Incomplete KTX2 material set');
  return Object.freeze(result);
}
export const DEVELOPMENT_KTX2_VARIANTS=parseDevelopmentKtx2Manifest(manifest);
export function developmentKtx2Set(variants:readonly Ktx2Variant[],id:Ktx2MaterialId,resolution:PilotResolution):Ktx2Variant[]|null{
  const result=KTX2_CHANNELS.map(channel=>variants.find(v=>v.id===id&&v.resolution===resolution&&v.channel===channel));
  return result.every((v):v is Ktx2Variant=>v!==undefined)?result:null;
}
export function developmentKtx2Url(v:Ktx2Variant,baseUrl=import.meta.env.BASE_URL):string{
  return `${baseUrl.endsWith('/')?baseUrl:baseUrl+'/'}assets/development-island/materials/${v.id}/ktx2/${v.channel}-${v.resolution}-${v.encoding}.ktx2`;
}
