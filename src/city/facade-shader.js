// The far façade: what a Hong Kong building shows from the tram beyond the reach of the modelled windows. Drawn in the fragment
// shader on plain walls, in metres, so the kit's distant shells and the surveyed towers share one look. Every part is an area-weighted
// box, so it melts into the right average colour with distance instead of shimmering.
// hkFacade(p, bay, fl, H, style, seed, wall, trim, glassTone): p = metres along the wall and above the first floor; H = height.
// style 0 public housing · 1 private flats · 2 glass flats · 3 curtain-wall office · 4 office block · 5 factory · 6 godown · 7 podium · 8 village house
export const STYLE={'prh-harmony':0,'prh-trident':0,'prh-slab':0,'private-cross':1,'private-glass':2,'village-houses':8,'office-grade-a':3,ginza:3,
 'office-classic':4,'industrial-office':4,'flatted-factory':5,'factory-estate':5,'logistics-centre':6,godown:5};
export const FACADE=`
struct HkFace{vec3 colour;float glass;float lit;float tone;vec2 tilt;float relief;float rough;};// relief: height in metres; rough: of the wall between the windows
float hkH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float hkBox(vec2 p,vec2 c,vec2 h,vec2 a){vec2 k=clamp((h-abs(p-c))/a+.5,0.,1.)*min(vec2(1.),2.*h/a);return k.x*k.y;}
float hkSoft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hkH(i),hkH(i+vec2(1,0)),f.x),mix(hkH(i+vec2(0,1)),hkH(i+vec2(1,1)),f.x),f.y);}
HkFace hkFacade(vec2 p,float bay,float fl,float H,float style,float seed,vec3 wall,vec3 trim,vec3 glazing){
 HkFace o;vec2 a=max(vec2(fwidth(p.x),fwidth(p.y))*.8,vec2(.004));
 bool close=max(a.x,a.y)<.13;                             // frames, units and stains are under a pixel beyond this
 float ground=step(p.y,0.);
 if(ground>.5){style=7.;fl=4.6;p.y+=4.6;bay=max(bay,4.);}
 vec2 q=p/vec2(bay,fl),cell=floor(q),m=vec2((q.x-cell.x-.5)*bay,(q.y-cell.y)*fl);
 float s=floor(seed*4096.)*.37;
 float col=abs(mod(cell.x+floor(seed*7.),8.)-3.5);        // flats repeat and mirror, as real plans do
 float t=hkH(vec2(floor(col)+11.,s)),h=hkH(cell+s),h2=hkH(cell*1.7+s+9.),h3=hkH(cell*2.3-s+4.);
 // Weathering: broad blotches, rain streaks under the sills, a paler repaint here and there.
 float grime=close?hkSoft(vec2(p.x*.9+s,p.y*.045))*.55+hkSoft(p*vec2(.16,.10)+s)*.45:hkSoft(p*vec2(.16,.10)+s);
 vec3 w=wall*(.84-.24*grime);
 float win=0.,recess=0.,ac=0.,lit=h;vec3 c;vec2 wc=vec2(0.,1.55),wh=vec2(bay*.3,.66);vec3 gt=glazing;float bars=2.,average=.3;
 if(style<1.5||style>7.5){                                 // flats: wide living rooms, bedrooms, kitchens, dark light-wells
  bool own=style>.5;
  if(t<.36){wh=vec2(bay*.37,own?.84:.70);wc.y=1.62;bars=3.;}
  else if(t<.64){wh=vec2(bay*.25,.62);wc=vec2(-bay*.10,1.6);}
  else if(t<.83){wh=vec2(bay*.13,.42);wc=vec2(-bay*.16,1.85);bars=1.;}
  else{recess=1.;wh=vec2(bay*.16,.5);wc=vec2(0.,1.75);bars=1.;}
  if(!own){                                                // estate livery: painted strips and top floors
   if(hkH(vec2(floor(col)+31.,s))>.70)w=mix(w,trim*(.96-.22*grime),.88);
  }else if(hkH(vec2(floor(col)+31.,s))>.78)w=mix(w,trim*(.96-.22*grime),.6);
  w*=1.-.52*recess;
  if(own&&t<.36){                                          // bay window standing out from the wall: pale sill box, shade below
   w=mix(w,wall,hkBox(m,vec2(0.,.55),vec2(bay*.41,.20),a));w*=1.-.45*hkBox(m,vec2(0.,.24),vec2(bay*.41,.11),a);}
  float side=h2>.5?1.:-1.;
  if(close&&recess<.5){vec2 at=t<.36?vec2(side*bay*.2,.42):vec2(bay*.27,1.0);
   ac=step(h3,own?.86:.62)*hkBox(m,at,vec2(.40,.24),a);
   w*=1.-.42*step(h3,own?.86:.62)*hkBox(m,at-vec2(0.,.42),vec2(.42,.16),a);
   w=mix(w,vec3(.60,.60,.57)*(.8+.3*h),ac*.92);
   w=mix(w,vec3(.12),ac*hkBox(m,at-vec2(.10,0.),vec2(.17,.17),a)*.75);
   if(!own){float wash=step(.80,h)*hkBox(m,vec2(-side*bay*.15,.62),vec2(.55,.20),a);w=mix(w,.25+.55*vec3(h2,h3,fract(h*17.)),wash*.8);}}
  else if(close)w*=1.-.45*hkBox(vec2(m.x,0.),vec2(bay*.3,0.),vec2(.07,1.),a);// soil pipe in the light-well
  average=.27;
 }else if(style<2.5){                                      // glass flats: balcony bays between full-height glazing
  average=.62;
  if(t<.42){recess=.6;wh=vec2(bay*.46,1.30);wc.y=1.62;bars=2.;}else{wh=vec2(bay*.47,1.22);wc.y=1.66;bars=3.;}
 }else if(style<3.5){                                      // curtain wall: every panel glass, spandrel at the slab
  wh=vec2(bay*.488,fl*.5-.30);wc.y=fl*.5+.25;bars=2.;average=.8;
  float plant=step(.5,step(mod(cell.y+floor(seed*9.),19.),.5));
  if(plant>.5){wh=vec2(0.001);w=vec3(.16)*(1.+.5*step(.5,fract(p.y*4.)));}
 }else if(style<4.5){                                      // tiled office: dark bands of window between pale piers
  wh=vec2(bay*.455,fl*.29);wc.y=fl*.56;bars=2.;
  ac=step(h3,.16)*hkBox(m,vec2(bay*.2,.72),vec2(.42,.26),a);w=mix(w,vec3(.6),ac);
 }else if(style<5.5){                                      // factory: steel windows in every bay, painted aprons, pipes, stains
  wh=vec2(bay*.44,1.06);wc.y=2.2;bars=4.;average=.48;
  w=mix(w,trim*(1.05-.3*grime),.25*hkBox(m,vec2(0.,.62),vec2(bay*.42,.42),a));
  ac=step(h3,.42)*hkBox(m,vec2((h2-.5)*bay*.6,.78),vec2(.48,.32),a);
  w*=1.-.35*step(h3,.42)*hkBox(m,vec2((h2-.5)*bay*.6,.30),vec2(.5,.16),a);w=mix(w,vec3(.56,.56,.53),ac);
  if(hkH(vec2(cell.x,s+2.))>.80)w=mix(w,vec3(.42,.42,.40),hkBox(vec2(m.x,0.),vec2(bay*.44,0.),vec2(.13,1.),a));
  gt*=.75;
 }else if(style<6.5){                                      // godown: blank walls, high vents, a company band
  wh=vec2(bay*.26,.34);wc.y=fl-1.1;average=.08;bars=3.;
  w=mix(w,trim,step(H-p.y,5.)*step(1.6,H-p.y)*.85);w*=1.-.10*hkBox(vec2(m.x,0.),vec2(bay*.48,0.),vec2(.05,1.),a);
 }else{                                                    // podium and street level: shopfronts under a sign band
  wh=vec2(bay*.45,fl*.30);wc.y=fl*.37;bars=2.;average=.5;
  vec3 sign=h2<.55?mix(vec3(.62,.05,.04),vec3(.04,.20,.10),step(.3,h2)):mix(vec3(.75,.55,.10),vec3(.05,.12,.35),step(.75,h2));
  w=mix(w,sign,.85*step(h3,.7)*hkBox(m,vec2(0.,fl*.80),vec2(bay*.42,fl*.085),a));
 }
 // Slab edge at every floor: a pale lip over a line of shade.
 float slab=hkBox(vec2(0.,m.y),vec2(0.,.07),vec2(1.,.07),a)+hkBox(vec2(0.,m.y),vec2(0.,fl-.03),vec2(1.,.03),a);
 if(style<2.5||style>3.5)w*=1.+.10*slab-.26*hkBox(vec2(0.,m.y),vec2(0.,fl-.12),vec2(1.,.06),a);
 if(close)w*=1.-.16*hkSoft(vec2(p.x*2.6+s,floor(q.y)*.7))*hkBox(m,vec2(wc.x,.5),vec2(wh.x,.5),a);      // dribbles below the window
 // Window: shaded head and jamb, frame and mullions, glass that differs from pane to pane, curtains drawn in some rooms.
 float open=hkBox(m,wc,wh,a),pane=(m.x-wc.x)/max(wh.x,.01)*.5+.5,up=(m.y-wc.y)/max(wh.y,.01);
 float pi=floor(clamp(pane,0.,.999)*bars),ph=hkH(vec2(pi,h*97.)+cell);
 vec3 g=gt*(style>1.5&&style<4.5?.70+.24*ph:.42+.85*ph);// flats differ from pane to pane; a glazed tower is one even sheet
 float cloth=step(.56,h2)*smoothstep(.05+h3*.9,.12+h3*.9,abs(pane-.5)*2.);
 if(style<2.5||style>7.5)g=mix(g,mix(vec3(.46,.42,.35),vec3(.50,.36,.30),step(.8,h))*(.55+.35*ph),cloth*.72);
 if(style>2.5&&style<4.5)g=mix(g,vec3(.44,.45,.43),step(h3,style<3.5?.0:.12)*smoothstep(h2*1.8-.9,h2*1.8-.82,up)*.45);// office blinds at odd heights
 g*=1.-.62*smoothstep(.62,1.,up)-.25*smoothstep(.55,1.,(wc.x-m.x)/max(wh.x,.01));
 vec2 fr=vec2(style>2.5&&style<3.5?.035:.05);
 float frame=0.;
 if(close){for(float k=0.;k<=bars;k+=1.)frame=max(frame,hkBox(m,vec2(wc.x-wh.x+2.*wh.x*k/bars,wc.y),vec2(fr.x,wh.y),a));
 frame=max(frame,max(hkBox(m,wc+vec2(0.,-wh.y),vec2(wh.x,fr.y),a),hkBox(m,wc+vec2(0.,wh.y*(style<1.5?.38:1.)),vec2(wh.x,fr.y),a)));}
 else frame=.10;
 vec3 fc=style<1.5||style>7.5?vec3(.55,.55,.52):style<2.5?vec3(.42,.43,.44):style<3.5?trim*.7:vec3(.36,.36,.35);
 g=mix(g,fc,frame*.85);
 if(style>1.5&&style<2.5){                                 // balustrade in pale glass, deep shade behind it
  if(recess>.1){g*=.55;float bal=hkBox(m,vec2(0.,.72),vec2(bay*.46,.52),a);g=mix(g,gt*1.25,bal*.7);}
  w=mix(mix(w,gt,.45),wall*.9,slab*.6);}
 win=open*(1.-step(H-1.2,p.y)*(1.-ground));
 float fade=smoothstep(.30,.85,max(a.x/bay,a.y/fl));      // too small to draw: settle on the building's average
 c=mix(w,g,win);
 // Beyond the reach of single windows a tower still shows its dark light-wells, painted strips and refuge floors; those go only when a bay is under a pixel.
 if(style<4.5||style>7.5)average=clamp(4.*wh.x*min(wh.y,fl*.5)/(bay*fl),.05,.85);
 vec3 mean=mix(mix(w,gt*.8,average),mix(wall*.72,gt*.8,.3),smoothstep(.7,1.6,a.x/bay));
 o.colour=mix(c,mean,fade);if(H>75.&&style<4.5&&ground<.5){float up22=mod(p.y+fl*floor(seed*9.),fl*22.);o.colour*=1.-.5*hkBox(vec2(0.,up22),vec2(0.,fl*.55),vec2(1e3,fl*.42),a);}o.glass=mix(win*(1.-frame*.8),average,fade)*(1.-cloth*.5*win);
 o.lit=lit;o.tone=ph;o.tilt=(vec2(ph,h2)-.5)*(1.-fade);
 // What stands out and what sits back, and how each building's wall shines: glazed tile, enamel or metal panel, paint, bare concrete.
 float panel=0.;if(close){vec2 joint=style>4.5&&style<6.5?vec2(2.4,1.2):vec2(.6,.3),k=abs(fract(p/joint+.5)-.5)*joint;panel=1.-smoothstep(0.,max(.02,a.x),min(k.x,k.y));panel*=1.-smoothstep(.1,.3,max(a.x/joint.x,a.y/joint.y));}
 // Edges are bevelled over a hand's width, so that they catch the light from the tram and not only from the pavement.
 vec2 e=max(a*1.3,vec2(.13));float sunk=hkBox(m,wc,wh+.03,e),lip=hkBox(vec2(0.,m.y),vec2(0.,.05),vec2(1.,.10),e)+hkBox(vec2(0.,m.y),vec2(0.,fl),vec2(1.,.10),e);
 o.relief=(-.20*sunk*(style>2.5&&style<3.5?.3:1.)+.22*min(1.,ac)*step(.5,1.-sunk)+(style<2.5||style>3.5?.14:.05)*lip*(1.-sunk)-.015*panel*(1.-open))*(1.-fade);
 o.rough=clamp((style<.5?.62:style<2.5?.30:style<3.5?.26:style<4.5?.28:style<6.5?.74:.4)+.45*(grime-.45)+.10*panel,.16,1.);
 // Tiled and panelled walls are never quite flat: each bay and storey leans its own way and mirrors another piece of sky.
 vec2 lean=(vec2(hkH(floor(p/vec2(bay*.5,fl*.5))+s),hkH(floor(p/vec2(bay*.5,fl*.5))-s))-.5)*(1.-smoothstep(.25,.7,max(a.x,a.y)));
 o.tilt=mix(lean*(o.rough<.6?1.:.35),o.tilt,win);
 // Coping and the shade under it.
 if(ground<.5){float edge=H-p.y;o.colour*=1.-.35*smoothstep(1.55,1.25,edge)*smoothstep(1.0,1.2,edge);}
 return o;}
`;
