import {MouseLookFilter} from './MouseLookFilter';

const GLOBAL_DEVELOPER_KEYS=new Set(['F1','F3','F4','F10']);
const INTERACTIVE_INPUT_SELECTOR='input,select,textarea,button,a,[role="button"],[contenteditable]:not([contenteditable="false"])';

/** Preserve native keyboard activation when focus is on a control or one of its descendants. */
export function shouldIgnoreGameplayKey(target:EventTarget|null,code:string):boolean{
  // Escape is the global back/pause key, including while a button has focus.
  // Settings labels it as the back shortcut, and treating it like other
  // gameplay keys here made keyboard back silently fail after clicking a control.
  if(code==='Escape')return false;
  if(GLOBAL_DEVELOPER_KEYS.has(code)||!target||typeof (target as Element).closest!=='function')return false;
  return !!(target as Element).closest(INTERACTIVE_INPUT_SELECTOR);
}

/** Prevent Chrome's close-tab shortcut from stealing Ctrl+W while the player is moving in-game. */
export function shouldPreventBrowserCloseShortcut(gameplayActive:boolean,code:string,ctrlKey:boolean):boolean{
  return gameplayActive&&ctrlKey&&code==='KeyW';
}

/**
 * Crouch defaults to Ctrl, so crouched play produces Ctrl+R/S/D/F and similar browser
 * shortcuts. They are suppressed only while the pointer is locked to the game.
 * Chrome handles Ctrl+W/T/N before the page; GameApp guards those with beforeunload.
 */
export function shouldSuppressBrowserShortcut(code:string,ctrlKey:boolean):boolean{
  return ctrlKey&&/^(Key[A-Z]|Digit\d)$/.test(code);
}

/** Ctrl crouches, and so does this key: with it Ctrl+W, which closes the tab before the page hears of it, is never pressed. */
export const SECOND_CROUCH='KeyC';
export function secondCrouch(keybinds:Readonly<Record<string,string>>):{of:string;also:string}|null{
  return Object.values(keybinds).includes(SECOND_CROUCH)?null:{of:keybinds.crouch!,also:SECOND_CROUCH};
}

export class Input {
  readonly keys = new Set<string>();
  locked = false;
  private lockWanted=false;
  private discardedLock=false;
  lastLockError:string|null=null;
  onLook: (x:number,y:number)=>void = ()=>{};
  onKey: (code:string,shift:boolean)=>void = ()=>{};
  onClick: (button:number)=>void = ()=>{};
  onLockChange: (locked:boolean)=>void = ()=>{};
  onWheel:(direction:number)=>void=()=>{};
  private handlers: Array<()=>void> = [];
  private readonly lookFilter=new MouseLookFilter(180);
  private ignoreLookUntil=0;
  /** The console takes the keyboard: keys still reach `onKey`, but nobody walks or shoots with them. */
  suspended=false;
  constructor(private canvas:HTMLCanvasElement,private readonly gameplayActive:()=>boolean=()=>false) {
    const bind = (target:EventTarget,type:string,fn:EventListener) => {target.addEventListener(type,fn);this.handlers.push(()=>target.removeEventListener(type,fn));};
    bind(window,'keydown',((e:KeyboardEvent)=>{
      if(shouldIgnoreGameplayKey(e.target,e.code))return;
      if(shouldPreventBrowserCloseShortcut(this.gameplayActive(),e.code,e.ctrlKey))e.preventDefault();
      if (['Tab','Space','ArrowUp','ArrowDown','F1','F3','F4','F10'].includes(e.code)) e.preventDefault();
      if(this.locked&&(e.code==='AltLeft'||shouldSuppressBrowserShortcut(e.code,e.ctrlKey)))e.preventDefault();
      if(!this.suspended)this.keys.add(e.code); if (!e.repeat) this.onKey(e.code,e.shiftKey);
    }) as EventListener);
    bind(window,'keyup',((e:KeyboardEvent)=>{
      this.keys.delete(e.code);
      // macOS never reports keyup for keys released while Command is held, so a
      // walk key would stay pressed. Physically held keys return via key repeat.
      if(e.code==='MetaLeft'||e.code==='MetaRight')this.keys.clear();
    }) as EventListener);
    bind(document,'mousemove',((e:MouseEvent)=>{
      if(!this.locked||performance.now()<this.ignoreLookUntil)return;
      this.lookFilter.add(e.movementX,e.movementY,window.devicePixelRatio||1);
    }) as EventListener);
    bind(document,'pointerlockchange',()=>{
      this.locked=document.pointerLockElement===canvas;this.resetLook();
      // A request can complete after an overlay has already released the cursor.
      if(this.locked&&!this.lockWanted){this.discardedLock=true;document.exitPointerLock();return;}
      if(!this.locked&&this.discardedLock){this.discardedLock=false;this.keys.clear();return;}
      // Keys pressed while the lock was being granted are still held; only losing it invalidates them.
      if(!this.locked)this.keys.clear();
      if(this.locked)this.ignoreLookUntil=performance.now()+80;
      this.onLockChange(this.locked);
    });
    bind(canvas,'mousedown',((e:MouseEvent)=>{e.preventDefault();this.onClick(e.button);}) as EventListener);
    bind(canvas,'contextmenu',(e)=>e.preventDefault());
    bind(canvas,'wheel',((e:WheelEvent)=>{e.preventDefault();this.onWheel(Math.sign(e.deltaY));}) as EventListener);
    bind(window,'blur',()=>{this.keys.clear();this.resetLook();this.release();});
  }
  /** Turns the view by everything the pointer did since the last drawn frame. The frame loop calls it, so no picture shows a stale view. */
  flushLook():void{
    const delta=this.lookFilter.consume();
    if(this.locked&&(delta.x!==0||delta.y!==0))this.onLook(delta.x,delta.y);
  }
  private resetLook(){
    this.lookFilter.clear();
  }
  /** A second key for one action, for as long as the player has not given that key other work. */
  second:{of:string;also:string}|null=null;
  down(...keys:string[]) {const s=this.second;return keys.some(k=>this.keys.has(k)||!!s&&k===s.of&&this.keys.has(s.also));}
  async lock() {this.lockWanted=true;try {await this.canvas.requestPointerLock();this.lastLockError=null;}catch(error) {this.lastLockError=error instanceof Error?`${error.name}: ${error.message}`:String(error);console.warn('[Tideland] Pointer Lock request failed',this.lastLockError);}}
  release(){this.lockWanted=false;if(document.pointerLockElement)document.exitPointerLock();this.keys.clear();this.resetLook();}
  dispose(){this.resetLook();this.handlers.forEach(fn=>fn());}
}
