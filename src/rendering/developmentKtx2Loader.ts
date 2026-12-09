import {LoadingManager,type WebGLRenderer,type Texture} from 'three';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import basisJs from 'three/examples/jsm/libs/basis/basis_transcoder.js?url';
import basisWasm from 'three/examples/jsm/libs/basis/basis_transcoder.wasm?url';

/** Loaded only on explicit request for a registered KTX2 set. Vite owns the
 * dependency-version-matched transcoder URLs, including nested archive paths. */
export class DevelopmentKtx2Loader {
  private readonly loader:KTX2Loader;
  constructor(renderer:WebGLRenderer){
    const manager=new LoadingManager();
    manager.setURLModifier(url=>url==='basis_transcoder.js'?basisJs:url==='basis_transcoder.wasm'?basisWasm:url);
    this.loader=new KTX2Loader(manager).setTranscoderPath('').setWorkerLimit(2).detectSupport(renderer);
  }
  load(url:string):Promise<Texture>{return this.loader.loadAsync(url);}
  dispose():void{this.loader.dispose();}
}
