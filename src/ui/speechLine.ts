/** One line that somebody says, with the name above it. */
export class SpeechLine{
  private readonly root=document.createElement('div');private left=0;
  constructor(parent:HTMLElement){this.root.className='speech-line';this.root.hidden=true;this.root.setAttribute('aria-live','polite');this.root.append(document.createElement('b'),document.createElement('span'));parent.append(this.root);}
  say(name:string,text:string):void{this.root.children[0]!.textContent=name;this.root.children[1]!.textContent=text;this.root.hidden=false;this.left=2.4+text.length*.055;}
  update(dt:number):void{if(this.left>0&&(this.left-=dt)<=0)this.root.hidden=true;}
  get text():string{return this.root.hidden?'':this.root.textContent??'';}
  dispose():void{this.root.remove();}
}
