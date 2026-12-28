{
const A = Astronomy, $ = id => document.getElementById(id), D = Math.PI/180, MIN = 6e4, HOUR = 36e5;
const clamp = (x,a,b) => Math.min(b,Math.max(a,x)), mix = (a,b,t) => a+(b-a)*t;
const smooth = (a,b,x) => { x = clamp((x-a)/(b-a),0,1); return x*x*(3-2*x); };
const esc = s => String(s).replace(/[&<>"']/g, c => '&#'+c.charCodeAt(0)+';');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const sph = (ra,de) => [Math.cos(de*D)*Math.cos(ra*D), Math.cos(de*D)*Math.sin(ra*D), Math.sin(de*D)];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit = v => { const l = Math.hypot(...v); return v.map(x => x/l); };
const sep = (a,b) => Math.acos(clamp(dot(a,b),-1,1))/D;

// ---------- catalogue
const stars = STAR_CSV.split('\n').map(l => { const [hip,ra,de,mag,bv,name,by,con] = l.split(',');
  return {kind:'star', id:'h'+hip, hip:+hip, ra:+ra, de:+de, mag:+mag, bv:+bv, name, by, con, eq:sph(+ra,+de), h:[0,0,0], x:0, y:0, on:false}; });
const byHip = new Map(stars.map(s => [s.hip,s])), conById = new Map(CONS.map(c => [c.id,c]));
const cons = CONS.map(c => ({...c, kind:'con', id:'c'+c.id, key:c.id, eq:sph(...c.at), h:[0,0,0], fig:c.lines.map(l => l.map(p => ({eq:sph(...p), h:[0,0,0]})))}));
const deep = DEEP.map(d => ({...d, kind:'deep', eq:sph(...d.at), h:[0,0,0]}));
const RADIUS = {Sun:696000, Moon:1737.4, Mercury:2440, Venus:6052, Mars:3396, Jupiter:71492, Saturn:60268, Uranus:25559, Neptune:24764}, AU = 149597870.7;
const bodies = ['Sun','Moon',...Object.keys(PLANETS)].map(n => ({kind:'body', id:n, name:n, h:[0,0,0], eq:[1,0,0], mag:0, dist:1}));
const body = Object.fromEntries(bodies.map(b => [b.name,b]));
const everything = [...bodies, ...stars.filter(s => s.name), ...cons, ...deep], byId = new Map(everything.map(o => [o.id,o]));

// ---------- state
let saved = {}; try { saved = JSON.parse(localStorage.getItem('planetarium')||'{}'); } catch {}
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const offset = (tz,t) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}).formatToParts(t).map(x => [x.type,x.value]));
  return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second) - Math.floor(t/1000)*1000; };
const guess = () => { const o = offset(zone,Date.now()), gap = c => { try { return Math.abs(offset(c.tz,Date.now())-o); } catch { return 1e12; } };
  return CITIES.find(c => c.tz===zone) || [...CITIES].sort((a,b) => gap(a)-gap(b))[0]; };
const S = {loc:saved.loc||guess(), t:Date.now(), live:true, play:false, az:180, alt:30, fov:75, dark:0, lines:true, names:true, milky:true, grid:false, redlight:false, ...saved.opt, sel:null, tour:null};
const keep = () => { try { localStorage.setItem('planetarium', JSON.stringify({loc:S.loc, opt:{dark:S.dark,lines:S.lines,names:S.names,milky:S.milky,grid:S.grid,redlight:S.redlight}})); } catch {} };
let obs, night, R, sunAlt = -30, moonLit = 0, dirty = true;

// ---------- time and place
const clock = t => new Intl.DateTimeFormat(undefined,{timeZone:S.loc.tz,hour:'numeric',minute:'2-digit'}).format(t);
const dayKey = t => new Date(t+offset(S.loc.tz,t)).toISOString().slice(0,10);   // shifted to local first
const rot = t => { const m = A.Rotation_EQJ_HOR(new Date(t),obs).rot; return [0,1,2].map(i => [m[0][i],m[1][i],m[2][i]]); };
const hor = (m,v) => [dot(m[0],v),dot(m[1],v),dot(m[2],v)];
const eqOf = (name,t) => A.Equator(name,new Date(t),obs,false,true);
const vec = e => unit([e.vec.x,e.vec.y,e.vec.z]);
const altaz = h => ({alt:Math.asin(clamp(h[2],-1,1))/D, az:(Math.atan2(-h[1],h[0])/D+360)%360});
const where = (o,t) => altaz(hor(rot(t), o.kind==='body' ? vec(eqOf(o.name,t)) : o.eq));
const altOf = (n,t) => where(body[n],t).alt;
const DIRS = ['north','northeast','east','southeast','south','southwest','west','northwest'];
const dir = az => DIRS[Math.round(az/45)%8];
const ms = x => x ? x.date.getTime() : null;

function findNight(t){
  const lower = s => A.SearchHourAngle('Sun',obs,12,new Date(s),1).time.date.getTime();
  let mid = lower(t-12*HOUR);
  if (mid<t && altOf('Sun',t)>-.8) mid = lower(mid+HOUR*2);
  const at = (d,a,from) => ms(A.SearchAltitude('Sun',obs,d,new Date(from),.5,a));
  const set = at(-1,-.8,mid-12*HOUR), rise = at(1,-.8,mid), start = set ? set-45*MIN : mid-9*HOUR, end = rise ? rise+45*MIN : mid+9*HOUR;
  const n = {mid,set,rise,start,end, darkA:at(-1,-18,mid-12*HOUR), darkB:at(1,-18,mid), low:altOf('Sun',mid), obs:at(-1,-12,mid-12*HOUR)};
  n.key = dayKey(mid-4*HOUR);
  n.up = {}; n.rows = [];
  for (let k = n.start; k<=n.end; k += 10*MIN) { const m = rot(k), r = {t:k, sun:altaz(hor(m,vec(eqOf('Sun',k)))).alt};
    for (const p of ['Moon','Mercury','Venus','Mars','Jupiter','Saturn']) r[p] = altaz(hor(m,vec(eqOf(p,k)))).alt; n.rows.push(r); }
  return n;
}
const floor = {Moon:3,Mercury:4,Venus:4,Mars:8,Jupiter:6,Saturn:8}, dusk = {Moon:0,Mercury:-5,Venus:-3,Jupiter:-4,Mars:-8,Saturn:-8};
const seen = p => night.rows.filter(r => r[p]>floor[p] && r.sun<dusk[p]);
function best(p,from){
  const g = seen(p).filter(r => r.t>=from); if (!g.length) return null;
  return (g.find(r => r[p]>=22) || g.reduce((a,b) => b[p]>a[p] ? b : a)).t;
}
const baseTime = () => { const n = Date.now(); if (n>night.start && n<night.end && altOf('Sun',n)<-10) return n; return night.obs ? night.obs+20*MIN : night.mid; };

function setTime(t){
  S.t = t; R = rot(t); dirty = true;
  const put = o => { const h = o.h, v = o.eq; for (let i=0;i<3;i++) h[i] = R[i][0]*v[0]+R[i][1]*v[1]+R[i][2]*v[2]; };
  for (const b of bodies) { const e = eqOf(b.name,t); b.eq = vec(e); b.dist = e.dist; put(b); }
  stars.forEach(put); deep.forEach(put); for (const c of cons) { put(c); for (const l of c.fig) l.forEach(put); }
  sunAlt = altaz(body.Sun.h).alt;
  if (Math.abs(t-(setTime.slow||0))>10*MIN) { setTime.slow = t; for (const b of bodies) { const i = A.Illumination(b.name,new Date(t)); b.mag = i.mag; b.lit = i.phase_fraction; b.tilt = i.ring_tilt;
    if (b.name==='Moon'||b.name==='Saturn') { const n = A.RotationAxis(b.name,new Date(t)).north; b.pole = [n.x,n.y,n.z]; } }
    const m = A.JupiterMoons(new Date(t)); body.Jupiter.moons = ['io','europa','ganymede','callisto'].map(k => ({name:k[0].toUpperCase()+k.slice(1), v:[m[k].x,m[k].y,m[k].z]})); }
  moonLit = body.Moon.lit*smooth(-2,15,altaz(body.Moon.h).alt);
  $('clock').textContent = clock(t);
  $('slide').value = Math.round((t-night.start)/(night.end-night.start)*1000);
  $('slide').setAttribute('aria-valuetext',clock(t));
}
function setNight(t){
  night = findNight(t);
  const span = night.end-night.start, col = a => { const c = a>0?[126,164,190]:a>-6?mixc([94,90,122],[226,150,120],(a+6)/6):a>-18?mixc([14,18,34],[94,90,122],(a+18)/12):[14,18,34]; return `rgb(${c.map(Math.round)})`; };
  $('track').style.background = `linear-gradient(90deg,${night.rows.filter((r,i) => i%3===0).map(r => `${col(r.sun)} ${((r.t-night.start)/span*100).toFixed(1)}%`)})`;
  const mark = (id,at,txt) => { $(id).textContent = at ? txt+' '+clock(at) : ''; if (at) $(id).style.left = clamp((at-night.start)/span*100,9,91)+'%'; };
  mark('s0',night.set,'Sunset'); mark('s2',night.rise,'Sunrise');
  $('day').value = night.key;
}
const mixc = (a,b,t) => a.map((x,i) => mix(x,b[i],clamp(t,0,1)));
function setPlace(loc, t = Date.now()){
  S.loc = loc; obs = new A.Observer(loc.lat,loc.lon,0); setNight(t); setTime.slow = 0; keep();
}

// ---------- canvases and projection
const gc = $('gl'), sc = $('sky'), fc = $('fx'), c = sc.getContext('2d'), f = fc.getContext('2d');
let W, H, dpr, cx, cy, scale, fwd, right, up;
function layout(){
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio||1,2);
  for (const k of [sc,fc]) { k.width = W*dpr; k.height = H*dpr; } gc.width = W; gc.height = H; dirty = true;
}
function camera(){
  const p = $('panel').getBoundingClientRect(), b = $('bar').getBoundingClientRect(), phone = W<=760;
  const x0 = phone?0:p.right, y0 = phone?64:0, y1 = phone?p.top:b.top;
  cx = (x0+W)/2; cy = (y0+y1)/2; scale = Math.min(W-x0,y1-y0)/2/(2*Math.tan(S.fov*D/4));
  const a = S.az*D, h = S.alt*D;
  fwd = [Math.cos(h)*Math.cos(a),-Math.cos(h)*Math.sin(a),Math.sin(h)]; right = [-Math.sin(a),-Math.cos(a),0]; up = [-Math.sin(h)*Math.cos(a),Math.sin(h)*Math.sin(a),Math.cos(h)];
}
const P = [0,0];
function proj(h){ const z = dot(h,fwd); if (z<-.75) return false; const k = 2*scale/(1+z); P[0] = cx+k*dot(h,right); P[1] = cy-k*dot(h,up); return true; }
const inView = m => P[0]>-m && P[0]<W+m && P[1]>-m && P[1]<H+m;
function unproj(x,y){ const X = (x-cx)/scale, Y = (cy-y)/scale, r = X*X+Y*Y, d = 4+r; return [0,1,2].map(i => (4*X*right[i]+4*Y*up[i]+(4-r)*fwd[i])/d); }

// ---------- sky shader: air glow, twilight, moonlight and Milky Way
const gl = gc.getContext('webgl',{antialias:false}); let U = {}, prog;
if (gl) {
  const sh = (t,s) => { const o = gl.createShader(t); gl.shaderSource(o,s); gl.compileShader(o); if (!gl.getShaderParameter(o,gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  prog = gl.createProgram();
  gl.attachShader(prog,sh(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,`precision highp float;
uniform vec2 c;uniform float s,sa,city,moon,milky;uniform vec3 r,u,w,re,ue,we,sun,mn;uniform sampler2D mw;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
 vec2 p=(gl_FragCoord.xy-c)/s;float q=dot(p,p);vec3 k=vec3(4.*p,4.-q)/(4.+q);
 vec3 d=r*k.x+u*k.y+w*k.z,e=normalize(re*k.x+ue*k.y+we*k.z);
 float a=max(d.z,0.),hz=exp(-a*5.),day=smoothstep(-7.,6.,sa),tw=smoothstep(-18.,-5.,sa);
 vec3 col=mix(vec3(.012,.02,.045),vec3(.045,.075,.11),hz);
 col=mix(col,mix(vec3(.05,.085,.2),vec3(.2,.2,.32),hz),tw*.8);
 col=mix(col,mix(vec3(.16,.36,.66),vec3(.62,.78,.88),exp(-a*3.)),day);
 float g=max(dot(normalize(d.xy+1e-5),normalize(sun.xy+1e-5)),0.);
 float gl0=tw*(1.-smoothstep(3.,16.,sa));
 col+=gl0*(vec3(.75,.3,.1)*exp(-a*9.)*g*g+vec3(.3,.13,.16)*exp(-a*4.)*g)*mix(.55,1.,day);
 col+=vec3(.2,.13,.07)*city*exp(-a*3.2)*(1.-day)+vec3(.035,.03,.03)*city*(1.-day);
 float md=max(dot(d,mn),0.);col+=moon*(1.-day)*(vec3(.03,.04,.06)+min(1.,900./s)*(vec3(.12,.13,.15)*pow(md,40.)+vec3(.25,.25,.24)*pow(md,900.)));
 float m=texture2D(mw,vec2(atan(e.y,e.x)/6.2831853+.5,.5-asin(clamp(e.z,-1.,1.))/3.14159265)).r;
 float n=.55*ns(e*14.)+.3*ns(e*34.)+.15*ns(e*80.);
 m=m*(.45+1.1*n);
 float vis=milky*(1.-tw)*(1.-.75*moon)*max(0.,1.-city*.62)*smoothstep(0.,.3,a);
 col+=vis*m*mix(vec3(.38,.44,.6),vec3(.66,.56,.5),smoothstep(.2,.8,m));
 col+=(h2(gl_FragCoord.xy)-.5)/200.;gl_FragColor=vec4(col,1.);}`));
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(gl.getAttribLocation(prog,'p')); gl.vertexAttribPointer(gl.getAttribLocation(prog,'p'),2,gl.FLOAT,false,0,0);
  for (const n of 'c s sa city moon milky r u w re ue we sun mn mw'.split(' ')) U[n] = gl.getUniformLocation(prog,n);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,1,1,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,new Uint8Array([0]));
  const im = new Image(); im.onload = () => { gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,gl.LUMINANCE,gl.UNSIGNED_BYTE,im);
    for (const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v); dirty = true; }; im.src = MILKY;
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
}
function drawAir(){
  if (!gl) { gc.style.background = sunAlt>0?'#5b8fc0':sunAlt>-12?'#232a48':'#070b14'; return; }
  const eq = v => [0,1,2].map(i => R[0][i]*v[0]+R[1][i]*v[1]+R[2][i]*v[2]);
  gl.viewport(0,0,W,H); gl.uniform2f(U.c,cx,H-cy);
  for (const [k,v] of Object.entries({s:scale,sa:sunAlt,city:S.dark/2,moon:moonLit,milky:+S.milky})) gl.uniform1f(U[k],v);
  for (const [k,v] of Object.entries({r:right,u:up,w:fwd,re:eq(right),ue:eq(up),we:eq(fwd),sun:body.Sun.h,mn:body.Moon.h})) gl.uniform3fv(U[k],v);
  gl.drawArrays(gl.TRIANGLES,0,3);
}

// ---------- sprites
const TINT = ['#a8c2ff','#cddaff','#f7f5ff','#fff0d4','#ffd5a2','#ffb27c'], bin = bv => bv<-.08?0:bv<.2?1:bv<.55?2:bv<.95?3:bv<1.4?4:5;
const sprite = col => { const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), g = x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'#fff'); g.addColorStop(.2,'#fff'); g.addColorStop(.36,col); g.addColorStop(.42,col+'70'); g.addColorStop(.62,col+'22'); g.addColorStop(1,col+'00'); x.fillStyle = g; x.fillRect(0,0,64,64); return k; };
const glow = TINT.map(sprite), planetGlow = Object.fromEntries(Object.entries(PLANETS).map(([n,p]) => [n,sprite(p.color)]));
const moonFace = (() => { const k = document.createElement('canvas'); k.width = k.height = 512; const x = k.getContext('2d'); x.beginPath(); x.arc(256,256,255,0,7); x.clip();
  const g = x.createRadialGradient(256,256,60,256,256,256); g.addColorStop(0,'#f3eee2'); g.addColorStop(1,'#cfc8ba'); x.fillStyle = g; x.fillRect(0,0,512,512);
  const at = (lo,la) => [256+255*Math.cos(la*D)*Math.sin(lo*D),256-255*Math.sin(la*D)];
  const spot = (lo,la,r,col,blur) => { const [X,Y] = at(lo,la); x.save(); x.translate(X,Y); x.rotate(Math.atan2(Y-256,X-256)); x.scale(Math.max(.2,Math.sqrt(1-Math.min(1,((X-256)**2+(Y-256)**2)/65025))),1); const q = x.createRadialGradient(0,0,0,0,0,r*4.6); q.addColorStop(0,col); q.addColorStop(blur,col); q.addColorStop(1,col.slice(0,7)+'00'); x.fillStyle = q; x.beginPath(); x.arc(0,0,r*4.6,0,7); x.fill(); x.restore(); };
  for (const m of [[-16,33,19],[18,28,12],[31,8,14],[59,17,8],[51,-6,11],[35,-15,7],[-17,-20,12],[-39,-24,8],[-55,20,20],[-48,-2,16],[-22,-10,10],[3,13,6],[-10,57,6],[10,57,6],[28,57,5]]) spot(...m,'#8d8a86c0',.62);
  for (let i=0;i<8;i++) { x.strokeStyle = '#ffffff30'; x.lineWidth = 5; const [X,Y] = at(-11,-43), q = i*.785+.3; x.beginPath(); x.moveTo(X,Y); x.lineTo(X+Math.cos(q)*170,Y+Math.sin(q)*170); x.stroke(); }
  for (const m of [[-11,-43,4],[-20,10,4],[-38,8,2.5],[-47,24,2]]) spot(...m,'#fffdf6e0',.3);
  return k; })();

// ---------- horizon
const hill = (az,q) => Math.sin(az*D*3+q)*.5+Math.sin(az*D*7+q*2.1)*.3+Math.sin(az*D*17+q*.7)*.15;
const profile = [[],[]];
for (let i=0;i<720;i++) profile[0].push([i/2, 1.7+hill(i/2,1)*1.3]);
{ let s = 7; const rnd = () => (s = (s*16807)%2147483647)/2147483647;
  for (let az=0; az<360;) { const base = .5+hill(az,4)*.55, w = .5+rnd()*.7, tall = rnd()<.72 ? .5+rnd()*1.5*(1+hill(az,9)) : .1, B = Math.max(0,base);
    profile[1].push([az,B],[az+w*.28,B+tall*.45],[az+w*.24,B+tall*.45],[az+w*.42,B+tall*.8],[az+w*.5,B+tall],[az+w*.58,B+tall*.8],[az+w*.76,B+tall*.45],[az+w*.72,B+tall*.45]); az += w; } }
const land = profile.map(p => p.map(([az,al]) => [Math.cos(al*D)*Math.cos(az*D),-Math.cos(al*D)*Math.sin(az*D),Math.sin(al*D)]));
function ground(){
  const day = smooth(-8,5,sunAlt), lum = moonLit*.5;
  [mixc([13+lum*14,19+lum*18,27+lum*22],[104,126,128],day),mixc([4+lum*5,7+lum*7,10+lum*8],[44,62,46],day)].forEach((col,i) => {
    c.beginPath(); c.rect(-10,-10,W+20,H+20);
    let first = true; for (const h of land[i]) { const z = dot(h,fwd), k = 2*scale/Math.max(.004,1+z), x = cx+k*dot(h,right), y = cy-k*dot(h,up); first ? c.moveTo(x,y) : c.lineTo(x,y); first = false; }
    c.closePath(); c.fillStyle = `rgb(${col.map(Math.round)})`; c.fill('evenodd'); });
}

// ---------- drawing
let boxes = [];
const SERIF = 'Alegreya, Georgia, serif', SANS = '"Alegreya Sans", Optima, sans-serif';
function label(t,x,y,font,col,center,force){
  c.font = font; const w = c.measureText(t).width, x0 = center ? x-w/2 : x, b = [x0-3,y-11,x0+w+3,y+5];
  if (!force && boxes.some(o => b[0]<o[2] && b[2]>o[0] && b[1]<o[3] && b[3]>o[1])) return; boxes.push(b);
  c.fillStyle = col; c.fillText(t,x0,y);
}
const eps = 1e-3, tangent = (o,v) => { const n = unit(o.eq.map((x,i) => x+v[i]*eps)); proj(o.h); const a = P[0], b = P[1]; proj(hor(R,n)); return Math.atan2(P[1]-b,P[0]-a); };
const conSel = () => S.sel?.kind==='con' ? S.sel.key : null;
let limit = 6;
const starR = m => clamp(.62*1.33**(limit-m),.45,5.6);
function chains(stop){ if (!stop?.lines) return []; if (typeof stop.lines==='string') return cons.find(k => k.key===stop.lines).fig.map(l => l.map(p => p.h));
  return stop.lines.map(l => l.map(p => typeof p==='number' ? byHip.get(p)?.h : hor(R,sph(...p))).filter(Boolean)); }
function path(l){ let pen = false; for (const h of l) { if (!proj(h)) { pen = false; continue; } pen ? c.lineTo(P[0],P[1]) : c.moveTo(P[0],P[1]); pen = true; } }

function draw(){
  camera(); drawAir(); boxes = [];
  c.setTransform(dpr,0,0,dpr,0,0); c.clearRect(0,0,W,H);
  const stop = S.tour && S.tour.stops[S.tour.i], zoom = clamp(2.2*Math.log10(75/S.fov),0,3), nightly = 1-smooth(-12,2,sunAlt);
  limit = Math.min(6.2,[6,4.7,3.4][S.dark]+zoom-moonLit*.9); limit = mix(-4.2,limit,nightly);
  if (S.grid) { c.strokeStyle = '#f8ecdc26'; c.lineWidth = 1; c.beginPath();
    const pt = (az,al) => [Math.cos(al*D)*Math.cos(az*D),-Math.cos(al*D)*Math.sin(az*D),Math.sin(al*D)];
    for (const al of [15,30,45,60,75]) path(Array.from({length:121},(_,i) => pt(i*3,al)));
    for (let az=0;az<360;az+=30) path(Array.from({length:18},(_,i) => pt(az,i*5))); c.stroke();
    for (const al of [15,30,45,60,75]) if (proj(pt(S.az,al)) && inView(0)) label(al+'°',P[0]+4,P[1]-4,'14px '+SANS,'#f8ecdca0'); }
  const la = smooth(-1,-9,sunAlt);
  if (S.lines && sunAlt<-1) { c.lineWidth = 1; c.strokeStyle = `rgba(226,190,184,${.3*(1-smooth(-9,-1,sunAlt))})`; c.beginPath(); for (const k of cons) for (const l of k.fig) path(l.map(p => p.h)); c.stroke(); }
  const pick = conSel() && cons.find(k => k.key===conSel());
  const hot = stop ? chains(stop) : pick ? pick.fig.map(l => l.map(p => p.h)) : [];
  if (hot.length) { c.lineWidth = 2; c.strokeStyle = '#ff9c8ad0'; c.lineJoin = 'round'; c.beginPath(); hot.forEach(path); c.stroke(); }
  // deep sky
  c.globalCompositeOperation = 'lighter';
  for (const o of deep) { o.on = proj(o.h) && inView(60) && o.h[2]>.03; if (!o.on) continue; o.x = P[0]; o.y = P[1]; const v = smooth(-1.2,1.5,limit-o.mag)*nightly; o.vis = v>.05; if (!o.vis) continue;
    const r = Math.max(4,o.size*D*scale*.6), g = c.createRadialGradient(o.x,o.y,0,o.x,o.y,r); g.addColorStop(0,`rgba(196,208,235,${.55*v})`); g.addColorStop(.35,`rgba(150,170,215,${.22*v})`); g.addColorStop(1,'rgba(120,140,200,0)');
    c.save(); c.translate(o.x,o.y); if (o.id==='M31') { c.rotate(.6); c.scale(1,.38); } c.translate(-o.x,-o.y); c.fillStyle = g; c.beginPath(); c.arc(o.x,o.y,r,0,7); c.fill(); c.restore(); }
  // stars, brightest first
  const big = Math.min(1.5,1+zoom*.16)*(W<=760?.78:1);
  for (const s of stars) { s.on = false; if (s.h[2]<-.02) continue; const low = s.h[2]<.35 ? .28/(s.h[2]+.09)-.63 : 0, m = s.mag+Math.max(0,low);
    if (m>limit+.4) { if (s.mag>limit+.4) break; continue; } if (!proj(s.h) || !inView(20)) continue;
    s.on = true; s.x = P[0]; s.y = P[1]; s.r = starR(m)*big; const q = s.r*3.1; c.globalAlpha = clamp((limit+.6-m)*.55,.16,1); c.drawImage(glow[bin(s.bv)],s.x-q,s.y-q,q*2,q*2); }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  // Sun, planets, Moon: farthest first
  for (const b of [...bodies].sort((p,q) => q.dist-p.dist)) { b.on = false; if (b.h[2]<-.03 || !proj(b.h) || !inView(80)) continue; b.x = P[0]; b.y = P[1];
    const real = Math.asin(RADIUS[b.name]/AU/b.dist)*scale;
    if (b.name==='Sun') { b.on = true; b.r = Math.max(real,15); const g = c.createRadialGradient(b.x,b.y,0,b.x,b.y,b.r*5); g.addColorStop(0,'#fffbe8'); g.addColorStop(.19,'#fff3c4'); g.addColorStop(.22,'#ffe7a066'); g.addColorStop(1,'#ffd08000'); c.fillStyle = g; c.beginPath(); c.arc(b.x,b.y,b.r*5,0,7); c.fill(); continue; }
    if (b.name==='Moon') { b.on = true; const r = b.r = Math.max(real,13), day = smooth(-6,4,sunAlt), n = tangent(b,b.pole); c.globalAlpha = 1-.25*day;
      c.save(); c.translate(b.x,b.y); c.save(); c.rotate(n+Math.PI/2); c.drawImage(moonFace,-r,-r,2*r,2*r); c.restore();
      c.rotate(tangent(b,body.Sun.eq)); const k = 1-2*b.lit; c.beginPath(); c.arc(0,0,r+.6,Math.PI/2,Math.PI*1.5); c.ellipse(0,0,Math.abs(k)*(r+.6),r+.6,0,-Math.PI/2,Math.PI/2,k<0); c.closePath(); c.fillStyle = day>.5?'#7ea3c4':'#0a101cee'; c.fill(); c.restore(); c.globalAlpha = 1; continue; }
    if (b.mag>limit+.4) continue; b.on = true; b.r = Math.max(real,starR(b.mag)*big*1.12);
    if (b.name==='Jupiter' && real>1.2) for (const m of b.moons) { const v = unit(b.eq.map((x,i) => x*b.dist+m.v[i])); proj(hor(R,v)); m.x = P[0]; m.y = P[1]; c.drawImage(glow[3],m.x-5,m.y-5,10,10); if (real>3) label(m.name,m.x-14,m.y+22,'14px '+SANS,'#f8ecdcb0'); }
    if (real>3) { const pole = b.pole && tangent(b,b.pole);
      const ring = (a,z) => { c.save(); c.translate(b.x,b.y); c.rotate(pole+Math.PI/2); c.strokeStyle = '#d9c08ccc'; c.lineWidth = real*.62; c.beginPath(); c.ellipse(0,0,real*1.85,real*1.85*Math.max(.03,Math.abs(Math.sin(b.tilt*D))),0,a,z); c.save(); c.lineWidth = Math.max(1,real*.16); c.stroke(); c.restore(); c.restore(); };
      const front = b.tilt>=0; if (b.name==='Saturn') ring(front?Math.PI:0,front?2*Math.PI:Math.PI);
      c.fillStyle = PLANETS[b.name].color; c.beginPath(); c.arc(b.x,b.y,real,0,7); c.fill();
      if (b.name==='Venus'||b.name==='Mercury'||b.name==='Mars') { c.save(); c.translate(b.x,b.y); c.rotate(tangent(b,body.Sun.eq)); const k = 1-2*b.lit; c.beginPath(); c.arc(0,0,real+.5,Math.PI/2,Math.PI*1.5); c.ellipse(0,0,Math.abs(k)*(real+.5),real+.5,0,-Math.PI/2,Math.PI/2,k<0); c.fillStyle = '#0a101c'; c.fill(); c.restore(); }
      if (b.name==='Saturn') ring(front?0:Math.PI,front?Math.PI:2*Math.PI);
    } else { const q = b.r*3.1; c.drawImage(planetGlow[b.name],b.x-q,b.y-q,q*2,q*2); } }
  if (stop?.radiant) { const h = hor(R,sph(...stop.at)); if (proj(h)) { const [x,y] = P; c.strokeStyle = '#ff9c8ac0'; c.lineWidth = 1.5; for (let i=0;i<10;i++) { const a = i*.628+.2, r0 = 26+(i%3)*14, r1 = r0+40+(i%4)*22; const g = c.createLinearGradient(x+Math.cos(a)*r0,y+Math.sin(a)*r0,x+Math.cos(a)*r1,y+Math.sin(a)*r1); g.addColorStop(0,'#ff9c8a00'); g.addColorStop(1,'#ffd9cf'); c.strokeStyle = g; c.beginPath(); c.moveTo(x+Math.cos(a)*r0,y+Math.sin(a)*r0); c.lineTo(x+Math.cos(a)*r1,y+Math.sin(a)*r1); c.stroke(); } } }
  // labels, most important first
  if (S.names) {
    for (const b of bodies) if (b.on && b.h[2]>.02) label(b.name,b.x+Math.max(b.r*(b.name==='Saturn'&&b.r>8?2.3:1)+6,10),b.y+5,'700 16px '+SANS,'#fff6e8');
    const cap = S.fov>80?1.3:S.fov>50?1.9:S.fov>30?2.7:S.fov>14?4:6;
    const named = new Set(stop?.lines && typeof stop.lines!=='string' ? stop.lines.flat() : []);
    for (const s of stars) if (s.on && s.h[2]>.03 && s.name && (s.mag<cap || named.has(s.hip)) && s.mag<limit) label(s.name,s.x+s.r+5,s.y+5,'15px '+SANS,'#e9dccfd9');
    for (const o of deep) if (o.on && o.vis && (S.fov<48 || S.sel===o)) label(o.name,o.x+12,o.y+18,'italic 15px '+SERIF,'#c3d0ee');
    if (sunAlt<-4) for (const k of cons) if ((k.rank<3 || S.fov<50) && k.h[2]>.06 && proj(k.h) && inView(-20)) label(k.name,P[0],P[1],'italic '+(k.rank<2?18:16)+'px '+SERIF,(stop?.con===k.key||conSel()===k.key)?'#ffb5a6':'#e2beb899',true);
  }
  ground();
  c.textAlign = 'left';
  for (let i=0;i<8;i++) { const a = i*45*D, h = [Math.cos(a)*Math.cos(1.6*D),-Math.sin(a)*Math.cos(1.6*D),-Math.sin(1.6*D)]; if (proj(h) && inView(20)) label(['N','NE','E','SE','S','SW','W','NW'][i],P[0],P[1]+12,(i%2?'17px ':'700 21px ')+SANS,i%2?'#d9b9ae':'#f8ecdc',true,true); }
}

// ---------- marker and twinkle
const target = () => S.tour ? (S.tour.stops[S.tour.i].obj ? S.tour.stops[S.tour.i].obj.h : S.tour.stops[S.tour.i].at && hor(R,sph(...S.tour.stops[S.tour.i].at))) : S.sel?.h || S.sel && hor(R,S.sel.eq);
let last = 0;
function overlay(now){
  f.setTransform(dpr,0,0,dpr,0,0); f.clearRect(0,0,W,H);
  if (!calm.matches && !anim) { f.globalCompositeOperation = 'lighter'; let n = 0;
    for (const s of stars) { if (s.mag>2.6||n>45) break; if (!s.on || s.h[2]<.04) continue; n++; const amp = clamp(.6-s.h[2]*.5,.1,.6), w = (Math.sin(now*.006+s.hip)+Math.sin(now*.0101+s.hip*1.7))/2; f.globalAlpha = Math.max(0,w)*amp; const q = s.r*4.4; f.drawImage(glow[bin(s.bv)],s.x-q,s.y-q,q*2,q*2); }
    f.globalAlpha = 1; f.globalCompositeOperation = 'source-over'; }
  const h = target(); if (!h || S.fov<3 || S.sel?.kind==='con' || h[2]<-.02) return;
  const stop = S.tour?.stops[S.tour.i], wide = stop?.lines && !stop.ring;
  const ok = proj(h), [x,y] = P, p = $('panel').getBoundingClientRect(), phone = W<=760, L = phone?26:p.right+26, B = (phone?p.top:$('bar').getBoundingClientRect().top)-26, T = phone?90:80;
  f.strokeStyle = f.fillStyle = '#ff9c8a';
  if (ok && x>L-20 && x<W-6 && y>10 && y<B+20) { if (wide || stop?.radiant || stop?.pole==='s') return; const r = Math.max(20,(stop?.obj?.r||S.sel?.r||8)+10) + (calm.matches?0:Math.sin(now*.003)*2); f.lineWidth = 2; for (let i=0;i<4;i++) { f.beginPath(); f.arc(x,y,r,i*Math.PI/2+.3,i*Math.PI/2+1.27); f.stroke(); } }
  else { let dx = dot(h,right), dy = -dot(h,up); const a = Math.atan2(dy,dx), mx = (L+W-26)/2, my = (T+B)/2, k = Math.min((W-26-L)/2/Math.max(.001,Math.abs(Math.cos(a))),(B-T)/2/Math.max(.001,Math.abs(Math.sin(a)))); f.save(); f.translate(mx+Math.cos(a)*k,my+Math.sin(a)*k); f.rotate(a); f.beginPath(); f.moveTo(14,0); f.lineTo(-8,-11); f.lineTo(-3,0); f.lineTo(-8,11); f.fill(); f.restore(); }
}

// ---------- movement
let anim = null;
function fly(to, t1){
  const from = {az:S.az,alt:S.alt,fov:S.fov,t:S.t}, dAz = ((to.az-S.az+540)%360)-180, alt = clamp(to.alt,4,89.5), fov = to.fov||S.fov, dist = Math.hypot(dAz*Math.cos(S.alt*D),alt-S.alt);
  if (t1!=null) { S.live = Math.abs(t1-Date.now())<MIN; stopPlay(); }
  const done = () => { S.az = (to.az+360)%360; S.alt = alt; S.fov = fov; if (t1!=null) setTime(t1); dirty = true; };
  if (calm.matches) return done();
  const len = clamp(700+dist*14+(t1!=null?Math.min(1400,Math.abs(t1-S.t)/HOUR*350):0),700,3200), t0 = performance.now(), out = Math.max(0,Math.min(110,Math.max(from.fov,fov)+dist*.25)-Math.max(from.fov,fov));
  anim = now => { const u = clamp((now-t0)/len,0,1), e = u<.5?4*u**3:1-(2-2*u)**3/2; if (u>=1) { anim = null; return done(); }
    S.az = (from.az+dAz*e+360)%360; S.alt = mix(from.alt,alt,e); S.fov = Math.exp(mix(Math.log(from.fov),Math.log(fov),e))+out*Math.sin(Math.PI*e); if (t1!=null && t1!==from.t) setTime(mix(from.t,t1,e)); dirty = true; };
}
const stopPlay = () => { S.play = false; $('play').textContent = 'Play'; };
function frame(now){
  const dt = Math.min(100,now-last);
  if (anim) anim(now);
  else if (S.play) { const t = S.t+dt*600; if (t>=night.end) { setTime(night.end); stopPlay(); } else setTime(t); }
  else if (S.live && Date.now()-S.t>15000) setTime(Date.now());
  if (dirty) { dirty = false; draw(); overlay(now); last = now; }
  else if (now-last>50) { overlay(now); last = now; }
  requestAnimationFrame(frame);
}

// ---------- tour
const fists = alt => { const n = Math.round(alt/10*2)/2, w = ['','one','two','three','four','five','six','seven','eight','nine']; return n<1 ? 'just above the horizon' : `about ${n<1.5?'one fist':w[Math.floor(n)]+(n%1?' and a half':'')+' fists'} above the horizon`; };
const look = p => p.alt>75 ? 'Look almost straight up' : `Face ${dir(p.az)}, ${fists(p.alt)}`;
function buildTour(){
  const t0 = baseTime(), out = [], fixed = {kind:'fix'}, W0 = (at,t) => where({...fixed,eq:sph(...at)},t), last = Math.max(t0,Math.min(night.darkB||night.mid+3*HOUR,night.end));
  const moon = t => { const a = altOf('Moon',t); return a>5 && A.Illumination('Moon',new Date(t)).phase_fraction>.4; };
  // 1: bearings
  const N = S.loc.lat>=0, bright = night.low>-7;   // too bright for stars all night
  if (bright) {} else if (N) { const dip = W0([180,55],t0).alt, cas = W0([14,60],t0).alt, useDip = dip>Math.min(24,cas);
    if (S.loc.lat>12) out.push(useDip
      ? {t:t0, title:'Find north with the Big Dipper', at:[37.95,89.26], aim:[172,72], fov:66, con:'UMa', gear:'Naked eye', pole:'n', ring:1, lines:[[67301,65378,62956,59774,58001,53910,54061,59774],[53910,54061,11767]],
        text:'The two stars at the end of the Dipper’s bowl point to Polaris, the North Star. It is not especially bright, but it stays put while the whole sky turns around it.', find:'Measure the gap between the two pointer stars, then carry on five times that distance.'}
      : {t:t0, title:'Find north with Cassiopeia', at:[37.95,89.26], aim:[14,72], fov:62, con:'Cas', gear:'Naked eye', pole:'n', ring:1, lines:[[746,3179,4427,6686,8886],[4427,11767]],
        text:'Five stars make a W or M, depending on how it is turned. Its middle star points roughly toward Polaris, the North Star, which stays put while the whole sky turns around it.', find:'The Big Dipper is low right now, so use the W instead. Go about three fists out from its middle.'}); }
  else { const cr = W0([187,-60],t0).alt; if (S.loc.lat<-12 && cr>14) out.push({t:t0, title:'Find south with the Southern Cross', at:[0,-90], aim:[187,-74], fov:62, con:'Cru', pole:'s', gear:'Naked eye', lines:[[61084,60718,[187,-75],[187,-89.9]],[62434,59747]],
      text:'The long arm of the cross points to the south celestial pole, the still centre of the southern sky. No bright star marks it.', find:'Extend the long arm by four and a half times its own length, then drop straight down to find due south.'}); }
  const polar = out.length;
  // 2: figures of the season
  let picks = [];
  for (const g of bright?[]:FIGURES) { if (polar && out[0].con===g.con) continue; let peak = 0; const track = [];
    for (let t=t0; t<=Math.min(last,t0+4.5*HOUR); t+=15*MIN) { const a = W0(g.at,t).alt; track.push([t,a]); peak = Math.max(peak,a); }
    if (peak<20) continue; const need = Math.min(28,peak-1), t = track.find(k => k[1]>=need)[0]; picks.push({...g, t, score:g.w-(t-t0)/HOUR*.55-(W0(g.at,t).alt>84?.5:0)-(g.faint && (moon(t)||S.dark)?1.5:0)}); }
  picks.sort((a,b) => b.score-a.score); picks = picks.slice(0,5);
  for (const p of [...picks]) { const lead = p.after && picks.find(q => q.id===p.after); if (lead) { p.t = Math.max(p.t,lead.t); picks.splice(picks.indexOf(p),1); picks.splice(picks.indexOf(lead)+1,0,p); } }
  for (const g of picks) out.push({...g, find:g.alone && W0([83.8,-1],g.t).alt<8 ? g.alone : g.find, ring:!g.lines, note:g.faint && moon(g.t) ? 'The Moon is up at this time, so its light will wash out some of the view.' : g.faint && S.dark ? 'Your light-polluted sky makes this one hard. It is a good reason to drive out of town.' : ''});
  // 3: planets and Moon at their best time
  for (const p of ['Mercury','Venus','Mars','Jupiter','Saturn','Moon']) { const t = best(p,t0); if (t==null) continue;
    const i = A.Illumination(p,new Date(t)), e = eqOf(p,t), con = A.Constellation(e.ra,e.dec).name, eq = vec(e), pct = Math.round(i.phase_fraction*100);
    const near = ['Moon','Mercury','Venus','Mars','Jupiter','Saturn'].filter(q => q!==p).map(q => [q,sep(eq,vec(eqOf(q,t)))]).filter(q => q[1]<8).sort((a,b) => a[1]-b[1])[0];
    let title = p, text, gear, fov;
    if (p==='Moon') { title = phase(t).replace(/^./,x => x.toUpperCase()); if (pct<2) continue; fov = 34; gear = 'Naked eye'; text = `${pct}% of the face is lit. The dark patches are plains of old lava. The best place for binoculars is the line between light and dark, where long shadows pick out the craters.`; }
    else { ({text,gear,fov} = PLANETS[p]); const extra = {Venus:`Through a telescope it shows a phase like the Moon’s: ${pct}% lit tonight.`, Saturn:Math.abs(i.ring_tilt)<4 ? 'This season the rings are nearly edge-on, so they look like a thin line.' : `The rings are tilted ${Math.round(Math.abs(i.ring_tilt))}° toward us at the moment.`, Mars:i.mag<0?'It is close to its best this season.':''}[p]; if (extra) text += ' '+extra;
      text += ` Tonight it is ${Math.round(e.dist*8.317)} light-minutes away, in ${con}.`; }
    const mate = stars.slice(0,22).map(s => [s,sep(eq,s.eq)]).sort((a,b) => a[1]-b[1])[0];
    out.push({t, title, text, gear, fov, obj:body[p], ring:1, star:near||p==='Moon' ? undefined : mate[1]<28 ? `The nearest bright star is ${mate[0].name}, about ${Math.round(mate[1])}° away. Your fist at arm’s length covers 10°.` : 'No bright star is close by, so it stands out on its own.', find:near ? `${near[0]==='Moon'?'The Moon':near[0]} is close by, ${near[1]<1.5?'about a degree':Math.round(near[1])+'°'} away.` : p==='Moon' ? 'You won’t need help finding it.' : ''}); }
  // 4: a meteor shower close to its peak
  const [y,mo,da] = night.key.split('-').map(Number), today = Date.UTC(y,mo-1,da);
  for (const s of SHOWERS) for (const yy of [y,y+1]) { const gap = Math.round((Date.UTC(yy,s.m-1,s.d)-today)/864e5); if (gap>7||gap<-3) continue;
    let bt = null, ba = 14; for (const r of night.rows) if (r.t>=t0 && r.sun<-14) { const a = W0(s.at,r.t).alt; if (a>ba) { ba = a; bt = r.t; } } if (bt==null) continue;
    const when = gap===0?'around tonight':gap>0?`in ${gap===1?'one night':gap+' nights'}`:`${-gap===1?'one night':-gap+' nights'} ago`;
    out.push({t:bt, title:`${s.name} meteor shower`, at:s.at, fov:80, radiant:1, gear:'Naked eye', text:`The shower peaks ${when}. A dark sky at the peak can give ${s.rate} meteors an hour; expect far fewer on other nights. ${s.note}`, find:'Meteors seem to spread out from this point, but can appear anywhere. Lie back, take in as much sky as you can, and give your eyes 20 minutes.', note:moon(bt)?'Moonlight will hide the fainter ones.':''}); }
  const head = out.slice(0,polar), rest = out.slice(polar); for (const s of rest) if (s.t<t0+10*MIN) s.t = t0;
  rest.sort((a,b) => a.t-b.t);
  let told = false; for (const s of rest) if (s.star!==undefined) { if (!told) { told = true; s.find = 'Stars twinkle; planets mostly hold steady. That is the quickest way to tell them apart.'; } else s.find = s.star; }
  return [...head,...rest];
}
const phase = t => { const p = A.MoonPhase(new Date(t)); return p<8||p>352?'new Moon':p<82?'waxing crescent Moon':p<98?'first quarter Moon':p<172?'waxing gibbous Moon':p<188?'full Moon':p<262?'waning gibbous Moon':p<278?'last quarter Moon':'waning crescent Moon'; };
const stopAt = s => s.obj ? where(s.obj,s.t) : where({eq:sph(...s.at)},s.t);
function goStop(i, jump){
  S.sel = null; S.tour.i = i; const s = S.tour.stops[i]; hush(); panel(); const a = where(s.obj||{eq:sph(...(s.aim||s.at))},s.t);
  const low = Math.max(a.alt,Math.min(s.fov*.32,34)); fly({az:a.az,alt:low,fov:s.fov},s.t); }

// ---------- panel
const hush = () => { try { speechSynthesis.cancel(); } catch {} };
const canTalk = 'speechSynthesis' in self;
function panel(at = S.t){
  const el = $('panel');
  if (S.tour) { const {stops,i} = S.tour, s = stops[i], p = stopAt(s), w = s.pole ? (s.pole==='n' ? `Face north, ${fists(p.alt)} for Polaris` : 'Face south') : look(p);
    el.innerHTML = `<div id="steps" aria-hidden="true">${stops.map((_,k) => `<i class="${k<=i?'on':''}"></i>`).join('')}</div><p class="sub">Stop ${i+1} of ${stops.length}, ${esc(s.gear.replace(/^./,x => x.toLowerCase()))}</p><h2>${esc(s.title)}</h2>
<p class="where"><b>${esc(clock(s.t))}</b>${esc(w)}</p><p>${esc(s.text)}</p>${s.find?`<p>${esc(s.find)}</p>`:''}${s.note?`<p class="sub">${esc(s.note)}</p>`:''}
<div class="row">${canTalk?'<button data-do="talk">Read aloud</button>':''}<button class="bare" data-do="end">End tour</button></div><div class="row go"><button data-do="back" ${i?'':'disabled'}>Back</button><button class="main" data-do="next">${i<stops.length-1?'Next stop':'Finish'}</button><button data-do="again">Show me</button></div>`; }
  else if (S.sel) el.innerHTML = card(S.sel,at);
  else { const n = night, title = n.start<Date.now()+20*HOUR && n.end>Date.now() ? 'Tonight’s sky' : 'The sky on '+new Intl.DateTimeFormat(undefined,{timeZone:S.loc.tz,day:'numeric',month:'long'}).format(n.mid-4*HOUR);
    const dark = n.darkA&&n.darkB ? `Fully dark from ${clock(n.darkA)} to ${clock(n.darkB)}.` : n.low<-6 ? 'The sky never gets fully dark on this night.' : 'The Sun stays up or barely sets on this night, so few stars show.';
    const ph = phase(n.mid), lit = Math.round(A.Illumination('Moon',new Date(n.mid)).phase_fraction*100), span = n.end-n.start;
    const rows = ['Moon','Mercury','Venus','Mars','Jupiter','Saturn'].map(p => { const g = seen(p); if (!g.length || p==='Moon'&&lit<2) return ''; const a = g[0].t, b = g[g.length-1].t, early = a<=(n.set||n.start)+75*MIN, late = b>=(n.rise||n.end)-75*MIN;
      const txt = early&&late?'All night':early?`Until ${clock(b)}`:late?`From ${clock(a)}`:`${clock(a)} to ${clock(b)}`;
      return `<li><button data-body="${p}"><b>${p}</b><div><i style="left:${(a-n.start)/span*100}%;width:${Math.max(2,(b-a)/span*100)}%"></i></div><span>${esc(txt)}</span></button></li>`; }).join('');
    el.innerHTML = `<h1>${esc(title)}</h1><p>From ${esc(S.loc.name)}. ${esc(dark)} The Moon is a ${esc(ph.replace(' Moon',''))}, ${lit}% lit.</p>${buildTour().length?'<button class="main" data-do="start">Start the guided tour</button>':'<p class="where">It’s too bright for a tour on this night. Pick another date below, or a different place in Settings.</p>'}<ul class="up">${rows}</ul>${rows?'':'<p class="sub">No bright planets are well placed.</p>'}`; }
  el.scrollTop = 0; dirty = true;
}
function card(o,at){
  const p = where(o,at), e = o.kind==='body' ? eqOf(o.name,at) : null, ra = e?e.ra:o.kind==='star'?o.ra/15:o.at[0]/15, de = e?e.dec:o.kind==='star'?o.de:o.at[1];
  const con = A.Constellation(ra,de).name, rows = [], il = o.kind==='body' && A.Illumination(o.name,new Date(at)); let text = '', type = '';
  if (o.kind==='star') { type = `${o.bv<0?'Blue-white':o.bv<.3?'White':o.bv<.6?'Yellow-white':o.bv<.9?'Yellow':o.bv<1.4?'Orange':'Red'} star in ${con}`; text = STAR_FACTS[o.hip]||''; rows.push(['Brightness',`magnitude ${o.mag.toFixed(1).replace('-','−')}`]); if (o.by && o.name) rows.push(['Also called',`${o.by} ${conById.get(o.con)?.gen||''}`]); }
  if (o.kind==='body') { type = o.name==='Sun'?'Our star':o.name==='Moon'?phase(at):`Planet, in ${con}`; type = type[0].toUpperCase()+type.slice(1); text = PLANETS[o.name]?.text||(o.name==='Sun'?'Never look at the Sun through binoculars or a telescope without a proper solar filter.':'Our only natural satellite. The same side always faces us.'); if (o.name!=='Sun') rows.push(['Brightness',`magnitude ${il.mag.toFixed(1).replace('-','−')}`]); rows.push(['Distance',o.name==='Moon'?Math.round(e.dist*AU).toLocaleString()+' km':`${e.dist.toFixed(2)} AU, ${Math.round(e.dist*8.317)} light-minutes`]); if (o.name!=='Sun') rows.push(['Lit',Math.round(il.phase_fraction*100)+'%']); }
  if (o.kind==='con') type = o.en!==o.name ? `Constellation, the ${o.en.toLowerCase()}` : 'Constellation';
  if (o.kind==='deep') { type = `${o.id}, in ${con}`; text = o.text; rows.push(['Best with',o.gear]); }
  let bodyArg = o.name; if (o.kind!=='body') { A.DefineStar(A.Body.Star1,ra,de,1000); bodyArg = A.Body.Star1; }
  const hi = 90-Math.abs(S.loc.lat-de), lo = Math.abs(S.loc.lat+de)-90; let next = null;
  if (o.kind!=='body' && lo>0) rows.push(['Rises, sets','never sets here']); else if (o.kind!=='body' && hi<0) rows.push(['Rises, sets','never rises here']);
  else { const r = ms(A.SearchRiseSet(bodyArg,obs,1,new Date(at),1.1)), s = ms(A.SearchRiseSet(bodyArg,obs,-1,new Date(at),1.1)); if (r) rows.push(['Next rises',clock(r)]); if (s) rows.push(['Next sets',clock(s)]); if (p.alt<2) next = r; }
  const spot = o.kind==='star' && !o.name ? `${o.by||'HIP '+o.hip} ${o.by?conById.get(o.con)?.gen||'':''}` : o.name;
  const up = p.alt>0 ? look(p) : 'Below the horizon at this time';
  let peakT = null; if (next) { const g = night.rows.filter(r => r.sun<-8 && where(o,r.t).alt>12); peakT = g.length ? (g.find(r => where(o,r.t).alt>25)||g[g.length-1]).t : null; }
  card.t = peakT;
  return `<h2>${esc(spot)}</h2><p class="sub">${esc(type)}</p><p class="where"><b>${esc(clock(at))}</b>${esc(up)}</p>${text?`<p>${esc(text)}</p>`:''}<dl>${rows.map(r => `<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>${p.alt<2&&!peakT?'<p class="sub">It isn’t well placed at any dark time on this night.</p>':''}
<div class="row">${p.alt>=2?'<button class="main" data-do="aim">Zoom to it</button>':peakT?`<button class="main" data-do="later">See it at ${esc(clock(peakT))}</button>`:''}<button data-do="close">Close</button></div>`;
}
function select(o, move){ hush(); S.tour = null; S.sel = o; panel(); const p = where(o,S.t); if (move && p.alt>1) fly({...p, fov:o.kind==='con'?Math.min(S.fov,50):Math.min(S.fov,45)}); }
const closeUp = o => o.name==='Moon'?1.6:o.name==='Sun'?3:o.name==='Jupiter'?.4:o.kind==='body'?.08:o.kind==='con'?36:o.kind==='deep'?clamp(o.size*4,4,30):8;
$('panel').addEventListener('click',e => { const b = e.target.closest('button'); if (!b) return; const T = S.tour;
  if (b.dataset.body) { const o = body[b.dataset.body], t = best(o.name,night.start); if (t==null) return; S.sel = o; fly({...where(o,t),fov:45},t); panel(t); return; }
  switch (b.dataset.do) {
    case 'start': S.sel = null; S.tour = {stops:buildTour(),i:0}; if (S.tour.stops.length) goStop(0); else S.tour = null; break;
    case 'next': T.i<T.stops.length-1 ? goStop(T.i+1) : (hush(), S.tour = null, panel(), fly({az:S.az,alt:32,fov:85})); break;
    case 'back': goStop(T.i-1); break; case 'again': goStop(T.i); break;
    case 'end': hush(); S.tour = null; panel(); break;
    case 'talk': if (speechSynthesis.speaking) hush(); else { const s = T.stops[T.i], u = new SpeechSynthesisUtterance(`${s.title}. ${look(stopAt(s))}. ${s.text} ${s.find}`); u.lang = 'en'; u.rate = .95; speechSynthesis.speak(u); } break;
    case 'close': S.sel = null; panel(); break;
    case 'aim': fly({...where(S.sel,S.t),fov:closeUp(S.sel)}); break;
    case 'later': { const t = card.t; fly({...where(S.sel,t),fov:45},t); panel(t); } }
  if (['next','back','start'].includes(b.dataset.do)) $('panel').querySelector('.main')?.focus({preventScroll:true});
});

// ---------- input on the sky
const hit = $('hit'), pts = new Map(); let moved = 0, pinch = 0;
const zoomBy = (k,x,y) => { anim = null; camera(); const before = x!=null ? altaz(unproj(x,y)) : null; S.fov = clamp(S.fov*k,.06,110); if (before && S.fov>1) { camera(); const a = altaz(unproj(x,y)); if (Math.abs(before.alt)<80) { const d = ((before.az-a.az+540)%360)-180; if (Math.abs(d)<30) S.az = (S.az+d+360)%360; S.alt = clamp(S.alt+before.alt-a.alt,4,89.5); } } dirty = true; };
hit.addEventListener('pointerdown',e => { hit.setPointerCapture(e.pointerId); pts.set(e.pointerId,[e.clientX,e.clientY]); if (pts.size===1) moved = 0; else moved = 99; pinch = 0; anim = null; $('set').hidden = true; $('gear').setAttribute('aria-expanded','false'); dirty = true; });
hit.addEventListener('pointermove',e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX-p[0], dy = e.clientY-p[1]; pts.set(e.pointerId,[e.clientX,e.clientY]);
  if (pts.size===2) { const [a,b] = [...pts.values()], d = Math.hypot(a[0]-b[0],a[1]-b[1]); if (pinch) zoomBy(pinch/d,(a[0]+b[0])/2,(a[1]+b[1])/2); pinch = d; return; }
  moved += Math.abs(dx)+Math.abs(dy); if (moved<5) return; S.az = (S.az-dx/scale/D/Math.max(.2,Math.cos(S.alt*D))+360)%360; S.alt = clamp(S.alt+dy/scale/D,4,89.5); dirty = true; });
const lift = e => { const was = pts.delete(e.pointerId); pinch = 0; if (was && e.type==='pointerup' && moved<5) tap(e.clientX,e.clientY); };
hit.addEventListener('pointerup',lift); hit.addEventListener('pointercancel',lift);
hit.addEventListener('wheel',e => { e.preventDefault(); zoomBy(Math.exp(clamp(e.deltaY,-120,120)*.0022),e.clientX,e.clientY); },{passive:false});
hit.addEventListener('dblclick',e => zoomBy(.5,e.clientX,e.clientY));
hit.addEventListener('keydown',e => { const s = S.fov*.08, k = e.key; if (k==='ArrowLeft') S.az = (S.az-s+360)%360; else if (k==='ArrowRight') S.az = (S.az+s)%360; else if (k==='ArrowUp') S.alt = clamp(S.alt+s,4,89.5); else if (k==='ArrowDown') S.alt = clamp(S.alt-s,4,89.5); else if (k==='+'||k==='=') zoomBy(.8); else if (k==='-') zoomBy(1.25); else return; e.preventDefault(); anim = null; dirty = true; });
function tap(x,y){ let top = null, bestD = 1e9; const try1 = (o,bonus) => { if (!o.on || o.h[2]<.01) return; const d = Math.hypot(o.x-x,o.y-y)-bonus; if (d<bestD && d<20) { bestD = d; top = o; } };
  bodies.forEach(b => try1(b,(b.r||0)+10)); deep.forEach(o => o.vis && try1(o,8)); stars.forEach(s => try1(s,clamp(6-s.mag*2,-6,8)));
  if (!top) for (const k of cons) if (k.h[2]>.05 && proj(k.h) && Math.hypot(P[0]-x,P[1]-y)<34) top = k;
  if (top) select(top); else if (S.sel) { S.sel = null; panel(); } }
$('zin').onclick = () => zoomBy(.7); $('zout').onclick = () => zoomBy(1.4);

// ---------- controls
$('slide').addEventListener('input',e => { anim = null; stopPlay(); S.live = false; setTime(night.start+(night.end-night.start)*e.target.value/1000); });
$('slide').addEventListener('change',() => S.sel && panel());
$('play').onclick = () => { if (S.play) return stopPlay(); anim = null; S.live = false; if (S.t>=night.end-MIN||S.t<night.start) setTime(night.start); S.play = true; $('play').textContent = 'Pause'; };
const refresh = t => { S.tour = null; hush(); setTime(t); panel(); };
$('now').onclick = () => { anim = null; stopPlay(); setNight(Date.now()); S.live = true; refresh(Date.now()); };
$('day').addEventListener('change',e => { if (!e.target.value) return; const [y,m,d] = e.target.value.split('-').map(Number), g = Date.UTC(y,m-1,d,12); if (!(y>1900&&y<2100)) return; anim = null; stopPlay(); S.live = false; setNight(g-offset(S.loc.tz,g)); refresh(night.obs?night.obs+20*MIN:night.mid); });
$('city').innerHTML = [...CITIES].sort((a,b) => a.name.localeCompare(b.name)).map(k => `<option>${esc(k.name)}</option>`).join('')+'<option value="*">My own coordinates</option>';
function showPlace(){ const k = CITIES.some(q => q.name===S.loc.name); $('city').value = k?S.loc.name:'*'; $('own').hidden = k; $('lat').value = S.loc.lat; $('lon').value = S.loc.lon; }
const move = loc => { anim = null; stopPlay(); const key = night.key, live = S.live; setPlace(loc); if (!live) { const [y,m,d] = key.split('-').map(Number), g = Date.UTC(y,m-1,d,12); setNight(g-offset(loc.tz,g)); } refresh(live && altOf('Sun',Date.now())<-8 ? Date.now() : night.obs?night.obs+20*MIN:night.mid); S.live = live && Math.abs(S.t-Date.now())<MIN; showPlace(); };
$('city').addEventListener('change',e => { if (e.target.value==='*') { $('own').hidden = false; move({...S.loc,name:'your coordinates',tz:S.loc.tz}); } else move(CITIES.find(k => k.name===e.target.value)); });
for (const id of ['lat','lon']) $(id).addEventListener('change',() => { const la = parseFloat($('lat').value), lo = parseFloat($('lon').value); if (Math.abs(la)<=90 && Math.abs(lo)<=180) move({name:'your coordinates',lat:clamp(la,-89.5,89.5),lon:lo,tz:S.loc.tz}); });
$('dark').value = S.dark; $('dark').addEventListener('change',e => { S.dark = +e.target.value; keep(); dirty = true; });
for (const id of ['lines','names','milky','grid','redlight']) { $(id).checked = S[id]; $(id).addEventListener('change',e => { S[id] = e.target.checked; $('red').hidden = !S.redlight; keep(); dirty = true; }); }
$('red').hidden = !S.redlight;
$('gear').onclick = () => { const h = $('set').hidden = !$('set').hidden; $('gear').setAttribute('aria-expanded',!h); };
addEventListener('keydown',e => { if (e.key==='Escape') { $('set').hidden = true; $('gear').setAttribute('aria-expanded','false'); list([]); } });
// search
let hits = [], cur = 0; const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function list(h){ hits = h; $('found').hidden = !h.length; $('found').innerHTML = h.map((o,i) => `<li role="option" aria-selected="${i===cur}" data-i="${i}">${esc(o.name)}<span>${o.kind==='con'?'Constellation':o.kind==='star'?'Star':o.kind==='deep'?esc(o.id):o.name==='Sun'?'Star':o.name==='Moon'?'Moon':'Planet'}</span></li>`).join(''); }
const search = q => { q = plain(q.trim()); if (!q) return []; const s = o => { const w = [o.name,o.en,o.kind==='deep'?o.id:''].filter(Boolean).map(plain); return w.some(x => x===q)?0:w.some(x => x.startsWith(q))?1:w.some(x => x.includes(q))?2:9; }; return everything.map(o => [s(o),o]).filter(x => x[0]<9).sort((a,b) => a[0]-b[0]).slice(0,7).map(x => x[1]); };
const choose = o => { if (!o) return; $('q').value = ''; list([]); $('q').blur(); select(o,true); };
$('q').addEventListener('input',e => { cur = 0; list(search(e.target.value)); });
$('q').addEventListener('keydown',e => { if (!hits.length) return; if (e.key==='ArrowDown'||e.key==='ArrowUp') { e.preventDefault(); cur = (cur+(e.key==='ArrowDown'?1:hits.length-1))%hits.length; list(hits); } });
$('q').addEventListener('blur',() => setTimeout(() => list([]),180));
$('find').addEventListener('submit',e => { e.preventDefault(); choose(hits[cur]); });
$('found').addEventListener('pointerdown',e => { e.preventDefault(); choose(hits[e.target.closest('li')?.dataset.i]); });
let rz; addEventListener('resize',() => { layout(); clearTimeout(rz); rz = setTimeout(() => { setNight(night.mid); setTime(S.t); },150); });
document.fonts?.ready.then(() => dirty = true);

// ---------- start
function start(d){
  setPlace(S.loc); layout(); showPlace();
  const now = Date.now(), v = d?.view;
  if (v) { if (v.mid) setNight(v.mid); S.az = v.az; S.alt = v.alt; S.fov = v.fov; S.live = v.live; setTime(v.live?now:v.t); if (v.stop!=null) { const s = buildTour(); if (s[v.stop]) S.tour = {stops:s,i:v.stop}; } else S.sel = byId.get(v.sel)||null; }
  else { const b = baseTime(); S.live = Math.abs(b-now)<MIN; setTime(b);
    // open toward the brightest thing up, else the equator side
    const o = [body.Jupiter,body.Venus,body.Saturn,body.Mars,byHip.get(32349),byHip.get(91262),byHip.get(69673)].find(x => altaz(x.h).alt>12); S.az = o ? altaz(o.h).az : S.loc.lat>0?180:0; S.alt = 30; S.fov = 78; }
  panel(); requestAnimationFrame(frame);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({view:{az:S.az,alt:S.alt,fov:S.fov,t:S.t,live:S.live,mid:night.mid,stop:S.tour?S.tour.i:null,sel:S.sel?.id||null}}));
hot?.ready ? hot.ready(start) : start(hot?.data);
self.planetarium = {S,where,body,buildTour,setPlace,clock,get night(){return night}};
}
