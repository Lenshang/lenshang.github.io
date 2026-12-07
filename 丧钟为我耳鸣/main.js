'use strict';
/* =====================================================================
   丧钟为我耳鸣 · 纯前端 PV 引擎
   WebAudio 频谱/节拍驱动 · WebGL 星云涟漪背景 · Canvas2D 粒子与文字
   ===================================================================== */

/* ---------------- 0. 工具 ---------------- */
const clamp = (v,a,b)=>v<a?a:v>b?b:v;
const lerp  = (a,b,k)=>a+(b-a)*k;
const rand  = (a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const easeOutCubic = x=>1-Math.pow(1-clamp(x,0,1),3);
const easeOutBack  = x=>{x=clamp(x,0,1);const c=1.70158;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2);};
const hash01 = n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
const $ = s=>document.querySelector(s);
const fmt = t=>{t=Math.max(0,t|0);return String((t/60)|0).padStart(2,'0')+':'+String(t%60).padStart(2,'0');};

/* ---------------- 1. LRC(内嵌兜底,优先读 assets/lyrics.lrc) ---------------- */
const LRC_FALLBACK = `[ti: 丧钟为我耳鸣]
[tool: 歌词滚动姬 https://lrc-maker.github.io]
[00:11.703]
[00:20.082] scream
[00:25.250] or wait
[00:30.546] all the time fade away
[00:40.996]
[01:04.759] 停 你该就位
[01:14.846] 让一切行将坍缩的膨胀的
[01:20.252] 都成为 机会
[01:25.342] 世界为了谁
[01:35.654] 诞生了鬼斧的人造的意兴湍飞
[01:46.035]
[01:47.250] 啊————
[01:57.690] its my way
[02:06.263]
[02:06.751] 停 所谓 天命际 会
[02:16.809] 海在蒸发 梦在破碎
[02:21.857] 此时开花 对是不对
[02:27.174] 我不睡
[02:31.461] 耳鼓频传惊雷
[02:37.497] 看也不见 去也无归
[02:42.530] 海枯石烂 妄徒伤悲
[02:47.795] 我不落泪 我在体会
[02:54.051]
[02:54.411] 盘古烂醉
[02:56.000] 和混沌举杯
[02:58.658] 定义新人类
[03:03.885] 我又怎能退位
[03:08.152]
[03:08.543] 时间不多
[03:09.265] 现在起
[03:09.675] 最好就
[03:10.127] 听我的
[03:10.520] 演说
[03:11.435] 这是场
[03:11.851] 大变革
[03:12.274] 失与得
[03:12.748] 哪个多
[03:13.536] 无机质
[03:14.000] 暴动着
[03:14.460] 存在感
[03:14.863] 在瑟缩
[03:16.988] ai 与 爱
[03:18.212] 困 惑
[03:20.060] 我是谁
[03:20.513] 谁是我
[03:20.873] 害了谁又害了我
[03:23.864] 舞台灯
[03:25.136] 交相攻破
[03:25.847] 幻灭在穿梭
[03:26.774] 碰巧我
[03:27.188] 千载难逢
[03:27.607] 运气不错
[03:30.803] keep it real
[03:31.224] 该保持
[03:32.012] 醒着
[03:32.584] 蜂鸣的耳朵
[03:33.261] 越狭小
[03:33.655] 越宽阔
[03:34.106] 越超神
[03:34.589] 超负荷
[03:35.057] 越是快乐
[03:37.714]
[03:48.400] 无所谓 天命安慰
[03:58.548] 海在蒸发 梦在破碎
[04:03.687] 只剩苹果 兀自甜美
[04:08.826] 我不会
[04:13.044] 率先俯首下跪
[04:19.112] 沧海失色 日月脱轨
[04:24.288] 丧钟为我 一声风吹
[04:29.465] fade away`;

function parseLRC(text){
  const out=[];
  for(const raw of text.split(/\r?\n/)){
    const stamps=[...raw.matchAll(/\[(\d{1,2}):(\d{1,2}(?:\.\d{1,3})?)\]/g)];
    if(!stamps.length) continue;
    const content=raw.replace(/\[[^\]]*\]/g,'').trim();
    if(!content) continue;                       // 空行只是段落标记
    for(const m of stamps) out.push({t:+m[1]*60+ +m[2], text:content});
  }
  out.sort((a,b)=>a.t-b.t);
  return out;
}

/* ---------------- 2. 场景 / 编排 ---------------- */
/* accent:[r,g,b] 0~1 */
const SCENES=[
  {t:0,       name:'prologue', label:'序 · 丧钟',   accent:[.79,.64,.15], grid:0,  glitch:0,   gold:.75, star:.5,  spectrum:0,   embers:55,  zoom:1.03, rays:0,  slices:0,  bars:0,   meter:0,   rot:0, beat:.4},
  {t:11.703,  name:'intro',    label:'引 · 悬置',   accent:[.72,.6,.2],   grid:0,  glitch:0,   gold:.5,  star:.7,  spectrum:0,   embers:70,  zoom:1.02, rays:0,  slices:0,  bars:0,   meter:0,   rot:0, beat:.22},
  {t:20.082,  name:'whisper',  label:'低语',        accent:[.55,.62,.7],  grid:0,  glitch:0,   gold:0,   star:.8,  spectrum:0,   embers:80,  zoom:1.03, rays:0,  slices:0,  bars:0,   meter:0,   rot:0, beat:.3},
  {t:40.996,  name:'build',    label:'INTRO 高潮',  accent:[.85,.12,.1],  grid:.7, glitch:.4,  gold:.15, star:.15, spectrum:0,   embers:50,  zoom:1.06, rays:.9, slices:0,  bars:.85, meter:1,   rot:0, beat:1},
  {t:64.759,  name:'verse',    label:'ACT I 就位',  accent:[.8,.10,.12],  grid:.55,glitch:0,   gold:0,   star:.22, spectrum:0,   embers:60,  zoom:1.03, rays:0,  slices:0,  bars:.35, meter:.45, rot:0, beat:.85},
  {t:106.035, name:'preburst', label:'决堤',        accent:[.92,.5,.18],  grid:.8, glitch:.15, gold:.2,  star:.2,  spectrum:.5,  embers:80,  zoom:1.06, rays:.5, slices:0,  bars:.4,  meter:0,   rot:0, beat:1},
  {t:117.690, name:'calm',     label:'余烬',        accent:[.8,.66,.22],  grid:0,  glitch:0,   gold:.6,  star:.6,  spectrum:.25, embers:60,  zoom:1.02, rays:0,  slices:0,  bars:0,   meter:0,   rot:0, beat:.3},
  {t:126.263, name:'verse2',   label:'ACT I~II',    accent:[.8,.12,.14],  grid:.4, glitch:0,   gold:.15, star:.2,  spectrum:.6,  embers:70,  zoom:1.04, rays:0,  slices:0,  bars:.4,  meter:.6,  rot:0, beat:.9},
  {t:174.051, name:'rap',      label:'ACT II 混沌', accent:[.16,.9,.9],   grid:.25,glitch:1,   gold:0,   star:0,   spectrum:.35, embers:0,   zoom:1.05, rays:.35,slices:.7, bars:0,   meter:0,   rot:1, beat:1},
  {t:217.714, name:'break',    label:'换气',        accent:[.5,.5,.6],    grid:.1, glitch:.2,  gold:.2,  star:.5,  spectrum:.2,  embers:55,  zoom:1.02, rays:0,  slices:0,  bars:0,   meter:0,   rot:0, beat:.3},
  {t:228.400, name:'final',    label:'ACT III 丧钟',accent:[.92,.72,.25], grid:.3, glitch:0,   gold:1,   star:.4,  spectrum:.7,  embers:95,  zoom:1.05, rays:.4, slices:0,  bars:.3,  meter:.8,  rot:0, beat:1},
  {t:269.465, name:'outro',    label:'风吹',        accent:[.8,.66,.22],  grid:0,  glitch:0,   gold:.6,  star:.6,  spectrum:0,   embers:40,  zoom:1.02, rays:0,  slices:0,  bars:0,   meter:0,   rot:0, beat:.3},
];
/* 140 BPM · 6/4 拍:一拍 0.4286s,一小节 6 拍 2.571s */
const BPM=140, BEAT=60/BPM, MEASURE=BEAT*6;
const BUILD_T0=40.996, BUILD_T1=64.759;   /* INTRO 高潮 build → drop 入口 */
let beatN=0, buildK=0, buildNext=0, dropDone=false;
/* 每场景脉冲闪光的颜色 */
const FLASH_COL={rap:[.45,.95,1], verse:[1,.75,.7], verse2:[1,.75,.7], build:[1,.6,.5],
  preburst:[1,.9,.8], final:[1,.88,.66], default:[1,.96,.9]};
const CHAPTERS=[
  {t:57.5,  act:'ACT I',   zh:'就　位', en:'TAKE YOUR POSITION, THE STAGE IS YOURS'},
  {t:173.3, act:'ACT II',  zh:'混　沌', en:'PANGU DRUNK, RAISES A TOAST TO CHAOS'},
  {t:223.5, act:'ACT III', zh:'丧　钟', en:'THE BELL TOLLS FOR ME'},
];
const STYLE_OVR={'107.250':'huge','117.690':'whisper2','264.288':'bell','269.465':'fade'};
const TOLLS=[1.35,5.7,9.9];                 // 序章钟声涟漪
const CIRCLE_TEXT='FOR WHOM THE BELL TOLLS · 丧钟为我耳鸣 · ';

let LINES=[], LYRIC_CHARS='', DURATION=280;

function sceneAt(t){ let s=SCENES[0]; for(const x of SCENES){ if(x.t<=t) s=x; else break; } return s; }

function buildTimeline(){
  LINES=parseLRC(currentLRC);
  for(let i=0;i<LINES.length;i++){
    const L=LINES[i];
    L.next = i+1<LINES.length ? LINES[i+1].t : L.t+8;
    const ovr=STYLE_OVR[L.t.toFixed(3)];
    const sc=sceneAt(L.t);
    let st=ovr || ({whisper:'whisper',verse:'center',verse2:'duo',rap:'slam',final:'duo',calm:'whisper2'}[sc.name] || 'center');
    if(st==='duo'){ const p=L.text.split(' ');
      if(!(p.length===2 && p[0].length>=2 && p[1].length>=2)) st='center'; }
    L.style=st;
    L.alt=(i%2?1:-1)*(L.text.length<=8?.1:0);   /* 短句左右交替,避免每行都死板居中 */
    const gap=L.next-L.t;
    L.dur = ({whisper:Math.min(gap*.92,5.5), whisper2:Math.min(gap*.8,6),
      center:clamp(gap*.9,2.4,7.5), duo:clamp(gap*.92,2.6,7.5),
      slam:clamp(gap*.55,.3,1.35), huge:Math.min(gap*.6,6.5),
      bell:Math.min(gap,5.2), fade:5.6})[st]||4;
  }
  LYRIC_CHARS=[...new Set(LINES.map(l=>l.text).join('').replace(/\s/g,''))].join('');
  DURATION = AudioEng.buffer ? AudioEng.buffer.duration : 280;
}

/* ---------------- 3. 全局状态 ---------------- */
const S={started:false,W:2,H:2,dpr:1,t:0,cheap:false,exportMode:false,
  cur:{grid:0,glitch:0,gold:.7,star:.5,spectrum:0,embers:55,zoom:1.03,rays:0,slices:0,bars:0,meter:0},
  acc:[.79,.64,.15],flashCol:[1,.96,.9],
  flashV:0,shake:0,fade:0,shakeX:0,shakeY:0,
  punch:0,glowTxt:0,rot:0,effZoom:1,meterSeg:-1,meterT:-9,buildK:0};

/* ---------------- 4. 音频引擎 ---------------- */
const AudioEng={
  ctx:null,buffer:null,src:null,gain:null,analyser:null,recDest:null,
  playing:false,offset:0,startAt:0,manualStop:false,
  async init(){
    this.ctx=new (window.AudioContext||window.webkitAudioContext)();
    await this.ctx.resume();
    this.gain=this.ctx.createGain();
    this.analyser=this.ctx.createAnalyser();
    this.analyser.fftSize=2048; this.analyser.smoothingTimeConstant=.55;
    this.recDest=this.ctx.createMediaStreamDestination();
    this.gain.connect(this.analyser); this.analyser.connect(this.ctx.destination);
    this.gain.connect(this.recDest);
    const resp=await fetch('assets/song.mp3');
    if(!resp.ok) throw new Error('mp3 加载失败 '+resp.status);
    const ab=await resp.arrayBuffer();
    this.buffer=await this.ctx.decodeAudioData(ab);
  },
  t(){ return this.playing ? this.ctx.currentTime-this.startAt : this.offset; },
  play(at){
    at=at??this.offset; at=clamp(at,0,this.duration());
    this.stopSrc();
    const s=this.ctx.createBufferSource(); s.buffer=this.buffer; s.connect(this.gain);
    s.start(0,at);
    this.src=s; this.startAt=this.ctx.currentTime-at;
    this.playing=true; this.manualStop=false;
    s.onended=()=>{ if(s!==this.src||this.manualStop) return;   // 只认当前节点的自然结束
      this.playing=false; this.offset=this.duration();
      if(Rec.active){ setTimeout(stopExport,1400); }
      else { toast('播放结束 · 按 R 重播'); setPlayIcon(); }
    };
  },
  pause(){ if(!this.playing) return; this.offset=this.t(); this.stopSrc(); this.playing=false; setPlayIcon(); },
  stopSrc(){ if(this.src){ this.manualStop=true; try{this.src.stop();}catch(e){} try{this.src.disconnect();}catch(e){} this.src=null; } },
  duration(){ return this.buffer?this.buffer.duration:280; },
  seek(at){
    this.offset=clamp(at,0,this.duration());
    if(this.playing||S.started) this.play(this.offset);
    onSeek();
  },
};

/* 频段 + 起搏检测 */
const Bands={freq:null,wave:null,bass:0,mid:0,treble:0,rms:0,fast:0,slow:0,onset:0,lastOnset:-9,silent:0,useFallback:false};
function audioTick(dt,t){
  const a=AudioEng.analyser;
  if(a && AudioEng.playing){
    if(!Bands.freq){ Bands.freq=new Uint8Array(a.frequencyBinCount); Bands.wave=new Uint8Array(a.fftSize); }
    a.getByteFrequencyData(Bands.freq); a.getByteTimeDomainData(Bands.wave);
    let b=0; for(let i=1;i<=9;i++)   b+=Bands.freq[i];   b/=9*255;
    let m=0; for(let i=10;i<=80;i++) m+=Bands.freq[i];  m/=71*255;
    let tr=0;for(let i=120;i<=400;i++)tr+=Bands.freq[i];tr/=281*255;
    let rms=0; for(let i=0;i<Bands.wave.length;i+=4){const v=(Bands.wave[i]-128)/128; rms+=v*v;}
    rms=Math.sqrt(rms/(Bands.wave.length/4));
    Bands.bass=b; Bands.mid=m; Bands.treble=tr; Bands.rms=rms;
    Bands.fast=Bands.fast*.68+b*.32; Bands.slow=Bands.slow*.985+b*.015;
    if(b<.001&&m<.001&&rms<.001){ if(++Bands.silent>150) Bands.useFallback=true; } else { Bands.silent=0; Bands.useFallback=false; }
  } else {
    Bands.bass*=.9; Bands.mid*=.9; Bands.treble*=.9; Bands.rms*=.9;
    Bands.fast*=.9; Bands.slow*=.95;
  }
  if(Bands.useFallback){
    let e=.1; for(const L of LINES){ const d=t-L.t; if(d>=0&&d<2) e=Math.max(e,sceneEnvW(L)*Math.exp(-d/.7)); }
    Bands.bass=e; Bands.mid=e*.7; Bands.treble=e*.5; Bands.rms=e*.6;
    if(Bands.fast>Bands.slow*1.3+.02 && t-Bands.lastOnset>.2){ Bands.lastOnset=t; Bands.onset=clamp((Bands.fast-Bands.slow)*4,.3,1); Events.beat(Bands.onset); }
  } else if(Bands.fast>Bands.slow*1.32+.018 && Bands.bass>.05 && t-Bands.lastOnset>.16){
    Bands.lastOnset=t; Bands.onset=clamp((Bands.fast-Bands.slow)*4,.25,1); Events.beat(Bands.onset);
  }
  Bands.onset*=Math.pow(.001,dt);
}
function sceneEnvW(L){ return ({rap:.9,verse2:.7,verse:.6,final:.8,preburst:1.2,build:1})[sceneAt(L.t).name]||.25; }

/* ---------------- 5. WebGL 背景 ---------------- */
const VERT=`attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FRAG=`
precision highp float;
uniform vec2 uRes;uniform float uTime,uBass,uMid,uTreble,uEnergy;
uniform float uGrid,uGlitch,uGold,uStar,uFlash,uFade,uZoom,uCheap;
uniform float uRays,uSlices,uRot;
uniform vec2 uShake;uniform vec3 uAccent,uFlashCol;uniform vec4 uRip[8];
float hash(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);
float a=hash(i);float b=hash(i+vec2(1.,0.));float c=hash(i+vec2(0.,1.));float d=hash(i+vec2(1.,1.));
return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float fbm(vec2 p){float v=0.;float a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;
uv/=uZoom; uv+=uShake;
float cr_=cos(uRot),sr_=sin(uRot); uv=mat2(cr_,sr_,-sr_,cr_)*uv;
if(uSlices>.003){
  float band=floor((uv.y+.5)*22.0);
  float seed=floor(uTime*11.0);
  float n1=hash(vec2(band,seed));
  if(n1>1.0-uSlices*.5) uv.x+=(hash(vec2(band*1.7,seed+2.0))-.5)*.16*uSlices;
}
vec2 disp=vec2(0.);float ring=0.;
for(int i=0;i<8;i++){
  vec4 r=uRip[i];float age=uTime-r.z;
  if(age<0.0||age>4.0||r.w<=0.001)continue;
  vec2 d=uv-r.xy;float L=length(d);float rd=age*.5;
  float w=exp(-pow((L-rd)*5.5,2.))*exp(-age*.9)*r.w;
  disp+=(L>1e-4?d/L:vec2(0.))*w*.045*(.4+uBass*1.2);
  ring+=w;}
vec2 uvw=uv+disp;
float t=uTime*.06;
vec2 p=uvw*1.7+vec2(0.,-t*.35);
float wp=fbm(p*1.3+vec2(t*.7,-t*.4));
float f=fbm(p+wp*1.25+vec2(t*.25,0.));
float shift=uGlitch*(.010+.028*uEnergy)+ring*.008;
float fr=f;float fb2=f;
if(uCheap<.5){
  fr=fbm(p+wp*1.25+vec2(t*.25,0.)+vec2(shift,shift*.6));
  fb2=fbm(p+wp*1.25+vec2(t*.25,0.)-vec2(shift,shift*.45));}
vec3 col=vec3(0.);
vec3 deep=uAccent*uAccent*.8+.02;
col+=deep*smoothstep(.42,1.0,f)*(.5+.9*uEnergy);
col+=uAccent*pow(fr,3.5)*(.7+1.6*uMid);
col+=vec3(1.,.82,.45)*pow(f,4.)*uGold*1.1;
col+=(fr-f)*vec3(1.,.12,.2)*uGlitch*2.2;
col+=(fb2-f)*vec3(.1,.85,1.)*uGlitch*2.2;
vec2 sp=uvw*3.2+vec2(13.7);vec2 id=floor(sp);vec2 g=fract(sp)-.5;
float h=hash(id);
vec2 off=vec2(hash(id+1.3),hash(id+2.7))-.5;
float star=smoothstep(.996,1.,h)*smoothstep(.28,.05,length(g-off*.6));
col+=vec3(.85,.9,1.)*star*(.3+1.4*uTreble)*uStar;
if(uGrid>.002){
  vec2 gp=uvw*5.0;vec2 gf=abs(fract(gp-.5)-.5);
  float ln=smoothstep(.09,.015,min(gf.x,gf.y));
  col+=uAccent*ln*uGrid*(.10+.45*uBass)*exp(-length(uvw)*.9);}
if(uRays>.003){
  float ang=atan(uvw.y,uvw.x);
  float rr=length(uvw);
  float ray=pow(.5+.5*sin(ang*16.0+uTime*.6+fbm(vec2(ang*3.0,uTime*.25))*4.0),3.0);
  col+=uAccent*ray*uRays*exp(-rr*1.1)*(.35+uBass*.9);
}
col+=uAccent*ring*.55+vec3(1.,.95,.85)*ring*ring*.22;
float vg=smoothstep(1.45,.32,length(uv));
col*=.22+.78*vg;
col=mix(col,clamp(uFlashCol,0.,1.),clamp(uFlash,0.,1.)*.9);
col*=1.-clamp(uFade,0.,1.);
col+=(hash(gl_FragCoord.xy+fract(uTime)*7.13)-.5)*.045;
gl_FragColor=vec4(col,1.);}`;

const GL={cv:null,gl:null,u:{},rips:[],ok:false,
  add(x,y,amp){ this.rips.push([x,y,S.t,amp]); if(this.rips.length>8) this.rips.shift(); }};
function glInit(){
  GL.cv=$('#gl');
  const gl=GL.cv.getContext('webgl',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if(!gl){ console.warn('无 WebGL'); return; }
  const mk=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); return sh;};
  const pr=gl.createProgram();
  gl.attachShader(pr,mk(gl.VERTEX_SHADER,VERT)); gl.attachShader(pr,mk(gl.FRAGMENT_SHADER,FRAG));
  gl.linkProgram(pr); gl.useProgram(pr);
  const buf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(pr,'a');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  for(const n of ['uRes','uTime','uBass','uMid','uTreble','uEnergy','uGrid','uGlitch','uGold','uStar','uFlash','uFade','uZoom','uCheap','uShake','uAccent','uRays','uSlices','uRot','uFlashCol'])
    GL.u[n]=gl.getUniformLocation(pr,n);
  GL.u.uRip=gl.getUniformLocation(pr,'uRip')||gl.getUniformLocation(pr,'uRip[0]');
  GL.gl=gl; GL.ok=true;
}
function glDraw(){
  if(!GL.ok) return;
  const gl=GL.gl,u=GL.u;
  gl.viewport(0,0,GL.cv.width,GL.cv.height);
  const flat=new Float32Array(32); GL.rips.forEach((r,i)=>flat.set(r,i*4));
  gl.uniform2f(u.uRes,GL.cv.width,GL.cv.height);
  gl.uniform1f(u.uTime,S.t);
  gl.uniform1f(u.uBass,Bands.bass); gl.uniform1f(u.uMid,Bands.mid);
  gl.uniform1f(u.uTreble,Bands.treble); gl.uniform1f(u.uEnergy,clamp(Bands.rms*2.2+Bands.bass*.4,0,1));
  gl.uniform1f(u.uGrid,S.cur.grid); gl.uniform1f(u.uGlitch,S.cur.glitch);
  gl.uniform1f(u.uGold,S.cur.gold); gl.uniform1f(u.uStar,S.cur.star);
  gl.uniform1f(u.uFlash,S.flashV); gl.uniform1f(u.uFade,S.fade);
  gl.uniform1f(u.uZoom,S.effZoom); gl.uniform1f(u.uCheap,S.cheap?1:0);
  gl.uniform2f(u.uShake,S.shakeX/S.H,S.shakeY/S.H);
  gl.uniform3f(u.uAccent,S.acc[0],S.acc[1],S.acc[2]);
  gl.uniform3f(u.uFlashCol,S.flashCol[0],S.flashCol[1],S.flashCol[2]);
  gl.uniform1f(u.uRays,S.cur.rays); gl.uniform1f(u.uSlices,S.cur.slices);
  gl.uniform1f(u.uRot,S.rot);
  gl.uniform4fv(u.uRip,flat);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
}

/* ---------------- 6. Canvas2D:粒子 / 圆环 / 字雨 ---------------- */
const fxcv=$('#fx'), fx=fxcv.getContext('2d');
const Parts=[], Rings2=[], Glyphs=[];
function scr2uv(x,y){ return [(x-S.W/2)/S.H,(S.H/2-y)/S.H]; }

function spawnSparks(n,x,y,pow=1){
  for(let i=0;i<n;i++){ const a=rand(Math.PI*2), sp=rand(80,420)*(.6+pow);
    Parts.push({type:'spark',x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,age:0,life:rand(.4,1.1),size:rand(1,3)});
  }
}
function spawnShard(){
  const y=rand(S.H*.15,S.H*.85), ltr=Math.random()<.5;
  Parts.push({type:'shard',x:ltr?-40:S.W+40,y,vx:(ltr?1:-1)*rand(500,1100),vy:rand(-30,30),age:0,life:rand(.5,.9),
    col:Math.random()<.5?'rgba(40,230,230,':'rgba(255,60,160,'});
}
/* build 段:向心汇聚光矢(吸入感) */
function spawnPull(n,k=1){
  if(k<=0) return;
  for(let i=0;i<n;i++){
    Parts.push({type:'pull',ang:rand(Math.PI*2),r:Math.max(S.W,S.H)*.65,
      vr:rand(160,420)*(.5+k),age:0,life:9,
      col:Math.random()<.72?'rgba(255,80,60,':'rgba(255,225,205,'});
  }
}
function addRing(x,y,maxR,colPrefix,lw,dur,delay=0){ Rings2.push({x,y,t0:S.t+delay,maxR,col:colPrefix,lw,dur}); if(Rings2.length>14) Rings2.shift(); }
function initGlyphs(){
  if(Glyphs.length||!LYRIC_CHARS) return;
  for(let i=0;i<38;i++) Glyphs.push({x:rand(S.W),y:rand(S.H),vy:rand(26,90),c:LYRIC_CHARS[(Math.random()*LYRIC_CHARS.length)|0],s:rand(11,30),a:rand(.05,.13),ph:rand(9)});
}
function updParts(dt,t){
  const emTarget=S.cur.embers;
  let em=0; for(const p of Parts) if(p.type==='ember') em++;
  if(em<emTarget && Math.random()<.3)
    Parts.push({type:'ember',x:rand(S.W),y:S.H+12,vy:-rand(9,32),ph:rand(9),age:0,life:rand(10,18),size:rand(1,2.6)});
  if(S.cur.glitch>.4) initGlyphs();
  for(let i=Parts.length-1;i>=0;i--){ const p=Parts[i]; p.age+=dt;
    if(p.type==='pull'){
      p.r-=p.vr*dt; p.vr+=(900+1700*buildK)*dt;
      if(p.r<40){ Parts.splice(i,1); }
      continue;
    }
    if(p.type==='spark'){ p.x+=p.vx*dt; p.y+=p.vy*dt; p.vx*=.985; p.vy=p.vy*.985+140*dt; }
    else if(p.type==='ember'){ p.y+=p.vy*dt; p.x+=Math.sin(t*.6+p.ph)*14*dt; }
    else if(p.type==='shard'){ p.x+=p.vx*dt; p.y+=p.vy*dt; }
    if(p.age>p.life||p.y<-30||p.x<-60||p.x>S.W+60) Parts.splice(i,1);
  }
  for(let i=Rings2.length-1;i>=0;i--) if(t>Rings2[i].t0+Rings2[i].dur) Rings2.splice(i,1);
}
function drawParts(t){
  for(const g of Glyphs){ if(S.cur.glitch<.35) continue;
    g.y+=g.vy*(1/60); if(g.y>S.H+30){ g.y=-30; g.x=rand(S.W); g.c=LYRIC_CHARS[(Math.random()*LYRIC_CHARS.length)|0]; }
    fx.font=`900 ${g.s}px "Noto Sans SC","Microsoft YaHei",sans-serif`;
    fx.fillStyle=`rgba(120,220,225,${g.a*S.cur.glitch})`;
    fx.fillText(g.c,g.x,g.y);
  }
  for(const p of Parts){ const k=1-p.age/p.life;
    if(p.type==='spark'){
      fx.fillStyle=`rgba(${S.acc[0]*255|0},${S.acc[1]*255+60|0},${S.acc[2]*255+80|0},${.85*k})`;
      fx.fillRect(p.x-p.size/2,p.y-p.size/2,p.size,p.size);
    } else if(p.type==='ember'){
      fx.fillStyle=`rgba(220,180,100,${(.10+.16*Math.abs(Math.sin(p.ph+p.age*.7)))*Math.min(1,k*3)})`;
      fx.fillRect(p.x,p.y,p.size,p.size);
    } else if(p.type==='shard'){
      fx.strokeStyle=p.col+(.8*k)+')'; fx.lineWidth=1.4;
      fx.beginPath(); fx.moveTo(p.x,p.y); fx.lineTo(p.x-p.vx*.055,p.y-p.vy*.055); fx.stroke();
    } else if(p.type==='pull'){
      const x=S.W/2+Math.cos(p.ang)*p.r, y=S.H/2+Math.sin(p.ang)*p.r;
      const kk=clamp(p.r/(S.W*.6),0,1);
      fx.strokeStyle=p.col+(.75*kk)+')'; fx.lineWidth=1.6;
      fx.beginPath(); fx.moveTo(x,y);
      fx.lineTo(x+Math.cos(p.ang)*16,y+Math.sin(p.ang)*16); fx.stroke();
    }
  }
  for(const r of Rings2){ if(S.t<r.t0) continue;
    const k=(S.t-r.t0)/r.dur, e=easeOutCubic(k);
    fx.strokeStyle=r.col+((1-k)*.5)+')'; fx.lineWidth=r.lw*(1-k)+.5;
    fx.beginPath(); fx.arc(r.x,r.y,r.maxR*e,0,Math.PI*2); fx.stroke();
  }
}

/* ---------------- 7. 文字引擎 ---------------- */
const FF={
  serif:s=>`900 ${s}px "Noto Serif SC","Microsoft YaHei",serif`,
  sans :s=>`900 ${s}px "Noto Sans SC","Microsoft YaHei",sans-serif`,
  it   :s=>`italic 600 ${s}px "Cormorant Garamond","Times New Roman",serif`,
  cap  :s=>`700 ${s}px "Cinzel","Times New Roman",serif`,
};
const LOOK={
  center  :{fill:'#f2efe6',glow:16,gc:()=>cssAccent(), ff:'serif'},
  duo     :{fill:'#f2efe6',glow:18,gc:()=>cssAccent(), ff:'serif'},
  slam    :{fill:'#eafcff',glow:12,gc:()=>'rgba(40,230,230,', ff:'sans'},
  huge    :{fill:'#ffe7c2',glow:34,gc:()=>'rgba(255,150,60,', ff:'serif'},
  bell    :{fill:'#ffe2a0',glow:30,gc:()=>'rgba(255,205,110,',ff:'serif'},
  whisper :{fill:'#c9d2da',glow:9, gc:()=>'rgba(150,170,190,',ff:'it'},
  whisper2:{fill:'#e6d9ae',glow:16,gc:()=>'rgba(201,162,39,', ff:'it'},
  fade    :{fill:'#d8d2c4',glow:14,gc:()=>'rgba(201,162,39,', ff:'cap'},
};
function cssAccent(){ return `rgba(${S.acc[0]*255|0},${S.acc[1]*255|0},${S.acc[2]*255|0},`; }

const A=[], TR=[];
let CH=null, TITLE=null, titleDone=false;
let li=0, ci=0, ti=0, END_T0=-1;

function measureRun(str,size,ff,trackEm,spaceEm){
  fx.font=FF[ff](size);
  const items=[...str].map(c=>({c,w:fx.measureText(c).width}));
  let width=0; for(const it of items) width+= it.c===' '?spaceEm*size:it.w+trackEm*size;
  return {items,width};
}
function pushRun(R,run,size,cx,cy,trackEm,spaceEm,rot=0){
  let pen=cx-run.width/2;
  for(const it of run.items){
    const adv= it.c===' '?spaceEm*size:it.w+trackEm*size;
    if(it.c!==' ') R.chars.push({c:it.c,x:pen+adv/2,y:cy,s:size,rot,seed:Math.random(),
      delay:.038*R.chars.length,vx:0,vy:0});
    pen+=adv;
  }
}
function buildLayout(R){
  const W=S.W,H=S.H,M=R.mode; R.chars=[];
  if(M==='center'||M==='duo'||M==='bell'||M==='huge'||M==='fade'||M==='slam'){
    let size,track,spaceEm,ff=LOOK[M].ff,y=H*.5,rot=0,ax=W/2+(R.alt||0)*W,ay=y;
    if(M==='center'){ size=H*(R.text.length>13?.065:R.text.length>10?.075:.09); track=.14; spaceEm=.6; }
    else if(M==='duo'){ size=H*.085; track=.1; spaceEm=.9; }
    else if(M==='bell'){ size=H*.125; track=.12; spaceEm=1.1; }
    else if(M==='huge'){ size=H*.26; track=0; spaceEm=.5; y=H*.47; }
    else if(M==='fade'){ size=H*.11; track=.42; spaceEm=.5; }
    else { size=H*(R.text.length>6?.085:.12); track=.08; spaceEm=.6;
      const h=hash01(R.t0);
      ax=W*(.22+h*.56); ay=H*(.3+hash01(R.t0*2.3)*.4); rot=(hash01(R.t0*3.1)-.5)*.1; }
    const texts=M==='duo'? R.text.split(' '):[R.text];
    const gap=M==='duo'?size*1.1:0;
    let rs=texts.map(tx=>measureRun(tx,size,ff,track,spaceEm));
    let total=rs.reduce((a,r)=>a+r.width,0)+(rs.length-1)*gap;
    const maxW=W*.86;
    if(total>maxW){ size*=maxW/total;
      rs=texts.map(tx=>measureRun(tx,size,ff,track,spaceEm));
      total=rs.reduce((a,r)=>a+r.width,0)+(rs.length-1)*gap; }
    let x=ax-total/2;
    rs.forEach((r,i)=>{ pushRun(R,r,size,x+r.width/2,ay,track,spaceEm,rot); x+=r.width+gap; });
    if(M==='fade') for(const c of R.chars){ const a=rand(Math.PI*2);
      c.vx=Math.cos(a)*W*.05*rand(.5,1); c.vy=Math.sin(a)*H*.05*rand(.5,1); }
    if(M==='slam'){ R.anchor=[ax,ay]; for(const c of R.chars) c.delay=0; }
  } else if(M==='whisper'||M==='whisper2'){
    let size= M==='whisper'?H*.052:H*.068;
    const ff='it';
    const h=hash01(R.t0);
    const ax= M==='whisper'? W*(.18+h*.52): W/2;
    const ay= M==='whisper'? H*(.28+hash01(R.t0*2.1)*.4): H*.62;
    let r=measureRun(R.text,size,ff,.3,.4);
    if(r.width>W*.8){ size*=W*.8/r.width; r=measureRun(R.text,size,ff,.3,.4); }
    pushRun(R,r,size,ax,ay,.3,.4);
    R.float={ph:h*9,amp:H*.012};
  }
  R.inDur = M==='slam'?.16 : M==='huge'?.35 : M==='fade'?.5 : .55;
}
function activate(L){
  const R={t0:L.t,dur:L.dur,mode:L.style,text:L.text,chars:[],dying:0,alt:L.alt};
  buildLayout(R); A.push(R);
  const uv=scr2uv(S.W/2,S.H/2);
  if(R.mode==='huge'){
    S.flashV=Math.min(.85,S.flashV+.7); S.shake+=16;
    GL.add(uv[0],uv[1],1.6); spawnSparks(70,S.W/2,S.H/2,1.4);
    addRing(S.W/2,S.H/2,S.H*1.1,'rgba(255,200,120,',3,1.4);
  } else if(R.mode==='bell'){
    S.flashV=Math.min(.7,S.flashV+.45); S.shake+=8;
    GL.add(0,0,1.4);
    addRing(S.W/2,S.H/2,S.H*1.3,'rgba(255,205,110,',3.4,1.8,0);
    addRing(S.W/2,S.H/2,S.H*1.3,'rgba(255,205,110,',2.6,1.8,.4);
    addRing(S.W/2,S.H/2,S.H*1.3,'rgba(255,205,110,',2.0,1.8,.8);
  } else if(R.mode==='slam'){
    S.shake+=3.5; spawnSparks(8,R.anchor[0],R.anchor[1],.5);
    for(let i=0;i<2;i++) spawnShard();
  } else if(R.mode==='center'||R.mode==='duo'){
    GL.add(rand(-.15,.15),rand(-.1,.1),.6); spawnSparks(10,S.W/2,S.H/2,.6);
  } else if(R.mode==='whisper'||R.mode==='whisper2'){
    const uv2=scr2uv(R.chars[0]?R.chars[0].x:S.W/2, R.chars[0]?R.chars[0].y:S.H/2);
    GL.add(uv2[0],uv2[1],.35);
  }
}
function assignScatter(R){
  for(const c of R.chars){ c.sx=rand(-1,1)*S.W*.22; c.sy=rand(-1,1)*S.H*.26; c.srot=rand(-.5,.5); }
}
function toTrail(R){
  TR.push({t:S.t,chars:R.chars.map(c=>({...c}))});
  if(TR.length>7) TR.shift();
}

function drawChar(c,x,y,alpha,blur,glowCol,glow,fill,ff,scale=1,rot=0){
  if(alpha<=0.01) return;
  fx.save();
  fx.translate(x,y); fx.rotate(rot); fx.scale(scale,scale);
  fx.font=FF[ff](c.s); fx.textAlign='center'; fx.textBaseline='middle';
  if(blur>.4&&fx.filter!==undefined){ try{ fx.filter=`blur(${blur.toFixed(1)}px)`; }catch(e){} }
  if(glow>0){ fx.shadowColor=glowCol+(glow/28)+')'; fx.shadowBlur=glow; }
  fx.globalAlpha=alpha; fx.fillStyle=fill; fx.fillText(c.c,0,0);
  fx.restore();
}
function drawChroma(c,x,y,alpha,ff,off,rot,scale){
  fx.save(); fx.translate(x,y); fx.rotate(rot); fx.scale(scale,scale);
  fx.font=FF[ff](c.s); fx.textAlign='center'; fx.textBaseline='middle';
  fx.globalCompositeOperation='lighter';
  fx.globalAlpha=alpha*.45;
  fx.fillStyle='#ff3040'; fx.fillText(c.c,-off,0);
  fx.fillStyle='#20e8ff'; fx.fillText(c.c,off,0);
  fx.restore();
}

function drawLineR(R,ph,outE,dt,t){
  const lk=LOOK[R.mode], M=R.mode;
  const gcol=lk.gc(), ff=lk.ff;
  const e2=easeOutCubic(outE);
  const chrBase=(M==='slam'||M==='huge')?S.cur.glitch*(5+Bands.onset*9):S.cur.glitch*4;
  const pulse=(M==='center'||M==='duo'||M==='bell')?1+Bands.onset*.04:1;
  for(let i=0;i<R.chars.length;i++){
    const c=R.chars[i];
    let x=c.x,y=c.y,al=1,blur=0,sc=pulse,rot=c.rot||0;
    /* 入场 */
    const lc=clamp((ph-c.delay)/R.inDur,0,1);
    if(M==='slam'){ const e=easeOutBack(lc); sc*=1.55-.55*e; al=lc<.05?lc/.05:1; }
    else if(M==='huge'){ const e=easeOutCubic(lc); al=e; blur=(1-e)*14; sc*=.92+.08*e+Math.sin(t*2.2)*.012; y-=(1-e)*H30(); }
    else { const e=easeOutCubic(lc); al=e; blur=(1-e)*10; y-=(1-e)*26; x+=(1-e)*(i%2?12:-12); }
    if(R.float){ y+=Math.sin(t*.7+R.float.ph+i)*R.float.amp; }
    if(M==='slam'){ x+=Math.sin(t*31+c.seed*9)*S.cur.glitch*3; y+=Math.cos(t*27+c.seed*7)*S.cur.glitch*3; }
    if(M==='fade'&&ph>1.1){ c.x+=c.vx*dt; c.y+=c.vy*dt; x=c.x;y=c.y; al*=1-clamp((ph-1.1)/4,0,1); }
    /* 出场 */
    if(R.dying){ x+=c.sx*e2; y+=c.sy*e2; rot+=(c.srot||0)*e2; blur+=3*e2; al*=1-e2; }
    if(al<=0.01) continue;
    const chr=chrBase*(al);
    if(chr>1.2) drawChroma(c,x,y,al,ff,chr,rot,sc);
    drawChar(c,x,y,al,blur,gcol,lk.glow*(M==='slam'?S.cur.glitch:1)*(1+S.glowTxt*1.3),lk.fill,ff,sc*(1+S.glowTxt*.04),rot);
  }
}
function H30(){ return 30; }

function drawTrail(t){
  for(let i=TR.length-1;i>=0;i--){
    const tr=TR[i], age=t-tr.t;
    if(age>2.4){ TR.splice(i,1); continue; }
    const al=(1-age/2.4)*.28;
    fx.font=FF.sans(20); // 占位,逐字设置
    for(const c of tr.chars){
      drawChar(c,c.x,c.y-age*40,al,0,'rgba(40,230,230,',8,'#9fdce2','sans',.86,0);
    }
  }
}

/* ---- 章节卡 / 标题 / 片尾 / 环形文字 ---- */
function drawSpaced(str,size,ff,track,cx,y,al,color,glowCol,glow){
  const r=measureRun(str,size,ff,track,0);
  let pen=cx-r.width/2;
  for(const ch of str){
    fx.font=FF[ff](size); const w=fx.measureText(ch).width+track*size;
    if(ch!==' '){
      fx.save(); fx.textAlign='left'; fx.textBaseline='middle';
      if(glow){ fx.shadowColor=glowCol; fx.shadowBlur=glow; }
      fx.globalAlpha=al; fx.fillStyle=color; fx.fillText(ch,pen,y); fx.restore();
    }
    pen+=w;
  }
}
const SCRAM='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
function drawChapter(ch,t){
  const ph=t-ch.t0,D=4.4; if(ph>D||ph<0) return false;
  const al=Math.min(easeOutCubic(ph/.6),1-easeOutCubic((ph-(D-.7))/.7));
  const W=S.W,H=S.H,cx=W/2, gold='#c9a227';
  drawSpaced(ch.act,H*.03,'cap',.6,cx,H*.32,al*.9,gold,'rgba(201,162,39,',8);
  drawSpaced(ch.zh,H*.115,'serif',.18,cx,H*.46,al,'#e9e2cf',cssAccent()+'',16);
  /* 两侧短线 */
  fx.strokeStyle=`rgba(201,162,39,${al*.5})`; fx.lineWidth=1;
  const zhW=measureRun(ch.zh,H*.115,'serif',.18,0).width;
  fx.beginPath(); fx.moveTo(cx-zhW/2-H*.09,H*.46); fx.lineTo(cx-zhW/2-H*.03,H*.46);
  fx.moveTo(cx+zhW/2+H*.03,H*.46); fx.lineTo(cx+zhW/2+H*.09,H*.46); fx.stroke();
  /* EN 逐字解密 */
  const rev=Math.floor(clamp((ph-.4)/1.3,0,1)*ch.en.length);
  fx.font=FF.cap(H*.024);
  let en=''; for(let i=0;i<ch.en.length;i++) en+= i<rev?ch.en[i]:(ch.en[i]===' '?' ':SCRAM[(Math.random()*SCRAM.length)|0]);
  fx.textAlign='center'; fx.textBaseline='middle';
  fx.globalAlpha=al*.7; fx.fillStyle='#8f8a7c'; fx.fillText(en.split('').join(' '),cx,H*.60); fx.globalAlpha=1;
  return true;
}
function drawTitle(t){
  if(!TITLE) return;
  const ph=t-TITLE.t0;
  if(ph>11.4){ TITLE=null; return; }
  const W=S.W,H=S.H,cx=W/2;
  const outE=ph>9.2? easeOutCubic((ph-9.2)/2.2):0;
  const al=1-outE, yoff=-H*.06*outE;
  const txt='丧钟为我耳鸣';
  fx.font=FF.serif(H*.135);
  const chars=[...txt];
  const widths=chars.map(c=>fx.measureText(c).width);
  const track=H*.02, total=widths.reduce((a,b)=>a+b,0)+track*(chars.length-1);
  let pen=cx-total/2;
  for(let i=0;i<chars.length;i++){
    const lc=clamp((ph-.5-i*.13)/.7,0,1), e=easeOutCubic(lc);
    if(e>0){
      fx.save(); fx.textAlign='left'; fx.textBaseline='middle';
      if(fx.filter!==undefined&&e<1){ try{fx.filter=`blur(${(1-e)*12}px)`;}catch(e){} }
      fx.shadowColor='rgba(201,162,39,'; fx.shadowBlur=18;
      fx.globalAlpha=e*al; fx.fillStyle='#ece6d8';
      fx.fillText(chars[i],pen,H*.42+yoff-(1-e)*18);
      fx.restore();
    }
    pen+=widths[i]+track;
  }
  const al2=clamp((ph-1.6)/1.2,0,1)*al;
  if(al2>0){
    drawSpaced('FOR WHOM THE BELL TOLLS',H*.026,'cap',.5,cx,H*.545+yoff,al2*.8,'#c9a227','rgba(201,162,39,',6);
    fx.strokeStyle=`rgba(201,162,39,${al2*.4})`;
    fx.lineWidth=1;
    fx.beginPath();
    fx.moveTo(W*.5-H*.14,H*.575+yoff); fx.lineTo(W*.5-H*.02,H*.575+yoff);
    fx.moveTo(W*.5+H*.02,H*.575+yoff); fx.lineTo(W*.5+H*.14,H*.575+yoff);
    fx.stroke();
    drawSpaced('原 创 曲 · PV',H*.024,'sans',.3,cx,H*.70+yoff,al2*.5,'#8f8a7c',null,0);
  }
}
function drawEndcard(t){
  const t0=DURATION-8.5;
  if(t<t0) return;
  const W=S.W,H=S.H,cx=W/2;
  let al=easeOutCubic((t-t0)/1.8);
  al*=1-easeOutCubic(clamp((t-(DURATION-.9))/.9,0,1));
  if(al<=0) return;
  if(t-(END_T0<0?-9:END_T0)>2.6){ END_T0=t; GL.add(0,0,.4); }
  drawSpaced('丧钟为我耳鸣',H*.085,'serif',.14,cx,H*.44,al,'#ece6d8','rgba(201,162,39,',16);
  drawSpaced('FOR WHOM THE BELL TOLLS',H*.024,'cap',.5,cx,H*.53,al*.75,'#c9a227',null,0);
  drawSpaced('原创曲 · FIN',H*.03,'sans',.3,cx,H*.63,al*.6,'#8f8a7c',null,0);
}
function drawCircleText(t){
  const amt=S.cur.circ||0;
  if(amt<.02) return;
  const W=S.W,H=S.H,cx=W/2,cy=H/2,r=Math.min(W,H)*.30;
  const str=CIRCLE_TEXT, n=str.length, step=Math.PI*2/n;
  fx.font=FF.cap(H*.02); fx.textAlign='center'; fx.textBaseline='middle';
  fx.globalAlpha=amt*.55; fx.fillStyle='#b0a26a';
  for(let i=0;i<n;i++){
    const a=t*.14+i*step;
    fx.save(); fx.translate(cx+Math.cos(a)*r,cy+Math.sin(a)*r); fx.rotate(a+Math.PI/2);
    fx.fillText(str[i],0,0); fx.restore();
  }
  fx.globalAlpha=1;
}
/* 6/4 拍节拍器环:6 弧段随强拍循环点亮,起点弧为主重音 */
function drawMeterRing(t){
  const amt=S.cur.meter;
  if(amt<.02) return;
  const cx=S.W/2,cy=S.H/2,r=Math.min(S.W,S.H)*.315,TAU=Math.PI*2;
  for(let i=0;i<6;i++){
    const a0=i*TAU/6-Math.PI/2+.05, a1=(i+1)*TAU/6-Math.PI/2-.05;
    const lit=(S.meterSeg===i)?Math.exp(-Math.max(0,t-S.meterT)*3.2):0;
    fx.lineWidth=(i===0?2.6:1.5)*(1+lit);
    fx.strokeStyle= i===0? cssAccent()+(.4*amt)+')' : `rgba(255,255,255,${(.12+lit*.85)*amt})`;
    fx.beginPath(); fx.arc(cx,cy,r,a0,a1); fx.stroke();
  }
}
/* 底部频谱柱(金属向) */
function drawBars(){
  const amt=S.cur.bars;
  if(amt<.02||!Bands.freq) return;
  const n=48,bw=S.W/n;
  for(let i=0;i<n;i++){
    const bi=4+Math.floor(Math.pow(i/n,1.35)*200);
    const v=Bands.freq[Math.min(bi,Bands.freq.length-1)]/255;
    const h=Math.pow(v,1.4)*S.H*.15*amt+1.5;
    fx.fillStyle=cssAccent()+(.5*amt)+')';
    fx.fillRect(i*bw+bw*.22,S.H-h-46,bw*.56,h);
  }
}
function drawSpectrum(){
  const amt=S.cur.spectrum;
  if(amt<.02||!Bands.freq) return;
  const W=S.W,H=S.H,cx=W/2,cy=H/2,r0=Math.min(W,H)*.23;
  const n=64;
  fx.lineWidth=1.6;
  for(let i=0;i<n;i++){
    const bi=4+Math.floor(Math.pow(i/n,1.5)*180);
    const v=Bands.freq[Math.min(bi,Bands.freq.length-1)]/255;
    const len=v*v*H*.09*amt+2;
    const a=i/n*Math.PI*2-Math.PI/2;
    const ca=Math.cos(a),sa=Math.sin(a);
    fx.strokeStyle=cssAccent()+(.32*amt)+')';
    fx.beginPath();
    fx.moveTo(cx+ca*r0,cy+sa*r0);
    fx.lineTo(cx+ca*(r0+len),cy+sa*(r0+len));
    fx.stroke();
  }
  fx.strokeStyle=cssAccent()+(.18*amt)+')';
  fx.beginPath(); fx.arc(cx,cy,r0-4,0,Math.PI*2); fx.stroke();
}

/* ---------------- 8. 时间轴 ---------------- */
function timeline(t){
  /* INTRO 高潮 build(41s→1:04):脉冲随 buildK 加速收紧,白热化冲向 drop */
  if(t>=BUILD_T0&&t<BUILD_T1){
    const interval=BEAT*(2-1.62*buildK*buildK);   /* 2 拍 → 收紧到 ~0.4 拍 */
    if(t-buildNext>interval){ buildNext=t;
      S.flashV=Math.min(.72,S.flashV+.09+.3*buildK);
      addRing(S.W/2,S.H/2,S.H*(.45+.55*buildK),'rgba(255,120,90,',1.5+2*buildK,.85);
      spawnPull(4+Math.round(9*buildK),buildK);
      S.shake+=1.2+4.5*buildK;
    }
  }
  /* drop 冲击:1:04 人声进入瞬间 */
  if(!dropDone&&t>=BUILD_T1){
    dropDone=true;
    S.flashV=.92; S.shake+=20; S.punch+=.034;
    GL.add(0,0,1.8);
    addRing(S.W/2,S.H/2,S.H*1.3,'rgba(255,255,255,',3.2,1.1,0);
    addRing(S.W/2,S.H/2,S.H*1.3,'rgba(255,90,70,',2.6,1.3,.16);
    addRing(S.W/2,S.H/2,S.H*1.3,'rgba(255,160,90,',2.2,1.5,.36);
    spawnSparks(150,S.W/2,S.H/2,1.6);
    spawnPull(46,1);
  }
  while(li<LINES.length&&LINES[li].t<=t){ activate(LINES[li]); li++; }
  while(ci<CHAPTERS.length&&CHAPTERS[ci].t<=t){ CH={...CHAPTERS[ci],t0:CHAPTERS[ci].t}; ci++; }
  if(!titleDone&&t>=.55){ TITLE={t0:.55}; titleDone=true; }
  while(ti<TOLLS.length&&TOLLS[ti]<=t){
    GL.add(rand(-.18,.18),rand(-.12,.12),1.0);
    addRing(S.W/2,S.H/2,S.H*.85,'rgba(210,170,80,',2.5,2.4); ti++;
  }
}
function onSeek(){
  const t=AudioEng.offset;
  li=LINES.findIndex(l=>l.t>t); if(li<0) li=LINES.length;
  ci=CHAPTERS.findIndex(c=>c.t>t); if(ci<0) ci=CHAPTERS.length;
  while(ti<TOLLS.length&&TOLLS[ti]<=t) ti++;
  titleDone=t>=.55; TITLE=titleDone?{t0:.55}:null;
  buildNext=t; dropDone=t>=BUILD_T1; beatN=0;
  A.length=0; TR.length=0; CH=null; END_T0=-1;
  for(const L of LINES){ if(L.t<=t&&t<L.t+L.dur){
    const R={t0:L.t,dur:L.dur,mode:L.style,text:L.text,chars:[],dying:0,alt:L.alt};
    buildLayout(R); A.push(R); } }
  for(const c of CHAPTERS){ if(c.t<=t&&t<c.t+4.4) CH={...c,t0:c.t}; }
  Parts.length=0; Rings2.length=0; GL.rips.length=0;
  S.flashV=0; S.shake=0;
}

/* 节拍事件:按强度分级的 6/4 循环 + 分场景差异化响应 */
const Events={
  beat(s){
    const sc=sceneAt(S.t), name=sc.name, amt=sc.beat??.6;
    let strong=false;
    if(s>0.42){                       /* 够强的拍才计入小节循环 */
      strong=(beatN%6===0);
      S.meterSeg=beatN%6; S.meterT=S.t;
      beatN++;
      if(strong) addRing(S.W/2,S.H/2,S.H*.85,'rgba(255,255,255,',1.4,.7);
    }
    /* 每拍通用:场景强度缩放的涟漪 */
    if(amt>.15) GL.add(rand(-.12,.12),rand(-.08,.08),(0.2+s*.55)*amt*.7);
    if(strong){
      /* 下拍重音:摄像机 punch + 闪光 + 冲击环 */
      S.punch+=.02*amt;
      S.shake+=s*4*amt;
      if(amt>.5){
        addRing(S.W/2,S.H/2,S.H*(.45+s*.55),cssAccent(),2.4,.9);
        S.flashV=Math.min(.62,S.flashV+s*.22*amt);
      }
    } else {
      S.shake+=s*(name==='rap'?7:1.5)*amt;
    }
    switch(name){
      case 'build':
        S.flashV=Math.min(.7,S.flashV+(.06+.3*buildK)*s);
        spawnPull(Math.round(3+s*8),buildK);
        break;
      case 'rap':
        spawnShard();
        if(s>.5) S.flashV=Math.min(.45,S.flashV+.14);
        break;
      case 'verse': case 'verse2':
        spawnSparks(Math.round(6+s*12),S.W/2,S.H/2,s);
        break;
      case 'final':
        spawnSparks(Math.round(6+s*10),S.W/2,S.H/2,s*.8);
        if(strong) addRing(S.W/2,S.H/2,S.H*1.05,'rgba(255,205,110,',2.2,1.2);
        break;
      case 'whisper': case 'calm': case 'break':
        if(s>.5) addRing(rand(S.W*.3,S.W*.7),rand(S.H*.3,S.H*.7),S.H*.24,cssAccent(),1.2,1.6);
        break;
      case 'intro':
        if(s>.55) S.flashV=Math.min(.28,S.flashV+.09);
        break;
    }
    if(strong&&(name==='verse'||name==='verse2'||name==='final')) S.glowTxt=1;
  },
};

/* ---------------- 9. 主循环 ---------------- */
let last=performance.now(), fpsAcc=0, fpsN=0;
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.05,(now-last)/1000); last=now;
  const t=S.started?AudioEng.t():(now/1000*.4)%20;
  S.dt=dt; S.t=S.started?t:0; S.visT=t;
  const st=S.started?t:0;
  audioTick(dt,st);
  /* 场景插值 */
  const sc=sceneAt(st);
  const k=Math.min(1,dt*2.4);
  const c=S.cur;
  c.grid +=(sc.grid-c.grid)*k;  c.glitch+=(sc.glitch-c.glitch)*k;
  c.gold +=(sc.gold-c.gold)*k;  c.star  +=(sc.star-c.star)*k;
  c.spectrum+=(sc.spectrum-c.spectrum)*k;
  c.embers+=(sc.embers-c.embers)*k*.5;
  c.rays  +=(sc.rays  -c.rays)*k;   c.slices+=(sc.slices-c.slices)*k;
  c.bars  +=(sc.bars  -c.bars)*k;   c.meter +=(sc.meter -c.meter)*k;
  c.circ = c.circ??0;
  const circT=({intro:.8,whisper:.35})[sc.name]||0;
  c.circ+=(circT-c.circ)*k;
  /* INTRO 高潮 build:逐渐白热化 + 抖动抬升 + 缓慢旋转 */
  buildK=S.started?clamp((st-BUILD_T0)/(BUILD_T1-BUILD_T0),0,1):0;
  S.buildK=buildK;
  let accT=sc.accent, glT=sc.glitch, rotT=0;
  if(sc.name==='build'){
    const kk=buildK*buildK;
    accT=[lerp(sc.accent[0],1,kk),lerp(sc.accent[1],.95,kk),lerp(sc.accent[2],.88,kk)];
    glT=sc.glitch+.3*buildK;
    rotT=Math.sin(st*.35)*.012*buildK;
  } else if(sc.rot){ rotT=Math.sin(st*.6)*.014; }
  for(let i=0;i<3;i++) S.acc[i]+=(accT[i]-S.acc[i])*k;
  c.glitch+=(glT-c.glitch)*Math.min(1,dt*5);
  S.rot+=(rotT-S.rot)*Math.min(1,dt*2);
  const fcT=FLASH_COL[sc.name]||FLASH_COL.default;
  for(let i=0;i<3;i++) S.flashCol[i]+=(fcT[i]-S.flashCol[i])*Math.min(1,dt*3);
  c.zoom+=(sc.zoom-c.zoom)*k*.5;
  S.punch*=Math.exp(-dt*6.5);
  S.glowTxt*=Math.exp(-dt*5);
  S.effZoom=c.zoom+S.punch;
  /* flash / shake / fade 衰减 */
  S.flashV*=Math.exp(-dt*3.4);
  S.shake*=Math.exp(-dt*5);
  S.shakeX=Math.cos(now*.043)*S.shake+ (S.cur.glitch>.5?rand(-1,1)*S.cur.glitch*2:0);
  S.shakeY=Math.sin(now*.037)*S.shake*.8+(S.cur.glitch>.5?rand(-1,1)*S.cur.glitch*2:0);
  const fadeT=(S.started&&st>274.9)?clamp((st-274.9)/1.4,0,1):0;
  S.fade+=(fadeT-S.fade)*Math.min(1,dt*3);
  /* 时间轴 */
  if(S.started) timeline(st);
  updParts(dt,st);
  /* 渲染 */
  glDraw();
  drawFX(st,dt,now);
  if(Rec.active) Rec.comp&&Rec.comp.getContext('2d').drawImageSequence();
  updateHUD(st);
  /* 性能守卫 */
  fpsAcc+=dt; fpsN++;
  if(fpsN>=120){
    if(fpsAcc/fpsN>.026&&!S.cheap){ S.cheap=true; resize(); }
    fpsAcc=0; fpsN=0;
  }
}
function drawFX(st,dt,now){
  fx.setTransform(S.dpr,0,0,S.dpr,0,0);
  fx.clearRect(0,0,S.W,S.H);
  const t=S.started?st:S.visT;
  fx.save();
  fx.translate(S.W/2+S.shakeX,S.H/2+S.shakeY);
  fx.rotate(S.rot);
  const z=S.effZoom||1; fx.scale(z,z);
  fx.translate(-S.W/2,-S.H/2);
  drawParts(t);
  drawBars();
  drawMeterRing(t);
  drawSpectrum();
  drawCircleText(t);
  drawTrail(S.started?st:0);
  if(S.started){
    for(let i=A.length-1;i>=0;i--){
      const R=A[i], ph=st-R.t0;
      if(ph>R.dur&&!R.dying){ R.dying=st; assignScatter(R); if(R.mode==='slam'&&R.dur<1.4) toTrail(R); }
      const outE=R.dying?clamp((st-R.dying)/.55,0,1):0;
      if(outE>=1){ A.splice(i,1); continue; }
      drawLineR(R,ph,outE,dt,st);
    }
    if(CH&&!drawChapter(CH,st)) CH=null;
    drawTitle(st);
  }
  fx.restore();
  /* build 段 BPM 角标 */
  if(S.started&&sceneAt(st).name==='build'){
    fx.font=FF.cap(Math.round(S.H*.02));
    fx.textAlign='right'; fx.textBaseline='alphabetic';
    fx.fillStyle=`rgba(255,150,120,${.25+.45*buildK})`;
    fx.fillText('140 BPM · 6/4',S.W-26,S.H-64);
  }
  /* 闪白(轻) + 淡入淡出 */
  if(S.flashV>.03){ fx.fillStyle=`rgba(255,244,214,${S.flashV*.26})`; fx.fillRect(0,0,S.W,S.H); }
  if(!S.started){ fx.fillStyle='rgba(0,0,0,.35)'; fx.fillRect(0,0,S.W,S.H); }
  else if(st<1.1){ fx.fillStyle=`rgba(0,0,0,${1-st/1.1})`; fx.fillRect(0,0,S.W,S.H); }
  if(S.fade>0){ fx.fillStyle=`rgba(0,0,0,${S.fade})`; fx.fillRect(0,0,S.W,S.H); }
  /* 片尾卡浮于黑幕之上 */
  if(S.started) drawEndcard(st);
}

/* ---------------- 10. 尺寸 ---------------- */
function resize(){
  const w=innerWidth,h=innerHeight; S.W=w; S.H=h;
  if(!S.exportMode){
    S.dpr=Math.min(devicePixelRatio||1,S.cheap?1:2);
    for(const cv of [GL.cv,fxcv]){ cv.width=Math.round(w*S.dpr); cv.height=Math.round(h*S.dpr);
      cv.style.width=w+'px'; cv.style.height=h+'px'; cv.style.objectFit='fill'; }
  } else {
    for(const cv of [GL.cv,fxcv]){ cv.width=1920; cv.height=1080;
      cv.style.width='100vw'; cv.style.height='100vh'; cv.style.objectFit='contain'; }
  }
  if(GL.ok) GL.gl.viewport(0,0,GL.cv.width,GL.cv.height);
  for(const R of A) buildLayout(R);
  if(TITLE) {} // 标题自适应在绘制时计算
}
addEventListener('resize',resize);

/* ---------------- 11. 录制导出 ---------------- */
const Rec={active:false,mr:null,chunks:[],comp:null,mime:null};
function pickMime(){
  const cands=['video/mp4;codecs="avc1.42E01E,mp4a.40.2"','video/mp4',
    'video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];
  if(!window.MediaRecorder) return null;
  for(const m of cands) if(MediaRecorder.isTypeSupported(m)) return m;
  return null;
}
function startExport(){
  if(Rec.active){ stopExport(); return; }
  if(!S.started){ toast('请先开始播放'); return; }
  const mime=pickMime();
  if(!mime){ toast('当前浏览器不支持视频录制'); return; }
  Rec.mime=mime;
  Rec.comp=document.createElement('canvas'); Rec.comp.width=1920; Rec.comp.height=1080;
  const cc=Rec.comp.getContext('2d');
  Rec.comp.getContext('2d').drawImageSequence=()=>{ cc.drawImage(GL.cv,0,0,1920,1080); cc.drawImage(fxcv,0,0,1920,1080); };
  const vs=Rec.comp.captureStream(60);
  const stream=new MediaStream([...vs.getVideoTracks(),...AudioEng.recDest.stream.getAudioTracks()]);
  Rec.mr=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:14_000_000,audioBitsPerSecond:192_000});
  Rec.chunks=[];
  Rec.mr.ondataavailable=e=>{ if(e.data.size) Rec.chunks.push(e.data); };
  Rec.mr.onstop=()=>{
    const ext=mime.includes('mp4')?'mp4':'webm';
    const blob=new Blob(Rec.chunks,{type:mime});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob); a.download=`丧钟为我耳鸣_PV.${ext}`; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),10_000);
    toast('视频已导出:'+ext.toUpperCase()+' ('+(blob.size/1048576).toFixed(1)+' MB)');
  };
  S.exportMode=true; resize();
  $('#ui').classList.remove('show'); document.body.classList.remove('playing');
  $('#recLight').classList.add('on');
  AudioEng.seek(0); AudioEng.play(0); setPlayIcon();
  Rec.mr.start(1000);
  Rec.active=true;
  toast('开始录制 · 全曲实时录制中,再按 E 结束');
}
function stopExport(){
  if(!Rec.active) return;
  Rec.active=false;
  try{ Rec.mr.stop(); }catch(e){}
  S.exportMode=false; resize();
  $('#recLight').classList.remove('on');
  document.body.classList.add('playing');
}

/* ---------------- 12. UI ---------------- */
function toast(msg){ const el=$('#toast'); el.textContent=msg; el.classList.add('show');
  clearTimeout(toast._t); toast._t=setTimeout(()=>el.classList.remove('show'),4200); }
function setPlayIcon(){ $('#btnPlay').textContent=AudioEng.playing?'⏸':'⏵'; }
function updateHUD(t){
  if(!S.started) return;
  $('#fill').style.width=(clamp(t/AudioEng.duration(),0,1)*100)+'%';
  $('#time').textContent=fmt(t)+' / '+fmt(AudioEng.duration());
  $('#sceneName').textContent=sceneAt(t).label;
  if(Rec.active) $('#recTime').textContent=fmt(t);
}
let idleT=0;
function wake(){ document.body.classList.remove('idle'); $('#ui').classList.add('show');
  clearTimeout(idleT); idleT=setTimeout(()=>{ if(AudioEng.playing&&!Rec.active){ document.body.classList.add('idle'); $('#ui').classList.remove('show'); } },2600); }
addEventListener('mousemove',wake);
addEventListener('mousedown',wake);

function bindUI(){
  $('#bar').addEventListener('click',e=>{
    const r=e.currentTarget.getBoundingClientRect();
    if(!S.started||Rec.active) return;
    AudioEng.seek((e.clientX-r.left)/r.width*AudioEng.duration());
  });
  $('#btnPlay').onclick=()=>{ if(Rec.active) return; AudioEng.playing?AudioEng.pause():AudioEng.play(); setPlayIcon(); };
  $('#btnRe').onclick=()=>{ if(Rec.active) return; AudioEng.seek(0); if(!AudioEng.playing) AudioEng.play(); };
  $('#btnFs').onclick=()=>{ if(document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(()=>{}); };
  $('#btnRec').onclick=startExport;
  addEventListener('keydown',e=>{
    if(e.code==='Space'){ e.preventDefault(); if(!Rec.active){ AudioEng.playing?AudioEng.pause():AudioEng.play(); setPlayIcon(); } }
    else if(e.key==='ArrowRight'&&S.started&&!Rec.active) AudioEng.seek(AudioEng.t()+5);
    else if(e.key==='ArrowLeft'&&S.started&&!Rec.active) AudioEng.seek(AudioEng.t()-5);
    else if(e.key==='r'||e.key==='R'){ if(S.started&&!Rec.active){ AudioEng.seek(0); if(!AudioEng.playing) AudioEng.play(); } }
    else if(e.key==='f'||e.key==='F') $('#btnFs').onclick();
    else if(e.key==='e'||e.key==='E'||e.key==='Escape'){ if(Rec.active) stopExport(); }
  });
  /* 场景刻度 */
  const ticks=$('#ticks');
  for(const s of SCENES){ const d=document.createElement('div'); d.className='tick';
    d.style.left=(s.t/AudioEng.duration()*100)+'%'; d.title=s.label; ticks.appendChild(d); }
}

/* ---------------- 13. 启动 ---------------- */
let currentLRC=LRC_FALLBACK;
async function preloadFonts(){
  const chars=[...new Set(LYRIC_CHARS+'丧钟为我耳鸣FOR WHOM THE BELL TOLLSACTⅠ Ⅱ Ⅲ混沌就位原创FIN0123456789·')].join('');
  await Promise.all([
    document.fonts.load('900 40px "Noto Serif SC"',chars),
    document.fonts.load('900 40px "Noto Sans SC"',chars),
    document.fonts.load('italic 600 40px "Cormorant Garamond"','scream or wait all the time fade away its my way'),
    document.fonts.load('700 40px "Cinzel"','FOR WHOM THE BELL TOLLS ACT 0123456789'),
  ]).catch(()=>{});
  await document.fonts.ready.catch(()=>{});
}
async function boot(){
  glInit(); resize(); requestAnimationFrame(frame);
  const btn=$('#startBtn');
  btn.addEventListener('click',async()=>{
    btn.disabled=true;
    try{
      btn.textContent='正 在 加 载 音 频 …';
      try{ const r=await fetch('assets/lyrics.lrc'); if(r.ok) currentLRC=await r.text(); }catch(e){}
      await AudioEng.init();
      buildTimeline();
      btn.textContent='正 在 准 备 字 体 …';
      await preloadFonts();
      bindUI();
      $('#boot').classList.add('hide');
      S.started=true;
      wake();
      AudioEng.play(0); setPlayIcon();
      document.body.classList.add('playing');
      setTimeout(()=>toast('空格 暂停 · ←→ ±5s · R 重播 · F 全屏 · E 录制导出视频'),800);
    }catch(err){
      console.error(err);
      btn.textContent='加载失败 · 请通过本地 HTTP 服务器打开';
      btn.disabled=false;
    }
  });
}
boot();
