const $=id=>document.getElementById(id),board=$('board'),NS='http://www.w3.org/2000/svg';
const states={lens:{type:'conv',s:-30,y:8,f:10},mirror:{type:'conc',s:-30,y:8,f:-10},vision:{type:'my',correct:false}};
let mode='lens',stage=3,timer=null,drag=null,transform=null,animateRay=false;
const types={lens:[['conv','Convergent'],['div','Divergent']],mirror:[['conc','Còncau'],['convex','Convex'],['plane','Pla']],vision:[['my','Miopia'],['hy','Hipermetropia'],['pre','Presbícia'],['ast','Astigmatisme']]};
const colors=['#f5d86d','#78d8ff','#d7a8ff'],white='#eaf4ef',muted='#a3c2b4';
function el(tag,attrs={},text=''){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;board.append(e);return e}
function line(x1,y1,x2,y2,c=white,w=1.2,dash=false){return el('line',{x1,y1,x2,y2,stroke:c,'stroke-width':w,...(dash?{'stroke-dasharray':'6 5'}:{})})}
function label(x,y,t,c=white,anchor='middle'){return el('text',{x,y,fill:c,'text-anchor':anchor,'data-label':'1'},t)}
function arrow(x1,y1,x2,y2,c=white,w=2.5){line(x1,y1,x2,y2,c,w);const a=Math.atan2(y2-y1,x2-x1),l=8;el('path',{d:'M '+(x2-l*Math.cos(a-.45))+' '+(y2-l*Math.sin(a-.45))+' L '+x2+' '+y2+' L '+(x2-l*Math.cos(a+.45))+' '+(y2-l*Math.sin(a+.45)),fill:'none',stroke:c,'stroke-width':w})}
function dot(x,y,c=white){el('circle',{cx:x,cy:y,r:3,fill:c})}
const fmt=n=>Number.isFinite(n)?Number(n.toPrecision(4)).toLocaleString('ca-ES'):'∞';
function signed(n){return '<span class="'+(n<0?'negative':'positive')+'">'+fmt(n)+'</span>'}
function updateDerived(){if(mode==='vision')return;const q=states[mode];if(q.given==='other')$('f').value=Number(q.f.toPrecision(10));else $('other').value=Number((mode==='lens'?100/q.f:2*q.f).toPrecision(10))}
function syncGiven(){const q=states[mode],visible=mode!=='vision'&&q.type!=='plane';$('given-label').hidden=!visible;$('other-label').hidden=!visible;$('given').options[0].textContent=mode==='lens'?'Focal f′':'Focal f';$('given').options[1].textContent=mode==='lens'?'Potència P':'Radi R';$('other-title').textContent=mode==='lens'?'Potència P (D)':'Radi R (cm)';$('given').value=q.given||'f';$('f').readOnly=visible&&q.given==='other';$('other').readOnly=!visible||q.given!=='other';$('other').value=visible?Number((mode==='lens'?100/q.f:2*q.f).toPrecision(10)):'';$('other').setCustomValidity('');$('other').style.borderColor='';}
function sync(){let q=states[mode];$('type').innerHTML=types[mode].map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('');$('type').value=q.type;for(const k of ['s','y','f']){ $(k+'l').hidden=mode==='vision'||(k==='f'&&q.type==='plane');if(mode!=='vision')$(k).value=q[k];$(k).setCustomValidity('');$(k).style.borderColor=''}$('fl').firstChild.textContent=mode==='mirror'?'f (cm) ':'f′ (cm) ';$('focal-rule').hidden=mode==='vision'||q.type==='plane';$('focal-rule').textContent=mode==='vision'||q.type==='plane'?'':focalMessage();$('cl').hidden=mode!=='vision';$('correct').checked=!!q.correct;syncGiven();document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));render()}
function ray(x,y,h,m,c,virtual,X,Y,edge){
const endpoint=d=>{const slope=m*d,limit=slope>0?(195/transform.scale-h)/slope:slope<0?(-195/transform.scale-h)/slope:Infinity;return d*Math.min(Math.abs(edge),Math.max(0,limit))};
const end=endpoint(Math.sign(edge)),ax=X(x),ay=Y(y),bx=X(0),by=Y(h),cx=X(end),cy=Y(h+m*end);
const path=el('path',{d:'M '+ax+' '+ay+' L '+bx+' '+by+' L '+cx+' '+cy,fill:'none',stroke:c,'stroke-width':1.2,'stroke-linejoin':'round','stroke-linecap':'round','data-ray':'1'});
const ang=Math.atan2(cy-by,cx-bx),l=7,tip=el('path',{d:'M '+(cx-l*Math.cos(ang-.45))+' '+(cy-l*Math.sin(ang-.45))+' L '+cx+' '+cy+' L '+(cx-l*Math.cos(ang+.45))+' '+(cy-l*Math.sin(ang+.45)),fill:'none',stroke:c,'stroke-width':1.2});
let extension;if(virtual){const v=endpoint(-Math.sign(edge));extension=line(bx,by,X(v),Y(h+m*v),c,1,true)}
if(animateRay&&colors[stage-1]===c){const length=path.getTotalLength();path.removeAttribute('vector-effect');path.style.vectorEffect='none';const anim=path.animate([{strokeDasharray:length+' '+(length+2),strokeDashoffset:length},{strokeDasharray:length+' '+(length+2),strokeDashoffset:0}],{duration:1600,easing:'linear',fill:'both'});anim.onfinish=()=>{anim.cancel();path.style.vectorEffect='non-scaling-stroke'};for(const e of [tip,extension].filter(Boolean))e.animate([{opacity:0},{opacity:1}],{delay:1600,duration:150,fill:'both'})}
}
function render(){board.replaceChildren();if(mode==='vision'){vision();layoutLabels();return}const q=states[mode],lens=mode==='lens',s=q.s,y=q.y,f=q.type==='plane'?Infinity:q.f,den=lens?1/f+1/s:1/f-1/s,sp=Math.abs(den)<1e-10?Infinity:1/den,M=lens?sp/s:-sp/s,yp=M*y,finite=Number.isFinite(sp),real=lens?sp>0:sp<0;
const maxX=Math.max(Math.abs(s),Number.isFinite(f)?Math.abs(f)*(lens?1.5:2.2):0,finite?Math.abs(sp):0,10),maxY=Math.max(y,finite?Math.abs(yp):0,4),scale=drag?.scale||Math.min(385/maxX,155/maxY),X=x=>480+x*scale,Y=v=>230-v*scale;transform={scale,X,Y};const edge=(lens?1:-1)*420/scale;
const raw=75/scale,base=10**Math.floor(Math.log10(raw)),tick=[1,2,5,10].map(v=>v*base).find(v=>v>=raw);function tickText(x,y,t,anchor='middle'){el('text',{x,y,fill:muted,'text-anchor':anchor,style:'font-size:11px'},t)}for(let i=-Math.floor(430/scale/tick);i<=Math.floor(430/scale/tick);i++){if(!i)continue;const xx=X(i*tick);line(xx,35,xx,405,'#315047',.55);line(xx,225,xx,235,muted,1);tickText(xx,246,fmt(i*tick))}for(let i=-Math.floor(175/scale/tick);i<=Math.floor(175/scale/tick);i++){if(!i)continue;const yy=Y(i*tick);line(35,yy,925,yy,'#315047',.55);line(475,yy,485,yy,muted,1);tickText(469,yy+4,fmt(i*tick),'end')}line(35,230,925,230,muted,1.7);arrow(900,230,925,230,muted,1.7);line(480,405,480,25,lens?muted:'#658579',lens?1.7:.8,!lens);arrow(480,45,480,25,muted,lens?1.7:.8);tickText(922,218,'x (cm)','end');tickText(490,22,'y (cm)','start');
const fo=lens?-f:f,third=Number.isFinite(f)&&Math.abs(fo-s)>1e-9?y*fo/(fo-s):0;const h=Math.min(210,Math.max(65,y*scale+15,Math.abs(third*scale)<190?Math.abs(third*scale)+15:0));if(lens){line(480,230-h,480,230+h,white,2.8);const sign=q.type==='conv'?1:-1;for(const a of [-1,1])el('path',{d:'M 470 '+(230+a*(h-10*sign))+' L 480 '+(230+a*h)+' L 490 '+(230+a*(h-10*sign)),fill:'none',stroke:white,'stroke-width':2.8})}else{const bend=q.type==='plane'?0:q.type==='conc'?-22:22;el('path',{d:'M '+(480+bend)+' '+(230-h)+' Q '+(480-bend)+' 230 '+(480+bend)+' '+(230+h),fill:'none',stroke:'#ffffff','stroke-width':2.4,'stroke-linecap':'round'});}

label(480,264,'O');if(Number.isFinite(f)){const fs=lens?[[-f,'f'],[f,'f′']]:[[f,'f'],[2*f,'C']];for(const [v,t] of fs){if(X(v)>25&&X(v)<935){dot(X(v),230);label(X(v),275,t,v<0?'#ff9b9b':'#9ce5b3')}}}
arrow(X(s),230,X(s),Y(y),white);label(X(s),Y(y)-13,'A');if(stage>=1)ray(s,y,y,lens?-y/f:-y/f,colors[0],finite&&!real,X,Y,edge);
if(stage>=2){const m=y/s;ray(s,y,0,lens?m:-m,colors[1],finite&&!real,X,Y,edge)}
if(stage>=3&&Number.isFinite(f)){const fo=lens?-f:f;if(Math.abs(fo-s)>1e-9){const hh=y+(0-s)*(-y/(fo-s));if(Math.abs(hh*scale)<190)ray(s,y,hh,0,colors[2],finite&&!real,X,Y,edge)}}
if(stage>=3&&finite){const start=board.children.length;arrow(X(sp),230,X(sp),Y(yp),'#9ce5b3');label(X(sp),Y(yp)+(yp>=0?-13:23),'A′','#9ce5b3');if(animateRay)for(const e of [...board.children].slice(start))e.animate([{opacity:0},{opacity:1}],{delay:1700,duration:200,fill:'both'});}
function dim(v,yy,t){line(480,yy,X(v),yy,muted,.7);line(480,yy-5,480,yy+5,muted,.7);line(X(v),yy-5,X(v),yy+5,muted,.7);label((480+X(v))/2,yy-8,t,muted)}
dim(s,420,'s = '+fmt(s)+' cm');if(finite&&stage>=3)dim(sp,460,'s′ = '+fmt(sp)+' cm');
$('step').textContent=['Objecte i sistema òptic','Raig paral·lel a OX','Raig pel centre o vèrtex','Tercer raig i imatge'][stage];
$('theory').textContent=lens?'El raig paral·lel passa pel focus imatge o la seua prolongació. El raig pel centre òptic no es desvia. El raig associat al focus objecte ix paral·lel a OX.':'El raig paral·lel es reflectix cap al focus o la seua prolongació. Al vèrtex es complix la llei de la reflexió.';
const T=(v)=>Number.isFinite(v)?String(Number(v.toPrecision(5))).replace('.', '{,}'):v<0?'-\\infty':'\\infty',F=(a,b)=>'\\frac{'+a+'}{'+b+'}',math=(tex)=>'<div class="formula" data-tex="'+tex.replaceAll('"','&quot;')+'"></div>',unit='\\,\\mathrm{cm}',fSymbol=lens?"f'":"f",minus=lens?' - ':' + ',val=(v)=>'('+T(v)+')';$('result').innerHTML='<h3>1. Posició de la imatge</h3>'+math(F('1',"s'")+minus+F('1','s')+'='+F('1',fSymbol))+math(F('1',"s'")+minus+F('1',val(s))+'='+(Number.isFinite(f)?F('1',val(f)):'0'))+'<div class="answer">'+math("s'="+T(sp)+unit)+'</div>'+(finite?'<h3>2. Augment lateral</h3>'+math('M_L='+ (lens?'':'-')+F("s'",'s')+'='+(lens?'':'-')+F(val(sp),val(s))+'='+T(M))+'<h3>3. Altura de la imatge</h3>'+math("y'=M_L\\,y="+val(M)+'\\cdot'+val(y))+'<div class="answer">'+math("y'="+T(yp)+unit)+'<p>Imatge '+(real?'real':'virtual')+', '+(M<0?'invertida':'dreta')+'</p></div>':'<p>Imatge a l’infinit.</p>')+(lens?'<h3>4. Potència</h3>'+math("P="+F('1',"f'")+'='+F('1',val(f/100))+'='+T(100/f)+'\\,\\mathrm{D}'):'<h3>4. Radi de curvatura</h3>'+math('R=2f='+T(2*f)+unit));renderMath();layoutLabels()}
const theory={my:['Miopia','Els rajos paral·lels procedents d’un objecte llunyà s’enfoquen davant de la retina. Els objectes llunyans es veuen borrosos. Es corregix amb lents divergents.'],hy:['Hipermetropia','Els rajos procedents d’un objecte pròxim s’enfoquen darrere de la retina. Es corregix amb lents convergents.'],pre:['Presbícia','Disminució de la capacitat d’acomodació del cristal·lí amb l’edat. El punt pròxim s’allunya. Es corregix amb lents convergents.'],ast:['Astigmatisme','La còrnia no és perfectament esfèrica i els diferents meridians no enfoquen al mateix punt. Es corregix amb lents cilíndriques.']};
function visionProblem(q){if(q.type==='ast')return '<p>La correcció cilíndrica depén de la potència i l’eix de cada meridià.</p>';const d=q.distance||50,near=q.type==='pre',my=q.type==='my',s=my?-Infinity:-(near?25:25),sp=my?-d:(q.type==='hy'?d:-d),P=100*(1/sp-1/s),fp=100/P;return '<h3>Exercici de correcció</h3><label>'+(my?'Punt remot':'Punt remot virtual (hipermetropia) / punt pròxim (presbícia)')+' (cm) <input id="vision-distance" type="number" min="'+(near?25:1)+'" step="1" value="'+d+'"></label><p>Suposem la lent correctora molt pròxima a l’ull.</p><p>s = '+signed(s)+' cm; s′ = '+signed(sp)+' cm</p><p>1/f′ = 1/s′ − 1/s</p><p>1/f′ = 1/('+fmt(sp)+') − 1/('+fmt(s)+')</p><div class="answer">f′ = '+signed(fp)+' cm<br>P = '+signed(P)+' D</div>'}
function vision(){const q=states.vision,fx=q.correct?710:q.type==='my'?605:820,ret=710;
const anatomy=(d,fill,stroke,w=1.5)=>el('path',{d,fill,stroke,'stroke-width':w,'stroke-linejoin':'round'});
// Sagittal schematic: continuous anterior cornea, sclera, iris and posterior retina.
anatomy('M 695 300 C 731 308 752 330 790 335 L 800 357 C 749 350 718 327 687 322 Z','#bca66c','#e5d6a0',2);
anatomy('M 365 162 C 410 103 465 85 550 85 C 646 85 730 155 730 250 C 730 345 646 415 550 415 C 465 415 410 397 365 338 Q 298 250 365 162 Z','#254a40','#eaf4ef',3);
anatomy('M 365 162 Q 298 250 365 338 L 379 325 Q 326 250 379 175 Z','#376d76','#a9e3ed',2);
anatomy('M 379 175 Q 407 190 420 224 L 409 224 Q 394 198 379 192 Z','#b99762','#e1bf85',1.3);
anatomy('M 379 325 Q 407 310 420 276 L 409 276 Q 394 302 379 308 Z','#b99762','#e1bf85',1.3);
anatomy('M 401 156 Q 427 158 447 181 L 435 190 Q 416 179 398 178 Z','#b77e73','#d7a29a');
anatomy('M 401 344 Q 427 342 447 319 L 435 310 Q 416 321 398 322 Z','#b77e73','#d7a29a');
for(const y of [190,310])line(435,y,445,y<250?199:301,'#c7c9a8',.9);
el('ellipse',{cx:445,cy:250,rx:23,ry:68,fill:'#639b95',stroke:'#e0f5ef','stroke-width':2, 'fill-opacity':.6});
anatomy('M 570 103 C 655 110 710 172 710 250 C 710 328 655 390 570 397','none','#f6a8a2',4);
line(35,250,925,250,muted,.8,true);
if(q.correct){const d=q.type==='my'?'M 220 145 Q 245 250 220 355 L 250 355 Q 225 250 250 145 Z':'M 235 145 Q 275 250 235 355 Q 195 250 235 145 Z';anatomy(d,'#245b58',white,2.8)}
// Reduced-eye paraxial illustration: all rays originate at A and meet at A′.
const ox=65,oy=195,lx=235,ex=445,axis=250,iy=axis+25,imColor='#9ce5b3';
arrow(ox,axis,ox,oy,white,2.4);label(ox,oy-14,'A');label(ox,axis+25,'Objecte');
function imageRay(hit,c,targetX=fx,targetY=iy){
const atL=oy+(hit-oy)*(lx-ox)/(ex-ox);
const lensY=q.correct?atL+(q.type==='my'?-5:5):atL;
if(q.correct){line(ox,oy,lx,lensY,c);line(lx,lensY,ex,hit,c)}else line(ox,oy,ex,hit,c);
const atRet=hit+(targetY-hit)*(ret-ex)/(targetX-ex);
line(ex,hit,ret,atRet,c);
if(targetX>ret)line(ret,atRet,targetX,targetY,c,1,true);
return atRet;
}
const retinaHits=[imageRay(232,colors[0]),imageRay(260,colors[1])];
if(q.type==='ast'&&!q.correct){imageRay(248,colors[2],640,iy);arrow(640,axis,640,iy,imColor,1.5);label(640,iy+20,'A′₁',imColor)}
if(fx>ret){line(fx,axis,fx,iy,imColor,2,true);el('path',{d:'M '+(fx-5)+' '+(iy-8)+' L '+fx+' '+iy+' L '+(fx+5)+' '+(iy-8),fill:'none',stroke:imColor,'stroke-width':1.5,'stroke-dasharray':'4 3'})}else arrow(fx,axis,fx,iy,imColor,2.2);
label(fx,iy+23,q.type==='ast'&&!q.correct?'A′₂':'A′',imColor);
if(!q.correct){line(ret,Math.min(...retinaHits),ret,Math.max(...retinaHits),'#f5d86d',3);label(860,310,'Imatge desenfocada','#f5d86d')}else label(790,300,'Imatge nítida',imColor);
// Dedicated label bands above and below the anatomy, away from light paths.
function callout(x,y,tx,ty,t){el('path',{d:'M '+x+' '+y+' L '+tx+' '+(ty+(ty<250?8:-16)),stroke:'#a3c2b4','stroke-width':.85,fill:'none'});el('circle',{cx:x,cy:y,r:2.4,fill:'#c6ded2'});el('text',{x:tx,y:ty,fill:white,'text-anchor':'middle',style:'font-size:13px'},t)}
if(q.correct)callout(235,145,200,76,'Lent correctora');
callout(343,190,306,105,'Còrnia');callout(401,203,390,56,'Iris');callout(445,182,480,40,'Cristal·lí');callout(602,158,580,59,'Humor vitri');callout(689,164,730,75,'Retina');callout(412,250,310,447,'Pupil·la');callout(415,335,430,465,'Músculs ciliars');callout(748,339,818,423,'Nervi òptic');
$('step').textContent=q.correct?'Amb correcció':'Sense correcció';$('theory').innerHTML='<strong>'+theory[q.type][0]+'</strong><p>'+theory[q.type][1]+'</p><p><strong>Anatomia:</strong> la còrnia refracta la llum; l’iris regula l’obertura de la pupil·la; el cristal·lí modifica la seua potència per acomodar la visió; la retina transforma la llum en senyals nerviosos, que es transmeten pel nervi òptic. L’humor vitri ompli la cavitat posterior de l’ull.</p>';$('result').innerHTML='<div class="answer">'+(q.correct?'Focus sobre la retina.':q.type==='my'?'Focus davant de la retina.':q.type==='ast'?'Dos focus en meridians diferents.':'Focus darrere de la retina.')+'</div><p>Esquema òptic i anatòmic qualitatiu, no a escala. A és l’objecte; A′ és la imatge invertida. Si la imatge es formaria darrere de la retina, es dibuixa amb traç discontinu.</p>'+visionProblem(q);const input=$('vision-distance');if(input)input.onchange=()=>{const v=Number(input.value);if(v>=Number(input.min)&&Number.isFinite(v)){q.distance=v;render()}}}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{if(timer){clearInterval(timer);timer=null;$('play').textContent='Animar'}mode=b.dataset.mode;stage=3;sync()});$('type').onchange=()=>{const q=states[mode];q.type=$('type').value;if(mode==='lens')q.f=Math.abs(q.f)*(q.type==='conv'?1:-1);if(mode==='mirror')q.f=Math.abs(q.f)*(q.type==='conc'?-1:1);sync()};$('given').onchange=()=>{states[mode].given=$('given').value;sync()};
$('other').oninput=()=>{if(mode==='vision'||states[mode].given!=='other')return;const input=$('other'),v=input.valueAsNumber,f=mode==='lens'?100/v:v/2,ok=Number.isFinite(v)&&Number.isFinite(f)&&v*focalSign()>0&&f!==0;input.setCustomValidity(ok?'':(mode==='lens'?'La potència P':'El radi R')+' ha de ser '+(focalSign()>0?'positiu':'negatiu')+' i no nul.');input.style.borderColor=ok?'':'#c62828';if(!ok)return;states[mode].f=f;updateDerived();render()};$('other').onchange=()=>{if(!$('other').checkValidity())$('other').reportValidity()};
function focalSign(){return mode==='lens'?(states.lens.type==='conv'?1:-1):(states.mirror.type==='conc'?-1:1)}
function focalMessage(){return mode==='lens'?(focalSign()>0?'Lent convergent: f′ > 0':'Lent divergent: f′ < 0'):(focalSign()<0?'Espill còncau: f < 0':'Espill convex: f > 0')}
for(const k of ['s','y','f']){$(k).oninput=()=>{const input=$(k);if(input.readOnly)return;const v=input.valueAsNumber,ok=Number.isFinite(v)&&(k==='s'?v<0:k==='y'?v>0:v*focalSign()>0);input.setCustomValidity(ok?'':k==='f'?focalMessage():k==='s'?'La posició de l’objecte ha de ser negativa (s < 0).':'L’altura ha de ser positiva (y > 0).');input.style.borderColor=ok?'':'#c62828';if(k==='f')$('focal-rule').textContent=focalMessage()+(ok?'':' · Valor no admés');if(!ok)return;states[mode][k]=v;updateDerived();render()};$(k).onchange=()=>{if(!$(k).checkValidity())$(k).reportValidity()};}$('correct').onchange=()=>{states.vision.correct=$('correct').checked;render()};$('reset').onclick=()=>{Object.assign(states[mode],mode==='lens'?{s:-30,y:8,f:10,type:'conv'}:mode==='mirror'?{s:-30,y:8,f:-10,type:'conc'}:{type:'my',correct:false});stage=3;sync()};$('prev').onclick=()=>{stage=Math.max(0,stage-1);render()};$('next').onclick=()=>{stage=Math.min(3,stage+1);render()};$('all').onclick=()=>{stage=3;render()};$('play').onclick=()=>{if(mode==='vision')return;if(timer){clearInterval(timer);timer=null;for(const a of board.getAnimations({subtree:true}))a.finish();$('play').textContent='Animar';return}stage=0;render();$('play').textContent='Pausa';timer=setInterval(()=>{stage++;animateRay=true;render();animateRay=false;if(stage>=3){clearInterval(timer);timer=null;$('play').textContent='Animar'}},2000)};$('full').onclick=()=>board.requestFullscreen?.();
function renderMath(){for(const e of document.querySelectorAll('[data-tex]')){if(window.katex)window.katex.render(e.dataset.tex,e,{displayMode:true,throwOnError:false});else e.textContent=e.dataset.tex}}window.addEventListener('load',renderMath);
function layoutLabels(){const labels=[...board.querySelectorAll('[data-label]')],used=[],segments=[...board.querySelectorAll('line')].map(e=>['x1','y1','x2','y2'].map(k=>+e.getAttribute(k)));for(const p of board.querySelectorAll('[data-ray]')){const n=p.getAttribute('d').match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)?.map(Number);if(n?.length===6)segments.push(n.slice(0,4),n.slice(2,6))}const intersects=(b,l)=>{const [x,y,X,Y]=l;let lo=0,hi=1;for(const [p,q] of [[-(X-x),x-b.x],[X-x,b.x+b.width-x],[-(Y-y),y-b.y],[Y-y,b.y+b.height-y]]){if(!p){if(q<0)return false;continue}const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return false}return true};for(const e of labels){const x=+e.getAttribute('x'),y=+e.getAttribute('y');let placed=false;for(const d of [0,18,36,54,72,90,108,126]){for(const [dx,dy] of [[0,d],[0,-d],[d,0],[-d,0],[d,d],[-d,-d]]){e.setAttribute('x',x+dx);e.setAttribute('y',y+dy);const a=e.getBBox(),b={x:a.x-4,y:a.y-4,width:a.width+8,height:a.height+8};if(b.x<8||b.y<8||b.x+b.width>952||b.y+b.height>492||used.some(u=>b.x<u.x+u.width&&b.x+b.width>u.x&&b.y<u.y+u.height&&b.y+b.height>u.y)||segments.some(l=>intersects(b,l)))continue;used.push(b);placed=true;break}if(placed)break}if(!placed){e.setAttribute('visibility','hidden')}else if(Math.hypot(+e.getAttribute('x')-x,+e.getAttribute('y')-y)>30){line(x,y,+e.getAttribute('x'),+e.getAttribute('y')-8,muted,.55,true)}board.append(e)}}
function pos(e){const p=board.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(board.getScreenCTM().inverse())}board.onpointerdown=e=>{if(mode==='vision')return;const p=pos(e),q=states[mode],{X,Y}=transform;if(Math.abs(p.x-X(q.s))<18&&Math.abs(p.y-Y(q.y))<18)drag='y';else if(Math.abs(p.x-X(q.s))<18&&p.y>=Y(q.y)-10&&p.y<=240)drag='s';else if(q.type!=='plane'&&Math.abs(p.y-230)<18&&(Math.abs(p.x-X(q.f))<18||(mode==='lens'&&Math.abs(p.x-X(-q.f))<18)||(mode==='mirror'&&Math.abs(p.x-X(2*q.f))<18)))drag='f';if(drag){board.setPointerCapture(e.pointerId);drag={key:drag,scale:transform.scale,factor:drag==='f'&&mode==='mirror'&&Math.abs(p.x-X(2*q.f))<18?2:1}}};board.onpointermove=e=>{if(!drag)return;const p=pos(e),q=states[mode],k=drag.key,v=k==='y'?(230-p.y)/drag.scale:(p.x-480)/drag.scale;q[k]=k==='s'?Math.min(-1,Math.round(v)):k==='y'?Math.max(1,Math.round(v)):Math.sign(q.f)*Math.max(1,Math.round(Math.abs(v)/drag.factor));$(k).value=String(q[k]);$(k).setCustomValidity('');$(k).style.borderColor='';if(k==='f'&&q.given==='other')$('other').value=Number((mode==='lens'?100/q.f:2*q.f).toPrecision(10));else updateDerived();render()};board.onpointerup=board.onpointercancel=()=>{if(drag){drag=null;sync()}};board.ondblclick=e=>{if(mode==='vision')return;const p=pos(e),q=states[mode],{X,Y}=transform;const k=Math.abs(p.x-X(q.s))<22?(Math.abs(p.y-Y(q.y))<22?'y':'s'):'f';if(!$(k+'l').hidden){const target=k==='f'&&q.given==='other'?'other':k;$(target).focus();$(target).select()}};sync();

// Estadístiques compartides amb el laboratori de Física (/admin).
// Una sessió per pestanya; no s'envien valors numèrics dels exercicis ni dades identificatives d'alumnes.
(()=>{
 if(navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true)return;
 // El servei d'estadístiques només està disponible al domini de producció.
 if(location.origin!=='https://fisica.jordimayor.net')return;
 let session;
 try{session=sessionStorage.getItem('jm-physics-session')||crypto.randomUUID();sessionStorage.setItem('jm-physics-session',session)}catch{session=crypto.randomUUID()}
 let referrer='';try{referrer=new URL(document.referrer).origin}catch{}
 let last='',lastActivity='',sending=false;const queue=[];
 function snapshot(kind){
   const q=states[mode],activity='optic_'+mode+'_'+q.type;
   const phase=mode==='vision'?(q.correct?'optic_corrected':'optic_uncorrected'):['optic_object','optic_parallel','optic_center','sum'][stage];
   const step=$('step').textContent||'';
   const key=JSON.stringify([activity,phase,step]);
   if(kind!=='page'&&key===last)return;
   if(kind!=='page'&&activity!==lastActivity)kind='activity';
   last=key;lastActivity=activity;
   queue.push({kind,session,path:'/opticageometrica/',referrer,activity,phase,step});
   // La API central limita a un esdeveniment per segon i sessió.
   if(queue.length>20)queue.splice(1,1);
   flush();
 }
 async function flush(){
   if(sending||!queue.length)return;sending=true;
   const event=queue.shift();
   try{await fetch('/api/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event),keepalive:true})}catch{}
   setTimeout(()=>{sending=false;flush()},1200);
 }
 snapshot('page');
 const observer=new MutationObserver(()=>snapshot('step'));
 observer.observe($('step'),{childList:true,subtree:true,characterData:true});
})();
