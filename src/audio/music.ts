import {seededRandom} from './spatial';

/**
 * Music of the island. Nothing is a recording: short pieces are written note by note from the mood of the place and played by six instruments that the
 * game renders itself (`music.*` in `cues.ts`). Between two pieces there are minutes of silence, so that the island is heard more than the music.
 */
export type Mood='calm'|'coast'|'night'|'winter'|'below'|'danger';
export const MOOD_NAMES=['calm','coast','night','winter','below','danger'] as const satisfies readonly Mood[];
export type Instrument='felt'|'bow'|'glass'|'low'|'reed'|'drum';
/** The pitch each instrument is rendered at. */
export const INSTRUMENT_HZ:Readonly<Record<Instrument,number>>={felt:330,bow:220,glass:880,low:82.41,reed:440,drum:62};
export interface MusicNote{at:number;instrument:Instrument;hz:number;gain:number;pan:number}
export interface MusicPiece{mood:Mood;seconds:number;notes:readonly MusicNote[]}
export interface MusicMoment{daylight:number;biome:string;/** Snow lying here, 0 to 1. */snow:number;/** Metres below the ground. */below:number;/** Under the sea or in a room there. */sea:boolean;threat:boolean}

/** Fade between two moods; the silence between two pieces; how far the music steps back from a loud sound (half the pressure is 6 dB). */
export const MUSIC={fade:7,silence:[90,180] as const,first:[20,45] as const,duck:.5,settle:6} as const;
interface Style{root:number;scale:readonly number[];chords:readonly number[];bar:number;bars:number;lead:Instrument;second:Instrument;/** Share of beats with a note of the tune. */dense:number;octave:number;pulse?:boolean}
const STYLE:Readonly<Record<Mood,Style>>={
  calm:{root:146.83,scale:[0,2,4,7,9],chords:[0,3,1,4],bar:4.8,bars:16,lead:'felt',second:'reed',dense:.42,octave:1},
  coast:{root:130.81,scale:[0,2,4,6,7,9,11],chords:[0,1,4,0],bar:5.4,bars:14,lead:'reed',second:'felt',dense:.34,octave:1},
  night:{root:110,scale:[0,3,5,7,10],chords:[0,2,3,1],bar:6,bars:13,lead:'glass',second:'felt',dense:.26,octave:2},
  winter:{root:123.47,scale:[0,2,3,7,8],chords:[0,3,2,0],bar:6.2,bars:13,lead:'glass',second:'reed',dense:.30,octave:2},
  below:{root:73.42,scale:[0,1,5,7,8],chords:[0,1,0,3],bar:7,bars:11,lead:'felt',second:'glass',dense:.18,octave:1},
  danger:{root:98,scale:[0,1,3,7,8],chords:[0,0,1,0],bar:2.6,bars:20,lead:'low',second:'bow',dense:.30,octave:0,pulse:true},
};
export function moodOf(m:MusicMoment):Mood{
  if(m.threat)return 'danger';if(m.below>5||m.sea)return 'below';if(m.snow>.4)return 'winter';if(m.daylight<.2)return 'night';return m.biome==='COAST'?'coast':'calm';
}
const pitch=(s:Style,degree:number,octave:number):number=>{const n=s.scale.length,d=((degree%n)+n)%n;return s.root*2**(octave+Math.floor(degree/n)+s.scale[d]!/12);};
/** Writes one piece: held chords, a deep note under every second one and a tune that comes back changed. */
export function compose(mood:Mood,seed:number):MusicPiece{
  const s=STYLE[mood],random=seededRandom(seed),notes:MusicNote[]=[],beat=s.bar/4,pan=()=>(random()-.5)*.9,late=()=>random()*.05;
  const add=(at:number,instrument:Instrument,hz:number,gain:number,side=pan())=>{let h=hz;const base=INSTRUMENT_HZ[instrument];while(h>base*2.02)h/=2;while(h<base*.49)h*=2;notes.push({at,instrument,hz:h,gain,pan:side});};
  const tune=():{beat:number;step:number}[]=>{let step=Math.floor(random()*3);const out:{beat:number;step:number}[]=[];for(let b=0;b<8;b++)if(random()<s.dense*(b%2?.8:1.25)){out.push({beat:b,step});step+=random()<.72?(random()<.5?-1:1):(random()<.5?-2:3);step=Math.max(-1,Math.min(6,step));}return out.length?out:[{beat:0,step}];};
  const a=tune(),b=tune(),shift=Math.floor(random()*s.chords.length);
  for(let i=0;i<s.bars;i++){
    const at=i*s.bar,chord=s.chords[(i+(i>=s.bars/2?shift:0))%s.chords.length]!,/* softly in, fullest after the middle, softly out */arc=Math.min(1,.45+i/s.bars*1.2,(s.bars-i)/3),end=i===s.bars-1;
    if(i%(s.pulse?2:1)===0){add(at+late(),'bow',pitch(s,chord,0),.62*arc,-.35);add(at+.2+late(),'bow',pitch(s,chord+2,0),.48*arc,.35);if(random()<.5)add(at+beat*2,'bow',pitch(s,chord+4,0),.34*arc);}
    if(i%2===0)add(at,'low',pitch(s,chord,-1),.8*arc,0);
    if(s.pulse)for(const [q,g] of [[0,1],[1.5,.55],[2,.8],[3.25,.45]] as const)add(at+q*beat,'drum',INSTRUMENT_HZ.drum*(q===3.25?1.12:1),g*arc,0);
    // The tune lasts two bars and rests for two; the second instrument answers it.
    if(i%2===0&&i>0&&!end){const phrase=Math.floor(i/2)%4,line=phrase===2?b:a,answer=phrase===3;if(phrase===1&&random()<.4)continue;for(const n of line){if(at+n.beat*beat>(s.bars-1)*s.bar)break;const hz=pitch(s,chord+n.step+(phrase===1&&n.beat>4?1:0),s.octave);add(at+n.beat*beat+late(),answer?s.second:s.lead,hz,(.72+random()*.28)*arc);if(s.lead==='felt'&&n.beat===0)add(at+late(),'felt',hz/2,.4*arc);}}
    if(end){add(at,s.second==='bow'?'low':s.second,pitch(s,0,s.octave),.6*arc);}
  }
  notes.sort((x,y)=>x.at-y.at);return{mood,seconds:s.bars*s.bar+6,notes};
}
export interface MusicOutput{/** Plays a note `after` seconds from now in the voice of a piece. */note(voice:number,note:MusicNote,after:number):void;/** Fades a piece out. */fade(voice:number,seconds:number):void}
/** Decides when there is music and which. Looks one second ahead, so a slow frame never delays a note. */
export class MusicDirector{
  private readonly random:()=>number;private piece:MusicPiece|null=null;private at=0;private next=0;private voice=0;private wait:number;private mood:Mood='calm';private other=0;private last:Mood|null=null;
  constructor(private readonly out:MusicOutput,seed=0x51de){this.random=seededRandom(seed);this.wait=this.between(MUSIC.first);}
  private between(r:readonly [number,number]):number{return r[0]+this.random()*(r[1]-r[0]);}
  get playing():Mood|null{return this.piece?.mood??null;}
  get silence():number{return this.piece?0:this.wait;}
  private held=false;
  /** Starts a piece at once; a held one is played to its end wherever the listener goes. */
  play(mood:Mood,hold=false):void{this.stop();this.held=hold;this.mood=this.last=mood;this.piece=compose(mood,Math.floor(this.random()*0x7fffffff));this.at=this.next=0;this.voice++;}
  stop(seconds:number=MUSIC.fade):void{if(this.piece)this.out.fade(this.voice,seconds);this.piece=null;this.other=0;}
  update(dt:number,moment:MusicMoment):void{
    const mood=moodOf(moment);
    if(this.piece){
      // Another mood has to last before the music follows it; danger is heard at once and leaves slowly.
      this.other=mood===this.mood?0:this.other+dt;const patience=mood==='danger'?.4:this.mood==='danger'?9:MUSIC.settle;
      if(this.other>patience&&!this.held){const fled=this.mood==='danger';if(fled){this.stop();this.wait=this.between(MUSIC.silence)*.5;}else this.play(mood);if(!this.piece)return;}
      this.at+=dt;const notes=this.piece.notes;while(this.next<notes.length&&notes[this.next]!.at<this.at+1){const n=notes[this.next++]!;this.out.note(this.voice,n,Math.max(0,n.at-this.at));}
      if(this.at>this.piece.seconds){this.piece=null;this.wait=this.between(MUSIC.silence);}return;
    }
    this.wait-=dt;if(mood==='danger'){this.other+=dt;if(this.other>.8&&(this.last!=='danger'||this.wait<40))this.play(mood);return;}
    this.other=0;if(this.wait<=0)this.play(mood);
  }
}
