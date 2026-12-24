// The programs for the graphics card, one pair for each thing that is drawn.
// Units are string spacings. x runs along the strings to the bridge, y across them to the floor, z out of the guitar. The strings lie at z = 0.

import { TOP } from './places.js';

// The lower edge of the body, as the player sees it: a waist by the hole, a wide curve to the right.
const RIM =
  'uniform vec4 uRim; uniform vec3 uRim2; float rim(float x){ float a=clamp((x-uRim.z)/uRim.w,0.,1.); float b=clamp((uRim2.y-x)/uRim2.z,0.,1.); return uRim.x+uRim.y*a*a*(3.-2.*a)+uRim2.x*b*b*(3.-2.*b); }';

// Black and white: every program that draws colours takes them away at the very end. uGrey: how much.
const PLAIN = ' gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722))),uGrey);';

// A flat picture over the whole screen.
export const VS_FULL = 'attribute vec2 aP; varying vec2 vUv; void main(){ vUv=aP; gl_Position=vec4(aP*2.-1.,0.,1.); }';

// Everything on the guitar's top, and the floor behind it. Every point of the screen is followed down to where it lands.
// Where nothing is drawn, the page behind shows through: that is the flat colour of the guitar.
export const VS_BODY =
  'attribute vec2 aP; uniform vec4 uView; varying vec2 vP; void main(){ vec2 c=aP*2.-1.; vP=c*uView.xy-uView.zw; gl_Position=vec4(c,0.,1.); }';

export const FS_BODY = [
  'precision highp float;',
  'varying vec2 vP;',
  'uniform vec3 uEye; uniform vec3 uRay; uniform vec3 uRayX; uniform vec3 uRayY; uniform float uPx;',
  'uniform float uR; uniform vec3 uTop; uniform vec3 uHoleCol; uniform vec3 uInlay; uniform vec3 uInk; uniform vec3 uLine; uniform vec3 uFloor;',
  'uniform sampler2D uShade; uniform vec4 uShadeAt; uniform float uShadeOn; uniform vec2 uSun;',
  'uniform vec4 uVib[6]; uniform vec2 uEnds; uniform float uRad[6]; uniform vec4 uNeck; uniform vec4 uBridge; uniform vec4 uDots;',
  'uniform sampler2D uNum; uniform vec4 uNumAt; uniform vec3 uNumCol; uniform float uPer; uniform vec4 uPart[24]; uniform float uNow; uniform float uPulse; uniform float uRing; uniform vec2 uTurn; uniform float uGround; uniform float uGrey;',
  `const float TOP=${TOP.toFixed(2)};`,
  'float cover(float v,float r,float a){ return (asin(clamp((v+r)/a,-1.,1.))-asin(clamp((v-r)/a,-1.,1.)))/3.14159; }',
  'float broad(float x){ return uNeck.x+.75*smoothstep(.4,2.6,uEnds.x-x); }', // half the neck, and the head beyond the nut
  'float hashf(float n){ return fract(sin(n*91.7)*4375.5); }',
  'vec4 over(vec4 a,vec4 b){ return a+b*(1.-a.a); }',
  'float hand(vec2 q){ vec2 t=(q-uShadeAt.xy)*uShadeAt.zw; vec2 b=min(t,1.-t); float e=min(b.x,b.y); if(e<0.) return 0.; return texture2D(uShade,t).a*uShadeOn*smoothstep(0.,.16,e); }',
  RIM,
  'void main(){',
  '  vec3 d=uRay+uRayX*vP.x+uRayY*vP.y; d.z=min(d.z,-3.); float t=(TOP-uEye.z)/d.z; vec2 q=uEye.xy+d.xy*t;', // nothing lies above the horizon
  '  float wx=t*length(uRayX)*uPx, wy=wx*length(d)/abs(d.z);',
  '  float r=length(q); vec2 n=q/max(r,.001); float w=length(n*vec2(wx,wy));',
  '  vec2 h=vec2(uTurn.x*q.x+uTurn.y*q.y,-uTurn.y*q.x+uTurn.x*q.y);', // turned so that up is up on the screen
  '  float s=hand(q);',
  // the shadows of the strings
  '  float ss=0.; if(abs(q.y)<4.2) for(int i=0;i<6;i++){',
  '    vec2 b=q-uSun*TOP*-1.; float tri=b.x<uVib[i].z?max(0.,b.x-uEnds.x)/(uVib[i].z-uEnds.x):(uEnds.y-b.x)/(uEnds.y-uVib[i].z);',
  '    float y=uVib[i].w+uVib[i].x*tri; float a=max(.07,uVib[i].y*tri); if(b.x<uEnds.y) ss=max(ss,min(1.,cover(b.y-y,uRad[i]+.03,a+uRad[i]))*.62);',
  '  }',
  '  float far=smoothstep(7.,30.,length(q*vec2(.62,1.)-vec2(3.,2.)))*.13;',
  '  float shade=1.-(1.-s*.52)*(1.-ss*.30)*(1.-far);',
  '  float dim=shade*.62; vec4 c=vec4(uInk*dim,dim);',
  // rosette: one inlay for each stroke of the pattern. Chucks are crosses.
  '  float rr=r/uR; if(uRing>.05&&rr>.98&&rr<1.24){',
  '    float a=atan(h.x,h.y)/6.28318; a=a<0.?a+1.:a; a=a>=1.+uPart[0].x?a-1.:a; float id=0.; float f=.5; float len=1.; float kind=0.; float pw=w/uR;',
  '    float from=0.,to=1.; for(int i=0;i<24;i++){ vec4 pt=uPart[i]; if(a>=pt.x){ from=pt.x; kind=pt.y; id=float(i)*2.; } if(a>=pt.z){ from=pt.z; kind=pt.w; id=float(i)*2.+1.; } }',
  '    to=1.+uPart[0].x; for(int i=23;i>=0;i--){ vec4 pt=uPart[i]; if(pt.z>from) to=min(to,pt.z); if(pt.x>from) to=min(to,pt.x); } f=(a-from)/(to-from); len=6.28318*r*(to-from);',
  '    float gap=.17; float al2=(min(f,1.-f)*len-gap*.5); float wa=w; float seg=smoothstep(-wa,wa,al2);',
  '    float band=smoothstep(1.075-pw,1.075+pw,rr)*(1.-smoothstep(1.165-pw,1.165+pw,rr));',
  '    float lit=(abs(uNow-id)<.5?1.:0.)*uPulse; float on=step(.5,kind);',
  '    vec3 col=mix(uLine,uInlay,on); float quiet=uLine.r>.5?.34:.14; float al=mix(quiet,1.,on); al=mix(al,1.,lit); col=mix(col,uLine,lit*.75);',
  '    if(kind>1.5){ vec2 x=vec2((f-.5)*len,(rr-1.12)*uR); float cr=abs(abs(x.x)-abs(x.y))*.7071-.075; float bx=max(abs(x.x),abs(x.y))-.25; float cross=(1.-smoothstep(-w,w,cr))*(1.-smoothstep(-w,w,bx)); al=mix(quiet*seg*band,1.,cross); col=mix(uLine,mix(uInlay,uLine,lit*.75),cross); }',
  '    else al*=seg*band;',
  '    al*=step(.9,uRing); col*=1.-s*.42; c=over(vec4(col*al,al),c);',
  '    float line=(1.-smoothstep(w,w*2.2,abs(rr-1.045)*uR-.018))+(1.-smoothstep(w,w*2.2,abs(rr-1.195)*uR-.018));',
  '    line=clamp(line,0.,1.)*.85*min(1.,uRing*2.); vec3 lc=uLine*(1.-s*.42); c=over(vec4(lc*line,line),c);',
  '  }',
  // the hole: the thickness of the wood on the far side, then the dark, and a patch of light on the back of the guitar
  '  float in1=1.-smoothstep(uR-w,uR+w,r); if(in1>0.){',
  '    float t2=(TOP-.30-uEye.z)/d.z; vec2 q2=uEye.xy+d.xy*t2; float r2=length(q2); float t3=(-9.5-uEye.z)/d.z; vec2 q3=uEye.xy+d.xy*t3;',
  '    vec2 pool=q3-uSun*8.5; float lit=1.-smoothstep(.55,1.5,length(pool)/uR);',
  '    vec3 hc=mix(uHoleCol*.50,uHoleCol*1.30,lit*.75+.25*smoothstep(1.,.2,rr)); hc*=1.-.35*smoothstep(.55,1.,rr);',
  '    if(uNumAt.w>.003){ vec2 g=(vec2(uTurn.x*q2.x+uTurn.y*q2.y,-uTurn.y*q2.x+uTurn.x*q2.y)/uR-uNumAt.xy)/uNumAt.z; g.y*=uPer; g=g*.5+.5; if(g.x>0.&&g.y>0.&&g.x<1.&&g.y<1.) hc=mix(hc,uNumCol*(1.-s*.4),texture2D(uNum,g).a*uNumAt.w); }',
  '    float wall=smoothstep(uR-w,uR+w,r2); vec2 n2=q2/max(r2,.001); vec3 wood=uTop*mix(.52,1.06,smoothstep(-.4,.9,-dot(n2,normalize(uSun)))); hc=mix(hc,wood,wall);',
  '    c=mix(c,vec4(hc,1.),in1);',
  '  }',
  // the end of the neck on the left and the bridge on the right, both standing a little above the top
  '  float zf=-.42; float tf=(zf-uEye.z)/d.z; vec2 f=uEye.xy+d.xy*tf; float ex=uR*1.30; float wf=wy;',
  '  float up1=smoothstep(-wx,wx,-ex-f.x)*smoothstep(-wf,wf,broad(f.x)-abs(f.y)); float lo1=smoothstep(-wx,wx,-ex-q.x)*smoothstep(-wf,wf,broad(q.x)-abs(q.y));',
  '  float side=max(0.,lo1-up1); if(up1+side>.003){',
  '    vec3 neck=mix(uHoleCol,uInk,.35)*1.05; vec3 nc=neck*(.92+.16*smoothstep(3.,-3.,f.y)); float hs=hand(f+uSun*(TOP-zf)*-1.);',
  '    float hit=0.,glow=0.; for(int i=1;i<20;i++){ float fx=uNeck.y-uNeck.z*exp2(-float(i)/12.); float dx=abs(f.x-fx); hit=max(hit,1.-smoothstep(.055,.055+wx,dx)); glow=max(glow,1.-smoothstep(.0,.03+wx,abs(f.x-fx+.02))); }',
  '    nc=mix(nc,mix(neck,uLine.r>.5?uLine:vec3(1.),.52),hit); nc+=glow*.14;',
  '    float dots=9.; dots=min(dots,length(f-vec2(uDots.x,0.))); dots=min(dots,length(f-vec2(uDots.y,0.))); dots=min(dots,length(vec2(f.x-uDots.z,abs(f.y)-uNeck.x*.33))); dots=min(dots,length(f-vec2(uDots.w,0.))); nc=mix(nc,mix(uInlay,uLine,.35),1.-smoothstep(.27-wy,.27+wy,dots));',
  '    float nut=f.x-uEnds.x; nc=mix(nc,mix(uHoleCol,uInlay,.10)*1.18,1.-smoothstep(-.34-wx,-.34,nut)); nc=mix(nc,vec3(.97,.95,.88),(1.-smoothstep(.17,.17+wx,abs(nut+.17)))*(1.-smoothstep(-wf,wf,abs(f.y)-uNeck.x+.08)));',
  '    if(uNeck.w<90.){ float cz=(.42-uEye.z)/d.z; vec2 k=uEye.xy+d.xy*cz-vec2(uNeck.w,0.); vec2 kb=vec2(abs(k.x),max(0.,abs(k.y)-uNeck.x-.05)); float cd=length(kb)-.46; vec2 ks=q-vec2(uNeck.w+.25,0.); nc*=1.-.40*(1.-smoothstep(0.,.9,length(vec2(ks.x,max(0.,abs(ks.y)-uNeck.x)))-.4)); vec3 cc=mix(uInlay*1.12,uInlay*.62,smoothstep(-.42,.42,k.x)); cc=mix(cc,uInk*.6,smoothstep(-.10-wx,-.10,cd)); nc=mix(nc,cc,1.-smoothstep(-wx,wx,cd)); }',
  '    nc*=1.-ss*.35; nc*=1.-hs*.45; nc=mix(nc,neck*.55,clamp(side/max(up1+side,.001),0.,1.)); float al=clamp(up1+side,0.,1.); c=mix(c,vec4(nc,1.),al);',
  '  }',
  '  float tb=(-.55-uEye.z)/d.z; vec2 b=uEye.xy+d.xy*tb-vec2(uBridge.x,0.); float bl=uBridge.z; float bw=uBridge.y*(1.+.314*smoothstep(bl*.9,0.,abs(b.y))); float up2=(1.-smoothstep(-wx,wx,abs(b.x)-bw))*(1.-smoothstep(-wy,wy,abs(b.y)-bl)); vec2 b0=q-vec2(uBridge.x,0.); float lo2=(1.-smoothstep(-wx,wx,abs(b0.x)-bw))*(1.-smoothstep(-wy,wy,abs(b0.y)-bl)); float sd2=max(0.,lo2-up2);',
  '  if(up2+sd2>.003){ vec3 wood=mix(uHoleCol,uInk,.3); vec3 bc=wood*(1.05-.12*b.x); float sad=(1.-smoothstep(.10,.10+wx,abs(b.x+uBridge.x-uNeck.y-.05)))*(1.-smoothstep(uBridge.w,uBridge.w+wy,abs(b.y))); bc=mix(bc,vec3(.97,.95,.88),sad); float yy=9.; for(int i=0;i<6;i++) yy=min(yy,abs(b.y-uVib[i].w)); float pin=length(vec2(b.x-.25,yy)); bc=mix(bc,vec3(.97,.95,.88),1.-smoothstep(.20-wx,.20+wx,pin)); bc*=1.-s*.45; bc=mix(bc,wood*.55,clamp(sd2/max(up2+sd2,.001),0.,1.)); c=mix(c,vec4(bc,1.),clamp(up2+sd2,0.,1.)); }',
  // past the edge of the guitar: its binding, and the floor far below
  '  if(uGround>.003){ float e=q.y-rim(q.x); float we=wy*1.2; float bind=smoothstep(-we,we,e+.42); if(bind>0.){',
  '    vec3 bc=mix(uLine.r>.5?vec3(1.):uTop,uInk,smoothstep(-we,we,.05-abs(e+.36))*.65)*(1.-s*.35); float past=smoothstep(-we,we,e); float drop=exp(-max(e,0.)*.42);',
  '    float wood=(1.-smoothstep(.05,.20,.26*wx))*mix(1.,.25+.75*exp(-max(e,0.)*.14),.5-.5*uTurn.x); vec3 fl=uFloor*(1.-.05*wood*hashf(floor(h.x*.26+3.))); float seam=abs(fract(h.x*.26)-.5); fl*=1.-.10*wood*smoothstep(.5-.26*wx*1.5-.012,.5,seam); fl*=1.-drop*.42; bc=mix(bc,fl,past); float al=bind*uGround; c=mix(c,vec4(bc,1.),al); } }',
  `  gl_FragColor=c;${PLAIN}`,
  '}',
].join('\n');

// Your foot, on the floor, tapping the beat.
export const VS_FOOT =
  'attribute vec2 aP; uniform vec4 uAt; uniform vec4 uSize; uniform mat4 uCam; varying vec2 vUv; varying vec2 vQ; void main(){ vUv=aP; vec2 p=(aP-vec2(.5,0.))*uSize.xy; p.y*=uSize.z; float a=uAt.w; p=vec2(p.x*cos(a)-p.y*sin(a),p.x*sin(a)+p.y*cos(a)); vQ=uAt.xy+p; gl_Position=uCam*vec4(uAt.xyz+vec3(p,0.),1.); }';

// kind 0: the shoe itself. kind 1: its shadow. Neither shows on this side of the guitar's edge.
export const FS_FOOT = `precision highp float; varying vec2 vUv; varying vec2 vQ; uniform sampler2D uPic; uniform vec4 uTint; uniform float uKind; uniform float uOn; uniform float uPx; uniform float uGrey; ${RIM} void main(){ float on=smoothstep(-uPx,uPx,vQ.y-rim(vQ.x)); vec4 c=texture2D(uPic,vUv); if(uKind<.5) c=mix(c,vec4(uTint.rgb*c.a,c.a),uTint.a); else c=vec4(uTint.rgb,1.)*c.a*uTint.a; c.rgb*=1.-.45*(1.-uKind)*exp(-max(vQ.y-rim(vQ.x),0.)*.55); gl_FragColor=c*on*(uKind<.5?uOn:1.);${PLAIN} }`;

// One string, always turned to the eye. When it rings, this is the blur your eye sees: the time it spends at each height.
export const VS_STRING =
  'attribute vec2 aP; uniform vec4 uRect; uniform float uY; uniform vec3 uUp; uniform mat4 uCam; varying vec2 vP; void main(){ vP=mix(uRect.xy,uRect.zw,aP); gl_Position=uCam*vec4(vec3(vP.x,uY,0.)+uUp*vP.y,1.); }';

export const FS_STRING = [
  'precision highp float;',
  'varying vec2 vP;',
  'uniform float uY; uniform float uThick; uniform vec4 uV; uniform vec2 uEnds; uniform float uKind; uniform float uCapo; uniform float uFlash; uniform float uPx; uniform vec3 uGlow; uniform vec3 uUp; uniform vec3 uMark; uniform vec3 uLine; uniform float uGrey;',
  'uniform sampler2D uShade; uniform vec4 uShadeAt; uniform float uShadeOn; uniform vec2 uSun;',
  'float cover(float v,float r,float a){ return (asin(clamp((v+r)/a,-1.,1.))-asin(clamp((v-r)/a,-1.,1.)))/3.14159; }',
  'void main(){',
  '  float tri=vP.x<uV.z?max(0.,vP.x-uEnds.x)/(uV.z-uEnds.x):(uEnds.y-vP.x)/(uEnds.y-uV.z);',
  '  float belly=sin(clamp((vP.x-uEnds.x)/(uEnds.y-uEnds.x),0.,1.)*3.14159);',
  '  float v=vP.y-uV.x*uUp.y*tri; float amp=uV.y*belly; float px=uPx*.6; float R=max(uThick,uPx*.55);',
  '  float still=1.-smoothstep(R-px,R+px,abs(v));',
  '  float blur=cover(v,R+px*.5,amp+R)*1.25;',
  '  float m=smoothstep(uPx*.25,uPx*1.6,amp);',
  '  float al=mix(still,min(1.,blur),m);',
  '  float n=clamp(v/R,-1.,1.);',
  '  bool wound=uKind>.5&&uKind<1.5; bool nylon=uKind>1.5;',
  '  float wind=wound?sin((vP.x+v*.55)*6.28318/max(uPx*2.2,uThick*.62)):0.;',
  '  float k=.40+.52*smoothstep(-.9,.75,n)+wind*.16*(1.-m)*(1.-abs(n)*.5);',
  '  float spec=exp(-pow((n-.38)/.20,2.))*(.75+wind*.35*(1.-m));',
  '  vec3 lo=wound?vec3(.30,.17,.09):nylon?vec3(.56,.52,.45):vec3(.36,.40,.46); vec3 hi=wound?vec3(.90,.66,.40):nylon?vec3(1.,.98,.92):vec3(.90,.93,.96);',
  '  vec3 c=mix(lo,hi,clamp(k,0.,1.))+spec*vec3(1.,.96,.88)*.75;',
  '  c=mix(c,(lo+hi)*.62+.12,m*.6); c=mix(c,uGlow,uFlash*.85);',
  `  vec2 q=(vec2(vP.x,uY)+uSun*${(-TOP).toFixed(2)}-uShadeAt.xy)*uShadeAt.zw; vec2 qe=min(q,1.-q); if(min(qe.x,qe.y)>0.) c*=1.-texture2D(uShade,q).a*uShadeOn*.45*(1.-uFlash)*smoothstep(0.,.16,min(qe.x,qe.y));`,
  '  if(vP.x>uEnds.y) al=0.; al*=smoothstep(.40,.46,abs(vP.x-uCapo));',
  // the sign for a muted string, as in tab: a cross
  '  if(uMark.z>.003){ vec2 x=vec2(vP.x-uMark.x,vP.y); float e=abs(abs(x.x)-abs(x.y))*.7071-.085*uMark.y; float b=max(abs(x.x),abs(x.y))-.30*uMark.y; float cr=(1.-smoothstep(-px,px,e))*(1.-smoothstep(-px,px,b))*uMark.z; float ha=(1.-smoothstep(-px,px,e-.075))*(1.-smoothstep(-px,px,b-.09))*uMark.z*.55; c=mix(c,vec3(.05,.06,.12),ha*(1.-cr)); al=max(al,ha); c=mix(c,uLine,cr); al=max(al,cr); }',
  `  gl_FragColor=vec4(min(c,1.)*al,al);${PLAIN}`,
  '}',
].join('\n');

export const VS_PICK = [
  'attribute vec3 aPos; attribute vec3 aNor; attribute float aIn;',
  'uniform mat4 uCam; uniform mat3 uSee; uniform mat3 uRot; uniform vec3 uTip; uniform float uLen; uniform float uBend;',
  'varying vec3 vN; varying vec3 vL; varying float vIn;',
  'void main(){',
  '  vec3 p=aPos; vec3 n=aNor;',
  '  float u=clamp((.20-p.y)/.70,0.,1.);',
  '  p.z+=uBend*u*u; float slope=2.*uBend*u/.70; n=normalize(vec3(n.x,n.y+slope*n.z,n.z));',
  '  vL=vec3(aPos.xy,u); vIn=aIn; vN=uSee*(uRot*n);',
  '  gl_Position=uCam*vec4(uRot*((p-vec3(0.,-.5,0.))*uLen)+uTip,1.);',
  '}',
].join('\n');

// The colours of the picks. N, V and L are as the eye sees them: x to the right, y up, z to the eye.
export const FS_PICK = [
  'precision highp float;',
  'varying vec3 vN; varying vec3 vL; varying float vIn;',
  'uniform mat3 uSeeRot; uniform int uMat; uniform vec3 uBody; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform sampler2D uMark; uniform float uMarkOn; uniform float uNight; uniform float uAlpha; uniform vec3 uFoil; uniform float uDark; uniform float uFlip; uniform float uGrey;',
  'float hash(vec2 p){ p=fract(p*vec2(127.34,311.71)); p+=dot(p,p+34.23); return fract(p.x*p.y); }',
  'vec2 hash2(vec2 p){ float n=hash(p); return vec2(n,hash(p+n+7.1)); }',
  'float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }',
  'float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }',
  'float box(vec3 r,vec3 c,vec2 half_,float soft){ vec3 z=normalize(c); vec3 x=normalize(cross(vec3(0.,1.,0.),z)); vec3 y=cross(z,x); float k=dot(r,z); if(k<=.02) return 0.; vec2 q=abs(vec2(dot(r,x),dot(r,y))/k)-half_; return (1.-smoothstep(-soft,soft,q.x))*(1.-smoothstep(-soft,soft,q.y)); }',
  'void main(){',
  '  vec3 L=normalize(vec3(-.45,.62,.64)); vec2 p=vL.xy; p.x*=uFlip;',
  '  vec3 dome=uSeeRot*vec3(vL.x*.55,p.y*.42+.02,0.); vec3 N=normalize(vN+dome*vIn); if(N.z<0.) N=-N;',
  '  vec3 V=vec3(0.,0.,1.); vec3 r=reflect(-V,N);',
  '  vec3 base=uA; float gloss=1.; float deep=0.;',
  '  if(uMat==0){', // tortoiseshell
  '    vec2 w=vec2(noise(p*4.2+3.7),noise(p*4.2+11.2)); vec2 q=mat2(.86,.5,-.5,.86)*p*vec2(5.6,3.6)+w*1.15+vec2(4.9,1.7);',
  '    float a=noise(q)*.62+noise(q*2.1+5.)*.27+noise(q*4.6+9.)*.11; float b=noise(p*9.+w*2.+19.);',
  '    float dark=smoothstep(.535,.615,a); float mid=smoothstep(.40,.56,a);',
  '    base=mix(uA*(.90+.20*b),uB,mid*.80); base=mix(base,uC,dark*.96); deep=1.-dark*.85;',
  '  } else if(uMat==1){', // pearl
  '    vec2 q=p*vec2(6.,7.5)+vec2(fbm(p*4.),fbm(p*4.+9.))*1.3; vec2 i=floor(q); float d1=9.,d2=9.; vec2 id=vec2(0.);',
  '    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 o=hash2(i+g); float d=length(g+o-fract(q)); if(d<d1){ d2=d1; d1=d; id=i+g; } else if(d<d2) d2=d; }',
  '    vec2 t=hash2(id+3.3)*2.-1.; float sh=.5+.5*sin(6.*dot(t,N.xy*2.4)+t.x*6.+ (q.x*t.y-q.y*t.x)*1.4);',
  '    base=mix(uB,uA,smoothstep(.05,.95,sh)); base=mix(base,uC,smoothstep(.62,1.,sh)*.5); base*=.93+.07*smoothstep(0.,.10,d2-d1);',
  '  } else if(uMat==2){', // solid, a little grainy
  '    base=uA*(.965+.07*noise(p*150.)); gloss=.35;',
  '  } else {', // see-through colour
  '    base=mix(uA,uB,smoothstep(-.5,.55,p.y+.18*fbm(p*3.))); deep=1.;',
  '  }',
  '  float nl=dot(N,L); float dif=.62+.46*nl;',
  '  vec3 c=base*dif; c+=base*deep*.20*(1.-vIn*.6);',
  '  float mk=texture2D(uMark,vec2(p.x+.5,p.y+.5)).a*uMarkOn; if(vN.z>0.) c=mix(c,uFoil*(.74+.40*max(0.,nl)),mk*.94);',
  '  float fr=.05+.95*pow(1.-max(0.,N.z),5.);',
  '  float soft=mix(.42,.055,gloss);',
  '  float hi=box(r,vec3(-.62,.78,.62),vec2(.55,.36),soft)*1.+box(r,vec3(.95,.12,.42),vec2(.10,.95),soft)*.55+box(r,vec3(-.1,-.95,.35),vec2(.9,.12),soft*1.5)*.25;',
  '  vec3 room=mix(uBody*.55,vec3(1.),smoothstep(-.6,.9,r.y));',
  '  c+=room*fr*.55+vec3(hi)*mix(.13,.36,gloss)*(1.+fr*3.);',
  '  float rim=1.-vIn; c+=rim*max(0.,nl)*mix(base*1.1,vec3(1.),.22+.33*dot(base,vec3(.33)))*.46; c*=1.-rim*.35*max(0.,-dot(N,normalize(vec3(-.5,.7,.1))));',
  '  c+=smoothstep(.55,1.,rim)*mix(base,vec3(1.),.35)*.30*max(0.,dot(N,normalize(vec3(.55,-.75,.25))));',
  '  c*=mix(1.,.58,uNight);',
  `  c*=1.-uDark; gl_FragColor=vec4(min(c,1.)*uAlpha,uAlpha);${PLAIN}`,
  '}',
].join('\n');

// The hand: up to three shapes at a time, and the arm bending at the wrist, which is at 0, 0, 0.
export const VS_HAND = [
  'attribute vec3 aP0; attribute vec4 aN0; attribute vec3 aP1; attribute vec4 aN1; attribute vec3 aP2; attribute vec4 aN2; attribute vec4 aC;',
  'uniform mat4 uCam; uniform vec3 uMix; uniform mat3 uRot; uniform vec3 uAt; uniform mat3 uArm;',
  'varying vec3 vN; varying vec3 vW; varying vec4 vC; varying float vAo;',
  'void main(){',
  '  vec3 p=aP0*uMix.x+aP1*uMix.y+aP2*uMix.z; vec4 n=aN0*uMix.x+aN1*uMix.y+aN2*uMix.z; float k=smoothstep(0.,1.,aC.z);',
  '  p=mix(p,uArm*p,k); vec3 m=mix(n.xyz,uArm*n.xyz,k);',
  '  vW=uRot*p+uAt; vN=uRot*m; vAo=n.w; vC=aC; gl_Position=uCam*vec4(vW,1.);',
  '}',
].join('\n');

export const FS_PLAIN = 'precision mediump float; void main(){ gl_FragColor=vec4(0.,0.,0.,1.); }';

// Skin: light goes in a little way and comes out red, folds are dark, nails shine. The guitar's colour is thrown back from below.
export const FS_HAND = [
  'precision highp float;',
  'varying vec3 vN; varying vec3 vW; varying vec4 vC; varying float vAo;',
  'uniform sampler2D uSkin; uniform vec3 uTone; uniform vec3 uEye; uniform vec3 uLight; uniform vec3 uBody; uniform vec3 uCloth; uniform vec3 uCuff; uniform float uNight; uniform float uGrey;',
  'void main(){',
  '  vec3 N=normalize(vN), V=normalize(uEye-vW), H=normalize(uLight+V); float nl=dot(N,uLight), nv=max(dot(N,V),0.), nh=max(dot(N,H),0.);',
  '  vec3 body=uBody*uBody; float up=N.z*.5+.5; vec3 c; float ao=vAo;',
  '  if(vC.x<0.){', // the sleeve
  '    float a=-1.-vC.x; vec3 b=mix(uCuff,uCloth,smoothstep(3.18,3.26,a)); float th=fract(vC.y*110.+a*2.4); b*=.93+.10*smoothstep(.2,.5,abs(th-.5)); float st=1.-smoothstep(.02,.05,min(abs(a-.62),abs(a-2.72))); b=mix(b,uCuff*1.25+.06,st*step(.45,fract(vC.y*46.))*.8); b*=b;',
  '    float d=clamp((nl+.25)/1.25,0.,1.); c=b*(d*1.25+ao*mix(body*.45,vec3(.42,.44,.50),up))*mix(.55,1.,ao); c+=pow(1.-nv,3.)*.05*ao;',
  '  } else {',
  '    vec3 b=uTone*texture2D(uSkin,vC.xy).rgb*2.; float nail=vC.w; b=mix(b,mix(b,vec3(.98,.80,.76)*max(max(uTone.r,uTone.g),.45)*1.12,.42),nail); b*=b;',
  '    vec3 w=vec3(.44,.22,.15); vec3 d=clamp((nl+w)/(1.+w),0.,1.); d*=d;',
  '    vec3 fold=pow(vec3(ao),vec3(.70,1.05,1.20));',
  '    vec3 amb=mix(body*.62+vec3(.03,.01,.0),vec3(.40,.41,.46),smoothstep(.12,.80,up));',
  '    c=b*(d*1.30*mix(vec3(1.),fold,.50)+fold*amb*.92);',
  '    float rough=mix(24.,120.,nail); float sp=pow(nh,rough)*mix(.15,.55,nail)+pow(nh,7.)*.035; float fr=pow(1.-nv,4.);',
  '    c+=(sp*max(nl,0.)+fr*.13*up)*fold*mix(vec3(1.),vec3(1.,.93,.88),.6);',
  '  }',
  `  c*=(1.+c*.12)/(1.+c*.42); c=sqrt(max(c,0.)); c=mix(c,c*vec3(.44,.50,.66),uNight); gl_FragColor=vec4(min(c,1.),1.);${PLAIN}`,
  '}',
].join('\n');

// A soft blur, one way at a time.
export const FS_BLUR =
  'precision mediump float; varying vec2 vUv; uniform sampler2D uPic; uniform vec2 uGo; void main(){ float a=texture2D(uPic,vUv).a*.16; a+=(texture2D(uPic,vUv+uGo).a+texture2D(uPic,vUv-uGo).a)*.15; a+=(texture2D(uPic,vUv+uGo*2.).a+texture2D(uPic,vUv-uGo*2.).a)*.12; a+=(texture2D(uPic,vUv+uGo*3.).a+texture2D(uPic,vUv-uGo*3.).a)*.085; a+=(texture2D(uPic,vUv+uGo*4.).a+texture2D(uPic,vUv-uGo*4.).a)*.065; gl_FragColor=vec4(0.,0.,0.,a); }';

// Two shaders as one program, with all its settings (u) and its inputs (a).
export function program(gl, vs, fs) {
  const p = gl.createProgram();
  [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ].forEach((s) => {
    const h = gl.createShader(s[0]);
    gl.shaderSource(h, s[1]);
    gl.compileShader(h);
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getShaderInfoLog(h));
    }
    gl.attachShader(p, h);
  });
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getProgramInfoLog(p));
  }
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
    u[name] = gl.getUniformLocation(p, name);
  }
  return {
    p,
    u,
    a(k) {
      return gl.getAttribLocation(p, k);
    },
  };
}
