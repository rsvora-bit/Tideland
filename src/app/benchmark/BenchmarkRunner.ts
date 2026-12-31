import {blendHour,quickSpan,routePosition,sceneryRoute,searchScenery} from '../../benchmark/scenery';
import {WorldSurvival} from '../../survival/WorldSurvival';
import {Weather} from '../../survival/Weather';
import {ensureProgression} from '../../survival/progression';
import {StationRenderer} from '../../survival/StationRenderer';
import type {BenchmarkStage} from './BenchmarkStage';
import {benchmarkSnow} from './BenchmarkTour';
import * as THREE from 'three';
import {Environment} from '../../rendering/environment';
import {GameSimulation} from '../../simulation/GameSimulation';
import {UI} from '../../ui/UI';
import {StructureRenderer} from '../../building/StructureRenderer';
import {summarizeFrames,compareBenchmarks,frameInterval} from '../../benchmark/metrics';
import {readBenchmarkHistory,storeBenchmarkRecord} from '../../benchmark/history';
import {graphicsSignature} from '../../benchmark/graphicsSignature';
import {BENCHMARK_MODES,BENCHMARK_SEED,CINEMATIC_ROUTE_VERSION,GRAND_SCENES,benchmarkScenes,isSevereFrameGap,BENCHMARK_FOCUS_TIMEOUT_MS,BENCHMARK_MAX_INTERRUPTIONS,benchmarkInterruptionReason,type BenchmarkInterruption,type BenchmarkMode,type BenchmarkPhase,type BenchmarkSceneDefinition} from '../../benchmark/protocol';
import {createWorldCameraRoute,type WorldCameraRoute} from '../../benchmark/routes';
import {DISPLAY_VERSION} from '../../config/version';
import type {ResourceNode,Screen,Settings,Vec3} from '../../core/types';

/** What a snowy scene adds to the weather. */
const SNOW_FIELDS=['flakes','force','spell','chill','cover'] as const;
interface BenchmarkPrior {time:number;weather:any;weatherVisual:ReturnType<Weather['captureBenchmarkState']>;cameraPosition:number[];cameraQuaternion:number[];cameraFov:number;cameraUp:number[];capturePaused:boolean;}
interface BenchmarkRun {mode:BenchmarkMode;scenes:readonly BenchmarkSceneDefinition[];scene:number;phase:BenchmarkPhase;phaseStartedAt:number;lastTimestamp:number;lastClock:number;lastUiUpdate:number;completedSeconds:number;transitionSeconds:number;warmupSeconds:number;measurementSeconds:number;samples:number[];allSamples:number[];drawSamples:number[];triangleSamples:number[];results:any[];routes:WorldCameraRoute[];prior:BenchmarkPrior;captureScreenshots:boolean;screenshots:{sceneId:string;name:string;width:number;height:number;dataUrl:string}[];interruptions:BenchmarkInterruption[];waitingSince:number|null;invalid?:string;/** World that is loaded now. */world?:'development';/** Another world is being made: nothing is drawn or measured. */travelling?:boolean;/** The first picture in the new world starts the clock. */arrived?:boolean;/** Moment of the last picture, for the wheels of a train. */shownAt:number;}
/** What Benchmark needs from the running game. */
export interface BenchmarkHost {
  readonly simulation:GameSimulation;
  readonly weather:Weather;
  readonly camera:THREE.PerspectiveCamera;
  capturePaused:boolean;
  readonly environment:Environment;
  readonly worldSurvival:WorldSurvival;
  readonly stationRenderer:StationRenderer;
  readonly structures:StructureRenderer;
  readonly screen:Screen;
  readonly loading:boolean;
  readonly ui:UI;
  readonly settings:Settings;
  readonly renderer:THREE.WebGLRenderer;
  readonly activeWorld:boolean;
  /** The fixed island, or the Development Island for the one scene that needs it. */
  prepareWorld(world?:'development'):Promise<boolean>;
  /** The camp, the homestead and the work in the forest that scenes show. Never part of a save. */
  readonly stage:BenchmarkStage;
  /** Birds and leaves begin the same way every time a scene starts. */
  resetNature():void;
}
/** Runs the Quick and Cinematic measurements over the fixed island and puts the player's own view back afterwards. */
export class BenchmarkRunner {
  current:BenchmarkRun|null=null;
  /** Shortened, never comparable runs for functional QA. */
  qaMode=import.meta.env.DEV&&new URLSearchParams(location.search).get('qa-benchmark')==='1';
  previewCamera:WorldCameraRoute|null=null;
  /** How far along the path a preview stands. */
  previewAt=.2;
  private previewPrior:BenchmarkPrior|null=null;
  private readonly previewRoutes=new Map<string,WorldCameraRoute>();private previewShown=0;
  /** After the camera of a preview was placed: the trains, boats and the eye of a journey. */
  drawPreview(){const now=performance.now(),dt=this.previewShown?Math.min(.1,(now-this.previewShown)/1000):0;this.previewShown=now;this.host.stage.tour.show(this.previewAt,dt,this.host.camera);}
  constructor(private readonly host:BenchmarkHost){}
  get running():boolean{return this.current!==null&&!this.current.travelling;}
  get previewFov():number|undefined{return this.previewPrior?.cameraFov;}
  private timing(mode:BenchmarkMode){const timing=BENCHMARK_MODES[mode];return this.qaMode?{...timing,transitionSeconds:1/* the loading picture needs this to fade */,warmupSeconds:.02,measurementSeconds:.08}:{...timing};}
  private prior():BenchmarkPrior{return {time:this.host.simulation.state.timeOfDay,weather:structuredClone(ensureProgression(this.host.simulation.state).weather),weatherVisual:this.host.weather.captureBenchmarkState(),cameraPosition:this.host.camera.position.toArray(),cameraQuaternion:this.host.camera.quaternion.toArray(),cameraFov:this.host.camera.fov,cameraUp:this.host.camera.up.toArray(),capturePaused:this.host.capturePaused};}
  features(){
    const terrain=this.host.environment.terrain,pois=this.host.worldSurvival.pois,spawn=this.host.environment.spawn,trees=this.host.environment.nodes.filter(node=>node.kind==='tree'),coast=pois.filter(poi=>poi.kind===5||poi.kind===6).sort((a,b)=>Math.hypot(a.position.x-spawn.x,a.position.z-spawn.z)-Math.hypot(b.position.x-spawn.x,b.position.z-spawn.z))[0]??pois.find(poi=>this.host.environment.biomeAt(poi.position.x,poi.position.z)==='COAST')??{position:spawn,name:'Starter shore',id:'starter-shore',kind:0},settlement=pois.find(poi=>poi.kind!==5&&poi.kind!==6)??coast;
    const forest=trees.filter(node=>this.host.environment.biomeAt(node.position.x,node.position.z)==='TEMPERATE FOREST');let forestAnchor=forest[Math.floor(forest.length/2)]??trees[0];if(forest.length){let best=-1;for(let i=0;i<forest.length;i+=Math.max(1,Math.floor(forest.length/96))){const candidate=forest[i]!,nearby=forest.reduce((count,node)=>count+(Math.abs(node.position.x-candidate.position.x)<32&&Math.abs(node.position.z-candidate.position.z)<32?1:0),0);if(nearby>best){best=nearby;forestAnchor=candidate;}}}
    let high={x:spawn.x,y:this.host.environment.heightAt(spawn.x,spawn.z),z:spawn.z},max=-Infinity;for(let x=-terrain.halfSize+60;x<terrain.halfSize-60;x+=48)for(let z=-terrain.halfSize+60;z<terrain.halfSize-60;z+=48){const y=this.host.environment.heightAt(x,z);if(y>max){max=y;high={x,y,z};}}
    return {coast:coast.position,forest:forestAnchor?.position??spawn,settlement:settlement.position,highland:high,trees};
  }
  private direction(scene:BenchmarkSceneDefinition,anchor:Vec3,index:number):{x:number;z:number}{
    if(scene.anchor==='coast'||scene.anchor==='highland'){const length=Math.hypot(anchor.x,anchor.z);if(length>1){const inward=scene.anchor==='coast'?-1:1;return{x:anchor.x/length*inward,z:anchor.z/length*inward};}}
    const angle=(BENCHMARK_SEED*.000173+index*1.791)%(Math.PI*2);return{x:Math.cos(angle),z:Math.sin(angle)};
  }
  scenery(trees:ResourceNode[],colliders:{position:Vec3;halfExtents:Vec3}[]){return {halfSize:this.host.environment.terrain.halfSize,heightAt:(x:number,z:number)=>this.host.environment.heightAt(x,z),biomeAt:(x:number,z:number)=>this.host.environment.biomeAt(x,z),trees:trees.map(node=>({position:node.position,scale:node.scale})),colliders,shrubs:[...this.host.environment.shrubSpots,...this.host.environment.nodes.filter(node=>node.kind==='berries').map(node=>({x:node.position.x,z:node.position.z}))],ores:this.host.environment.nodes.filter(node=>['stone','metal','sulfur','hqmetal'].includes(node.kind)).map(node=>({x:node.position.x,z:node.position.z})),sites:this.host.worldSurvival.pois.map(poi=>({x:poi.position.x,z:poi.position.z,kind:poi.kind}))};}
  private buildRoutes(scenes:readonly BenchmarkSceneDefinition[],duration:number):WorldCameraRoute[]{
    const tours=scenes.map(scene=>this.host.stage.tour.route(scene,duration));if(tours.every(route=>route))return tours as WorldCameraRoute[];
    const features=this.features(),colliders=[...this.host.environment.colliders,...this.host.worldSurvival.collisionBoxes(),...ensureProgression(this.host.simulation.state).stations.flatMap(station=>this.host.stationRenderer.boxes(station)),...this.host.simulation.state.structures.flatMap(structure=>this.host.structures.boxes(structure))].map(box=>({position:box.position,halfExtents:box.halfExtents}));
    const scenery=this.scenery(features.trees,colliders);
    return scenes.map((scene,index)=>tours[index]??sceneryRoute(scene,scenery,duration)??sceneryRoute(scene,scenery,duration,searchScenery(scene,scenery,1,40)[0])??createWorldCameraRoute({scene,anchor:features[scene.anchor],direction:this.direction(scene,features[scene.anchor],index),durationSeconds:duration,halfSize:this.host.environment.terrain.halfSize,heightAt:(x,z)=>this.host.environment.heightAt(x,z),trees:features.trees.map(node=>({position:node.position,scale:node.scale})),colliders}));
  }
  /** The hour and weather move to the next scene during its transition only; warm-up and measurement see them fixed. */
  private blendEnvironment(run:BenchmarkRun,timestamp:number){
    const to=run.scenes[run.scene]!,from=run.scene?run.scenes[run.scene-1]!:null;/* a journey may begin at any hour; the picture of the scene before covers the change */if(run.phase!=='transition'||!from||to.group||from.group){if(this.host.simulation.state.timeOfDay!==to.timeOfDay)this.setSceneEnvironment(to);return;}
    const t=THREE.MathUtils.smoothstep((timestamp-run.phaseStartedAt)/1000,0,run.transitionSeconds*.9),mix=(a:boolean,b:boolean)=>THREE.MathUtils.lerp(Number(a),Number(b),t),wet=(scene:BenchmarkSceneDefinition)=>scene.weather==='rain'||scene.weather==='storm';
    if(t>=1){this.setSceneEnvironment(to);return;}this.host.simulation.state.timeOfDay=blendHour(from.timeOfDay,to.timeOfDay,t);
    const weather=ensureProgression(this.host.simulation.state).weather;weather.kind=t<.5?from.weather:to.weather;weather.remaining=9999;weather.blend=mix(from.weather!=='clear',to.weather!=='clear');weather.rain=mix(wet(from),wet(to));weather.storm=mix(from.weather==='storm',to.weather==='storm');weather.mist=mix(from.weather==='fog',to.weather==='fog');
  }
  private setSceneEnvironment(scene:BenchmarkSceneDefinition){this.host.simulation.state.timeOfDay=scene.timeOfDay;const weather=ensureProgression(this.host.simulation.state).weather;if(scene.weather==='snow'){Object.assign(weather,{rain:0,storm:0,mist:0});benchmarkSnow(weather);weather.remaining=9999;return;}this.putBack(weather,SNOW_FIELDS);weather.kind=scene.weather;weather.remaining=9999;weather.blend=scene.weather==='clear'?0:1;weather.rain=scene.weather==='rain'||scene.weather==='storm'?1:0;weather.storm=scene.weather==='storm'?1:0;weather.mist=scene.weather==='fog'?1:0;}
  /** Everything a scene shows starts from the same state: water on the ground, the storm, birds, leaves and the work of the stage. */
  private enterScene(){const run=this.current;if(!run)return;this.prepareScene(run.scenes[run.scene]!,run.routes[run.scene]!);}
  private prepareScene(scene:BenchmarkSceneDefinition,route:WorldCameraRoute){
    const [soak,pool]=scene.ground??[0,0];Object.assign(ensureProgression(this.host.simulation.state).weather,{soak,pool});this.host.weather.setGroundWater(soak,pool);this.host.weather.setStormPlan({seed:BENCHMARK_SEED});this.host.resetNature();const middle=route.positions.getPointAt(.5),ahead=route.targets.getPoint(.5);this.host.stage.enter(scene.id,middle,ahead);
  }
  /** Fields of the weather that a scene added go away again, the others get their old value. */
  private putBack(weather:object,keys:readonly string[]){const prior=((this.current?.prior??this.previewPrior)?.weather??{}) as Record<string,unknown>,now=weather as Record<string,unknown>;for(const key of keys)if(key in prior)now[key]=structuredClone(prior[key]);else delete now[key];}
  async start(mode:BenchmarkMode,captureScreenshots=false,chosen:readonly string[]=[]){
    if(this.host.screen!=='menu'||this.current||this.host.loading)return;const scenes=benchmarkScenes(mode,chosen);if(!scenes.length)return;const world=scenes[0]!.world;
    if(!await this.host.prepareWorld(world))return;
    try{const prior=this.prior(),timing=this.timing(mode),routes=this.buildRoutes(scenes.filter(scene=>scene.world===world),timing.measurementSeconds);this.host.stage.build();this.current={...(world?{world}:{}),shownAt:0,mode,scenes,scene:0,phase:'transition',phaseStartedAt:performance.now(),lastTimestamp:0,lastClock:0,lastUiUpdate:0,completedSeconds:0,transitionSeconds:timing.transitionSeconds,warmupSeconds:timing.warmupSeconds,measurementSeconds:timing.measurementSeconds,samples:[],allSamples:[],drawSamples:[],triangleSamples:[],results:[],routes,prior,captureScreenshots,screenshots:[],interruptions:[],waitingSince:null};this.host.capturePaused=true;if(!document.hasFocus())this.interrupt('focus');this.enterScene();this.setSceneEnvironment(scenes[0]!);this.updateProgress(performance.now(),0);}
    catch(error){this.host.ui.notify(`Benchmark could not prepare the seeded world route: ${error instanceof Error?error.message:String(error)}`);}
  }
  private span(run:BenchmarkRun):readonly [number,number]{return run.mode==='quick'?quickSpan(run.scenes[run.scene]!.id):[0,1];}
  applyCamera(timestamp:number){const run=this.current;if(!run||run.travelling)return;if(run.arrived){run.arrived=false;run.phaseStartedAt=timestamp;}const route=run.routes[run.scene]!,seconds=Math.max(0,(timestamp-run.phaseStartedAt)/1000),before=run.transitionSeconds+run.warmupSeconds,t=run.phase==='measure'?routePosition('measure',seconds,before,run.measurementSeconds):routePosition('before',run.phase==='transition'?Math.min(seconds,run.transitionSeconds):run.transitionSeconds+seconds,before,run.measurementSeconds);this.blendEnvironment(run,timestamp);if(run.phase==='measure')this.host.stage.act(seconds);const [from,to]=this.span(run),at=from+(to-from)*t;this.host.camera.position.copy(route.positions.getPointAt(at));this.host.camera.lookAt(route.targets.getPoint(route.positions.getUtoTmapping(at,0)));this.host.camera.fov=run.prior.cameraFov;this.host.camera.up.fromArray(run.prior.cameraUp);this.host.camera.updateProjectionMatrix();this.host.stage.tour.show(at,run.shownAt?THREE.MathUtils.clamp((timestamp-run.shownAt)/1000,0,.1):0,this.host.camera);run.shownAt=timestamp;}
  private updateProgress(timestamp:number,interval:number){const run=this.current;if(!run)return;const definition=run.scenes[run.scene]!,elapsed=Math.max(0,(timestamp-run.phaseStartedAt)/1000),phaseDuration=run.phase==='transition'?run.transitionSeconds:run.phase==='warmup'?run.warmupSeconds:run.measurementSeconds,totalSeconds=run.scenes.length*(run.transitionSeconds+run.warmupSeconds+run.measurementSeconds),progress=(run.completedSeconds+Math.min(elapsed,phaseDuration))/totalSeconds,remaining=totalSeconds-run.completedSeconds-Math.min(elapsed,phaseDuration),average=summarizeFrames(run.samples).averageFps;this.host.ui.showBenchmarkProgress(this.host.settings.language==='cs'?definition.nameCs:definition.name,run.scene,run.scenes.length,run.phase,remaining,progress,interval>0?1000/interval:0,average,interval,run.mode);}
  advance(timestamp:number,_dt:number,renderStats:THREE.WebGLInfo['render']){
    const run=this.current;if(!run||run.travelling||run.arrived)return;if(run.waitingSince!==null&&!this.resume(timestamp))return;
    const elapsed=Math.max(0,(timestamp-run.phaseStartedAt)/1000),definition=run.scenes[run.scene]!;
    if(run.phase==='measure'){
      const clock=performance.now(),interval=run.lastTimestamp?frameInterval(this.host.settings.vsync,{stamp:run.lastTimestamp,clock:run.lastClock},{stamp:timestamp,clock}):0;run.lastTimestamp=timestamp;run.lastClock=clock;
      if(isSevereFrameGap(interval,this.qaMode?10_000:1000)){this.finish(`Severe frame interruption: ${interval.toFixed(0)} ms`);return;}
      if(interval>0){run.samples.push(interval);run.drawSamples.push(renderStats.calls);run.triangleSamples.push(renderStats.triangles);}
    }
    if(timestamp-run.lastUiUpdate>=100||run.lastUiUpdate===0){this.updateProgress(timestamp,run.samples.at(-1)??0);run.lastUiUpdate=timestamp;}
    const phaseDuration=run.phase==='transition'?run.transitionSeconds:run.phase==='warmup'?run.warmupSeconds:run.measurementSeconds;if(elapsed<phaseDuration)return;
    if(run.phase==='transition'){run.phase='warmup';run.phaseStartedAt=timestamp;this.updateProgress(timestamp,0);return;}
    if(run.phase==='warmup'){const cover=this.host.ui.benchmarkCover();if(cover){this.finish(`Scene hidden by the ${cover}`);return;}run.phase='measure';run.phaseStartedAt=timestamp;run.lastTimestamp=timestamp;run.lastClock=performance.now();run.samples=[];run.drawSamples=[];run.triangleSamples=[];this.updateProgress(timestamp,0);return;}
    const metrics=summarizeFrames(run.samples),route=run.routes[run.scene]!,[from,to]=this.span(run);run.allSamples.push(...run.samples);run.results.push({id:definition.id,name:this.host.settings.language==='cs'?definition.nameCs:definition.name,weather:definition.weather,timeOfDay:definition.timeOfDay,durationSeconds:run.measurementSeconds,metrics,drawCalls:Math.round(run.drawSamples.reduce((a,b)=>a+b,0)/Math.max(1,run.drawSamples.length)),triangles:Math.round(run.triangleSamples.reduce((a,b)=>a+b,0)/Math.max(1,run.triangleSamples.length)),routeLength:route.length*(to-from),cameraSpeed:route.speed*(to-from),minimumTerrainClearance:route.minimumTerrainClearance,minimumObstacleClearance:route.minimumObstacleClearance,correctedSamples:route.correctedSamples});
    this.host.ui.keepBenchmarkPicture(definition.id,this.host.renderer.domElement);if(run.captureScreenshots)this.captureScene(definition);run.completedSeconds+=run.transitionSeconds+run.warmupSeconds+run.measurementSeconds;
    if(run.scene+1<run.scenes.length){this.host.ui.dissolveBenchmark(this.host.renderer.domElement,Math.min(1.1,run.transitionSeconds*.75));run.scene++;run.shownAt=0;if(run.scenes[run.scene]!.world!==run.world){void this.travel(run);return;}this.enterScene();run.phase='transition';run.phaseStartedAt=timestamp;run.lastTimestamp=0;this.updateProgress(timestamp,0);return;}
    this.finish();
  }
  /** The next scene lies in another world. */
  private async travel(run:BenchmarkRun):Promise<void>{
    const world=run.scenes[run.scene]!.world;this.host.stage.clear();run.travelling=true;const ready=await this.host.prepareWorld(world);if(this.current!==run)return;run.travelling=false;this.host.capturePaused=true;
    if(!ready){this.close(run,'The world of the next scene could not be created');return;}
    if(world)run.world=world;else delete run.world;run.routes=[...run.routes,...this.buildRoutes(run.scenes.slice(run.routes.length).filter(scene=>scene.world===world),run.measurementSeconds)];this.host.stage.build();this.enterScene();this.setSceneEnvironment(run.scenes[run.scene]!);run.phase='transition';run.lastTimestamp=0;run.arrived=true;this.updateProgress(performance.now(),0);if(!document.hasFocus())this.interrupt('focus');
  }
  private captureScene(scene:BenchmarkSceneDefinition){const run=this.current;if(!run)return;try{const source=this.host.renderer.domElement,scale=Math.min(1,960/source.width),capture=document.createElement('canvas');capture.width=Math.max(1,Math.round(source.width*scale));capture.height=Math.max(1,Math.round(source.height*scale));const context=capture.getContext('2d');if(!context)throw new Error('2D canvas unavailable');context.drawImage(source,0,0,capture.width,capture.height);const dataUrl=capture.toDataURL('image/webp',.68);if(dataUrl.length<=700_000)run.screenshots.push({sceneId:scene.id,name:this.host.settings.language==='cs'?scene.nameCs:scene.name,width:capture.width,height:capture.height,dataUrl});}
    catch(error){console.warn(`Optional ${scene.id} capture could not be retained`,error);}}
  private finish(invalid?:string){
    const run=this.current;if(!run||run.travelling)return;if(!run.world){this.close(run,invalid);return;}
    // Back to the fixed island first, so the menu never shows the Development Island.
    this.host.stage.clear();run.travelling=true;void this.host.prepareWorld().then(()=>this.close(run,invalid));
  }
  private close(run:BenchmarkRun,invalid?:string){
    const weatherNow=ensureProgression(this.host.simulation.state).weather;this.putBack(weatherNow,Object.keys(weatherNow));const prior=run.prior;this.host.simulation.state.timeOfDay=prior.time;Object.assign(ensureProgression(this.host.simulation.state).weather,prior.weather);this.host.weather.restoreBenchmarkState(prior.weatherVisual);this.host.camera.position.fromArray(prior.cameraPosition);this.host.camera.quaternion.fromArray(prior.cameraQuaternion);this.host.camera.fov=prior.cameraFov;this.host.camera.up.fromArray(prior.cameraUp);this.host.camera.updateProjectionMatrix();this.host.capturePaused=prior.capturePaused;this.current=null;this.host.weather.setStormPlan(null);this.host.stage.clear();
    const protocol=BENCHMARK_MODES[run.mode].protocol,protocolVersion=BENCHMARK_MODES[run.mode].protocolVersion,sceneIds=run.scenes.map(scene=>scene.id).join(','),width=this.host.renderer.domElement.width,height=this.host.renderer.domElement.height,pixelRatio=this.host.renderer.getPixelRatio(),gl=this.host.renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info') as {UNMASKED_RENDERER_WEBGL:number;UNMASKED_VENDOR_WEBGL:number}|null,renderer=String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)??'Unknown WebGL renderer'),vendor=String(gl.getParameter(debug?.UNMASKED_VENDOR_WEBGL??gl.VENDOR)??'Unknown vendor'),rendererClass=/swiftshader|llvmpipe|softpipe|software/i.test(`${renderer} ${vendor}`)?'software':'hardware-unverified',browser=navigator.userAgent,hardwareSignature=`${navigator.platform}|${vendor}|${renderer}|${browser}`,graphics=graphicsSignature(this.host.settings),settings=JSON.stringify(graphics),summary=summarizeFrames(run.allSamples),history=readBenchmarkHistory();
    const base:any={id:`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,protocol,protocolVersion,mode:run.mode,seed:BENCHMARK_SEED,routeVersion:CINEMATIC_ROUTE_VERSION,sceneIds,width,height,pixelRatio,settings,renderer,createdAt:new Date().toISOString(),results:run.results,summary,gameVersion:DISPLAY_VERSION,commit:__TIDELAND_COMMIT__,renderScale:this.host.settings.renderScale,graphicsPreset:this.host.settings.quality,vsync:this.host.settings.vsync,browser,hardwareSignature,rendererClass,measurementType:'animation-frame',classification:rendererClass==='software'?'software-qa':'hardware-unverified',capStatus:this.host.settings.vsync?'Refresh-capped or unknown · VSync enabled':'Uncapped requested · browser/display scheduling may still cap FPS',validity:invalid?`INVALID · ${invalid}`:this.qaMode?'QA ONLY · accelerated functional run':`VALID · all ${run.scenes.length} ${run.mode} scenes completed${run.interruptions.length?` · ${run.interruptions.length} interrupted and measured again`:''}`,interruptions:run.interruptions,...(this.qaMode?{qaOnly:true}:{}),...(run.screenshots.length?{screenshots:run.screenshots}:{})};
    if(invalid){this.host.ui.showBenchmarkResults(base,history);return;}if(this.qaMode){this.host.ui.showBenchmarkResults(base,history);return;}
    const previous=[...history].reverse().find(record=>record.protocol===base.protocol&&record.protocolVersion===base.protocolVersion&&record.routeVersion===base.routeVersion&&record.mode===base.mode&&record.sceneIds===base.sceneIds&&record.width===base.width&&record.height===base.height&&record.pixelRatio===base.pixelRatio&&record.settings===base.settings&&record.renderer===base.renderer&&record.browser===base.browser&&record.hardwareSignature===base.hardwareSignature),comparison=previous?compareBenchmarks(previous as any,base as any):null;if(comparison)base.comparison={previousId:previous!.id,...comparison};
    storeBenchmarkRecord(base);this.host.ui.showBenchmarkResults(base,readBenchmarkHistory());
  }
  /**
   * Frames drawn without focus say nothing about the game. Their scene is thrown away and measured again from the start
   * once the player is back, and the report lists it. Too many interruptions, or no return, end the run as INVALID.
   */
  interrupt(cause:BenchmarkInterruption['cause']){
    const run=this.current;if(!run||run.waitingSince!==null)return;
    run.waitingSince=performance.now();run.interruptions.push({scene:run.scenes[run.scene]!.id,cause,phase:run.phase,awayMs:0});
    run.samples=[];run.drawSamples=[];run.triangleSamples=[];run.lastTimestamp=0;
    if(run.interruptions.length>BENCHMARK_MAX_INTERRUPTIONS){this.finish(benchmarkInterruptionReason(cause));return;}
    this.host.ui.setBenchmarkWaiting(true);
  }
  /** True once the run may go on. The current scene starts over, including its warm-up. */
  private resume(timestamp:number):boolean{
    const run=this.current!,last=run.interruptions.at(-1)!,now=performance.now();last.awayMs=Math.round(now-run.waitingSince!);
    if(document.hidden||!document.hasFocus()){if(last.awayMs>BENCHMARK_FOCUS_TIMEOUT_MS)this.finish(benchmarkInterruptionReason(last.cause));return false;}
    run.waitingSince=null;this.enterScene();run.phase='transition';run.phaseStartedAt=timestamp;run.lastTimestamp=0;this.host.ui.setBenchmarkWaiting(false);this.updateProgress(timestamp,0);return true;
  }
  cancel(reason:string){if(this.current)this.finish(reason);}
  previewScene(sceneId:string){
    if(!(import.meta.env.DEV||import.meta.env.VITE_TIDELAND_QA==='1')||this.host.activeWorld||this.host.screen!=='menu')throw new Error('Benchmark previews are available only in the isolated development menu world');
    const definition=GRAND_SCENES.find(scene=>scene.id===sceneId);if(!definition)throw new Error(`Unknown benchmark scene: ${sceneId}`);if(!!definition.world!==!!this.host.environment.developmentIsland)throw new Error(`${sceneId} belongs to another world`);
    if(!this.previewPrior)this.previewPrior=this.prior();
    const route=this.previewRoutes.get(sceneId)??this.buildRoutes([definition],BENCHMARK_MODES[definition.group?'grand':'cinematic'].measurementSeconds)[0]!;this.previewRoutes.set(sceneId,route);
    this.previewAt=.2;this.previewCamera=route;this.host.stage.build();this.prepareScene(definition,route);this.setSceneEnvironment(definition);this.host.camera.position.copy(route.positions.getPointAt(.2));this.host.camera.lookAt(route.targets.getPoint(route.positions.getUtoTmapping(.2,0)));this.host.camera.fov=this.previewPrior.cameraFov;this.host.camera.updateProjectionMatrix();
    return {sceneId,seed:this.host.environment.seed,routeVersion:CINEMATIC_ROUTE_VERSION,timeOfDay:this.host.simulation.state.timeOfDay,weather:ensureProgression(this.host.simulation.state).weather.kind,routeLength:route.length,cameraSpeed:route.speed,cameraPosition:this.host.camera.position.toArray(),minimumTerrainClearance:route.minimumTerrainClearance,minimumObstacleClearance:route.minimumObstacleClearance,correctedSamples:route.correctedSamples};
  }
  restorePreview(){if(!this.previewPrior)return;const prior=this.previewPrior,weatherNow=ensureProgression(this.host.simulation.state).weather;this.putBack(weatherNow,Object.keys(weatherNow));this.host.simulation.state.timeOfDay=prior.time;Object.assign(ensureProgression(this.host.simulation.state).weather,prior.weather);this.host.weather.restoreBenchmarkState(prior.weatherVisual);this.host.camera.position.fromArray(prior.cameraPosition);this.host.camera.quaternion.fromArray(prior.cameraQuaternion);this.host.camera.fov=prior.cameraFov;this.host.camera.up.fromArray(prior.cameraUp);this.host.camera.updateProjectionMatrix();this.previewPrior=null;this.previewRoutes.clear();this.previewCamera=null;this.host.weather.setStormPlan(null);this.host.stage.clear();}
}
