const $=id=>document.getElementById(id),board=$('board'),NS='http://www.w3.org/2000/svg';

let language='ca';
try{if(localStorage.getItem('jm-optics-language')==='es')language='es'}catch{}
const tr=(ca,es)=>language==='es'?es:ca;
function applyLanguage(){
 document.documentElement.lang=language;
 document.title=tr('Òptica Geomètrica','Óptica Geométrica');
 document.querySelectorAll('[data-es]').forEach(e=>{
   if(!e.hasAttribute('data-ca'))e.setAttribute('data-ca',e.textContent);
   e.textContent=e.getAttribute('data-'+language);
 });
 document.querySelectorAll('[data-language]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.language===language));b.classList.toggle('active',b.dataset.language===language)});
 const home=document.querySelector('.home-button');
 home.title=tr('Tornar a Classes de Jordi Mayor','Volver a Clases de Jordi Mayor');
 home.setAttribute('aria-label','Home: '+home.title);
 board.setAttribute('aria-label',tr('Diagrama òptic','Diagrama óptico'));
 document.querySelector('.languageSelector').setAttribute('aria-label',tr('Idioma','Idioma'));
}
function setLanguage(next){
 if(next===language)return;
 language=next;
 try{localStorage.setItem('jm-optics-language',language)}catch{}
 applyLanguage();sync();
}

const states={lens:{type:'conv',s:-30,y:8,f:10},mirror:{type:'conc',s:-30,y:8,f:-10},vision:{type:'my',correct:false}};
let mode='lens',stage=3,timer=null,drag=null,transform=null,animateRay=false,playing=false;
const types=()=>({lens:[['conv',tr('Convergent','Convergente')],['div',tr('Divergent','Divergente')]],mirror:[['conc',tr('Còncau','Cóncavo')],['convex',tr('Convex','Convexo')],['plane',tr('Pla','Plano')]],vision:[['my',tr('Miopia','Miopía')],['hy',tr('Hipermetropia','Hipermetropía')],['pre',tr('Presbícia','Presbicia')],['ast',tr('Astigmatisme','Astigmatismo')]]});
const colors=['#f5d86d','#78d8ff','#d7a8ff'],white='#eaf4ef',muted='#a3c2b4';
function el(tag,attrs={},text=''){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;board.append(e);return e}
function line(x1,y1,x2,y2,c=white,w=1.2,dash=false){return el('line',{x1,y1,x2,y2,stroke:c,'stroke-width':w,...(dash?{'stroke-dasharray':'6 5'}:{})})}
function label(x,y,t,c=white,anchor='middle'){return el('text',{x,y,fill:c,'text-anchor':anchor,'data-label':'1'},t)}
function arrow(x1,y1,x2,y2,c=white,w=2.5){line(x1,y1,x2,y2,c,w);const a=Math.atan2(y2-y1,x2-x1),l=8;el('path',{d:'M '+(x2-l*Math.cos(a-.45))+' '+(y2-l*Math.sin(a-.45))+' L '+x2+' '+y2+' L '+(x2-l*Math.cos(a+.45))+' '+(y2-l*Math.sin(a+.45)),fill:'none',stroke:c,'stroke-width':w})}
function dot(x,y,c=white){el('circle',{cx:x,cy:y,r:3,fill:c})}
const fmt=n=>Number.isFinite(n)?Number(n.toPrecision(4)).toLocaleString('ca-ES'):'∞';
function signed(n){return '<span class="'+(n<0?'negative':'positive')+'">'+fmt(n)+'</span>'}
function updateDerived(){if(mode==='vision')return;const q=states[mode];if(q.given==='other')$('f').value=Number(q.f.toPrecision(10));else $('other').value=Number((mode==='lens'?100/q.f:2*q.f).toPrecision(10))}
function syncGiven(){const q=states[mode],visible=mode!=='vision'&&q.type!=='plane';$('given-label').hidden=!visible;$('other-label').hidden=!visible;$('given').options[0].textContent=mode==='lens'?'Focal f′':'Focal f';$('given').options[1].textContent=mode==='lens'?tr('Potència P','Potencia P'):tr('Radi R','Radio R');$('other-title').textContent=mode==='lens'?tr('Potència P (D)','Potencia P (D)'):tr('Radi R (cm)','Radio R (cm)');$('given').value=q.given||'f';$('f').readOnly=visible&&q.given==='other';$('other').readOnly=!visible||q.given!=='other';$('other').value=visible?Number((mode==='lens'?100/q.f:2*q.f).toPrecision(10)):'';$('other').setCustomValidity('');$('other').style.borderColor='';}
function sync(){let q=states[mode];$('type').innerHTML=types()[mode].map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('');$('type').value=q.type;for(const k of ['s','y','f']){ $(k+'l').hidden=mode==='vision'||(k==='f'&&q.type==='plane');if(mode!=='vision')$(k).value=q[k];$(k).setCustomValidity('');$(k).style.borderColor=''}$('fl').firstChild.textContent=mode==='mirror'?'f (cm) ':'f′ (cm) ';$('focal-rule').hidden=mode==='vision'||q.type==='plane';$('focal-rule').textContent=mode==='vision'||q.type==='plane'?'':focalMessage();$('cl').hidden=mode!=='vision';$('correct').checked=!!q.correct;syncGiven();document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));render()}
function ray(x,y,h,m,c,virtual,X,Y,edge){
const endpoint=d=>{const slope=m*d,limit=slope>0?(195/transform.scale-h)/slope:slope<0?(-195/transform.scale-h)/slope:Infinity;return d*Math.min(Math.abs(edge),Math.max(0,limit))};
const end=endpoint(Math.sign(edge)),ax=X(x),ay=Y(y),bx=X(0),by=Y(h),cx=X(end),cy=Y(h+m*end);
const path=el('path',{d:'M '+ax+' '+ay+' L '+bx+' '+by+' L '+cx+' '+cy,fill:'none',stroke:c,'stroke-width':1.2,'stroke-linejoin':'round','stroke-linecap':'round','data-ray':'1'});
const ang=Math.atan2(cy-by,cx-bx),l=7,tip=el('path',{d:'M '+(cx-l*Math.cos(ang-.45))+' '+(cy-l*Math.sin(ang-.45))+' L '+cx+' '+cy+' L '+(cx-l*Math.cos(ang+.45))+' '+(cy-l*Math.sin(ang+.45)),fill:'none',stroke:c,'stroke-width':1.2});
let extension;if(virtual){const v=endpoint(-Math.sign(edge));extension=line(bx,by,X(v),Y(h+m*v),c,1,true)}
if(animateRay&&colors[stage-1]===c){const length=path.getTotalLength();path.removeAttribute('vector-effect');path.style.vectorEffect='none';const anim=path.animate([{strokeDasharray:length+' '+(length+2),strokeDashoffset:length},{strokeDasharray:length+' '+(length+2),strokeDashoffset:0}],{duration:1600,easing:'linear',fill:'both'});anim.onfinish=()=>{anim.cancel();path.style.vectorEffect='non-scaling-stroke'};for(const e of [tip,extension].filter(Boolean))e.animate([{opacity:0},{opacity:1}],{delay:1600,duration:150,fill:'both'})}
}

function thirdRay(q,lens,s,y,f,scale){
 const focus=lens?-f:f;
 if(Number.isFinite(f)&&Math.abs(focus-s)>1e-9){
  const hh=y+(0-s)*(-y/(focus-s));
  if(Math.abs(hh*scale)<190)return {hh,m:0,principal:true};
 }
 // An oblique ray is always available, including plane mirrors and focal-plane objects.
 const hh=y/2,incident=(hh-y)/(-s);
 return {hh,m:lens?incident-hh/f:-incident-hh/f,principal:false};
}
function rayDescriptions(q,lens,s,f,third){
 const first=lens?(q.type==='conv'?tr('Arriba paral·lel a OX i, en refractar-se, passa pel focus imatge F′.','Llega paralelo a OX y, al refractarse, pasa por el foco imagen F′.'):tr('Arriba paral·lel a OX i, en refractar-se, divergeix com si procedira del focus imatge F′.','Llega paralelo a OX y, al refractarse, diverge como si procediera del foco imagen F′.')):q.type==='plane'?tr('Arriba paral·lel a OX, perpendicular a l’espill, i torna pel mateix camí.','Llega paralelo a OX, perpendicular al espejo, y vuelve por el mismo camino.'):q.type==='conc'?tr('Arriba paral·lel a OX i es reflectix passant pel focus F.','Llega paralelo a OX y se refleja pasando por el foco F.'):tr('Arriba paral·lel a OX i es reflectix com si procedira del focus virtual F.','Llega paralelo a OX y se refleja como si procediera del foco virtual F.');
 const second=lens?tr('Des de la punta A passa pel centre òptic O de la lent i continua sense desviar-se.','Desde la punta A pasa por el centro óptico O de la lente y continúa sin desviarse.'):tr('Arriba al vèrtex O de l’espill i es reflectix amb el mateix angle respecte a la normal, en sentit contrari.','Llega al vértice O del espejo y se refleja con el mismo ángulo respecto a la normal, en sentido contrario.');
 let last;
 if(third.principal){
  const fo=lens?-f:f;
  const incoming=fo>s&&fo<0?tr('Passa pel focus ','Pasa por el foco ')+(lens?tr('objecte F','objeto F'):'F')+tr(' abans d’arribar ',' antes de llegar ')+(lens?tr('a la lent.','a la lente.'):tr('a l’espill.','al espejo.')):fo>=0?tr('Es dirigix cap al focus ','Se dirige hacia el foco ')+(lens?tr('objecte F','objeto F'):'virtual F')+tr(' situat darrere ',' situado detrás ')+(lens?tr('de la lent.','de la lente.'):tr('de l’espill.','del espejo.')):tr('La prolongació cap arrere del raig incident passa pel focus ','La prolongación hacia atrás del rayo incidente pasa por el foco ')+(lens?tr('objecte F.','objeto F.'):'F.');
  last=incoming+' '+(lens?tr('En refractar-se, ix paral·lel a OX.','Al refractarse, sale paralelo a OX.'):tr('En reflectir-se, torna paral·lel a OX.','Al reflejarse, vuelve paralelo a OX.'));
 }else last=q.type==='plane'?tr('Incidix obliquament en un altre punt de l’espill i es reflectix amb angle igual al d’incidència.','Incide oblicuamente en otro punto del espejo y se refleja con un ángulo igual al de incidencia.'):tr('El raig focal habitual no es pot representar dins del diagrama en aquesta configuració; dibuixem un raig oblic alternatiu, que ','El rayo focal habitual no se puede representar dentro del diagrama en esta configuración; dibujamos un rayo oblicuo alternativo, que ')+(lens?tr('es refracta.','se refracta.'):tr('es reflectix.','se refleja.'));
 return [[tr('Raig paral·lel a OX','Rayo paralelo a OX'),first], [lens?tr('Raig pel centre òptic','Rayo por el centro óptico'):tr('Raig pel vèrtex','Rayo por el vértice'),second],[third.principal?tr('Raig associat al focus','Rayo asociado al foco'):tr('Raig oblic','Rayo oblicuo'),last]];
}
function renderRayGuide(q,lens,s,f,third,finite,real){
 const guide=$('ray-guide');guide.hidden=false;
 const descriptions=rayDescriptions(q,lens,s,f,third);
 const row=(i)=>'<div class="ray-explanation"><span class="ray-mark" style="--ray:'+colors[i]+'">'+tr('Raig ','Rayo ')+(i+1)+'</span><span><strong>'+descriptions[i][0]+'.</strong> '+descriptions[i][1]+'</span></div>';
 if(stage===0){guide.innerHTML=tr('<strong>Pas inicial.</strong> Situa l’objecte A, el sistema òptic O i els focus abans de traçar els rajos.','<strong>Paso inicial.</strong> Sitúa el objeto A, el sistema óptico O y los focos antes de trazar los rayos.');$('theory').hidden=true;return}
 if(stage===3&&!playing){guide.innerHTML=tr('<strong>Traçat complet.</strong> Els tres rajos estan dibuixats. Consulta la trajectòria de cadascun davall del diagrama.','<strong>Trazado completo.</strong> Los tres rayos están dibujados. Consulta la trayectoria de cada uno debajo del diagrama.')}
 else guide.innerHTML=row(stage-1);
 const theory=$('theory');theory.hidden=stage<3;if(stage===3){theory.innerHTML=tr('<h3>Trajectòria dels tres rajos</h3>','<h3>Trayectoria de los tres rayos</h3>')+descriptions.map((_,i)=>row(i)).join('')+'<p class="ray-conclusion">'+(finite?(real?tr('Els rajos reals es tallen en A′, la punta de la imatge.','Los rayos reales se cortan en A′, la punta de la imagen.'):tr('Les prolongacions discontínues dels rajos es tallen en A′: la imatge és virtual.','Las prolongaciones discontinuas de los rayos se cortan en A′: la imagen es virtual.')):tr('Els rajos ixen paral·lels entre si: la imatge es forma a l’infinit.','Los rayos salen paralelos entre sí: la imagen se forma en el infinito.'))+'</p>'}
}
function render(){board.replaceChildren();if(mode==='vision'){$('ray-guide').hidden=true;$('theory').hidden=false;vision();layoutLabels();return}const q=states[mode],lens=mode==='lens',s=q.s,y=q.y,f=q.type==='plane'?Infinity:q.f,den=lens?1/f+1/s:1/f-1/s,sp=Math.abs(den)<1e-10?Infinity:1/den,M=lens?sp/s:-sp/s,yp=M*y,finite=Number.isFinite(sp),real=lens?sp>0:sp<0;
const maxX=Math.max(Math.abs(s),Number.isFinite(f)?Math.abs(f)*(lens?1.5:2.2):0,finite?Math.abs(sp):0,10),maxY=Math.max(y,finite?Math.abs(yp):0,4),scale=drag?.scale||Math.min(385/maxX,155/maxY),X=x=>480+x*scale,Y=v=>230-v*scale;transform={scale,X,Y};const edge=(lens?1:-1)*420/scale;
const raw=75/scale,base=10**Math.floor(Math.log10(raw)),tick=[1,2,5,10].map(v=>v*base).find(v=>v>=raw);function tickText(x,y,t,anchor='middle'){el('text',{x,y,fill:muted,'text-anchor':anchor,style:'font-size:11px'},t)}for(let i=-Math.floor(430/scale/tick);i<=Math.floor(430/scale/tick);i++){if(!i)continue;const xx=X(i*tick);line(xx,35,xx,405,'#315047',.55);line(xx,225,xx,235,muted,1);tickText(xx,246,fmt(i*tick))}for(let i=-Math.floor(175/scale/tick);i<=Math.floor(175/scale/tick);i++){if(!i)continue;const yy=Y(i*tick);line(35,yy,925,yy,'#315047',.55);line(475,yy,485,yy,muted,1);tickText(469,yy+4,fmt(i*tick),'end')}line(35,230,925,230,muted,1.7);arrow(900,230,925,230,muted,1.7);line(480,405,480,25,lens?muted:'#658579',lens?1.7:.8,!lens);arrow(480,45,480,25,muted,lens?1.7:.8);tickText(922,218,'x (cm)','end');tickText(490,22,'y (cm)','start');
const fo=lens?-f:f,third=Number.isFinite(f)&&Math.abs(fo-s)>1e-9?y*fo/(fo-s):0;const h=Math.min(210,Math.max(65,y*scale+15,Math.abs(third*scale)<190?Math.abs(third*scale)+15:0));if(lens){line(480,230-h,480,230+h,white,2.8);const sign=q.type==='conv'?1:-1;for(const a of [-1,1])el('path',{d:'M 470 '+(230+a*(h-10*sign))+' L 480 '+(230+a*h)+' L 490 '+(230+a*(h-10*sign)),fill:'none',stroke:white,'stroke-width':2.8})}else{const bend=q.type==='plane'?0:q.type==='conc'?-22:22;el('path',{d:'M '+(480+bend)+' '+(230-h)+' Q '+(480-bend)+' 230 '+(480+bend)+' '+(230+h),fill:'none',stroke:'#ffffff','stroke-width':2.4,'stroke-linecap':'round'});}

label(480,264,'O');if(Number.isFinite(f)){const fs=lens?[[-f,'f'],[f,'f′']]:[[f,'f'],[2*f,'C']];for(const [v,t] of fs){if(X(v)>25&&X(v)<935){dot(X(v),230);label(X(v),275,t,v<0?'#ff9b9b':'#9ce5b3')}}}
arrow(X(s),230,X(s),Y(y),white);label(X(s),Y(y)-13,'A');if(stage>=1)ray(s,y,y,lens?-y/f:-y/f,colors[0],finite&&!real,X,Y,edge);
if(stage>=2){const m=y/s;ray(s,y,0,lens?m:-m,colors[1],finite&&!real,X,Y,edge)}
const thirdSpec=thirdRay(q,lens,s,y,f,scale);if(stage>=3)ray(s,y,thirdSpec.hh,thirdSpec.m,colors[2],finite&&!real,X,Y,edge);
if(stage>=3&&finite){const start=board.children.length;arrow(X(sp),230,X(sp),Y(yp),'#9ce5b3');label(X(sp),Y(yp)+(yp>=0?-13:23),'A′','#9ce5b3');if(animateRay)for(const e of [...board.children].slice(start))e.animate([{opacity:0},{opacity:1}],{delay:1700,duration:200,fill:'both'});}
function dim(v,yy,t){line(480,yy,X(v),yy,muted,.7);line(480,yy-5,480,yy+5,muted,.7);line(X(v),yy-5,X(v),yy+5,muted,.7);label((480+X(v))/2,yy-8,t,muted)}
dim(s,420,'s = '+fmt(s)+' cm');if(finite&&stage>=3)dim(sp,460,'s′ = '+fmt(sp)+' cm');
$('step').textContent=[tr('Objecte i sistema òptic','Objeto y sistema óptico'),tr('Raig paral·lel a OX','Rayo paralelo a OX'),tr('Raig pel centre o vèrtex','Rayo por el centro o vértice'),tr('Tercer raig i imatge','Tercer rayo e imagen')][stage];
renderRayGuide(q,lens,s,f,thirdSpec,finite,real);
const T=(v)=>Number.isFinite(v)?String(Number(v.toPrecision(5))).replace('.', '{,}'):v<0?'-\\infty':'\\infty',F=(a,b)=>'\\frac{'+a+'}{'+b+'}',math=(tex)=>'<div class="formula" data-tex="'+tex.replaceAll('"','&quot;')+'"></div>',unit='\\,\\mathrm{cm}',fSymbol=lens?"f'":"f",minus=lens?' - ':' + ',val=(v)=>'('+T(v)+')';$('result').innerHTML=tr('<h3>1. Posició de la imatge</h3>','<h3>1. Posición de la imagen</h3>')+math(F('1',"s'")+minus+F('1','s')+'='+F('1',fSymbol))+math(F('1',"s'")+minus+F('1',val(s))+'='+(Number.isFinite(f)?F('1',val(f)):'0'))+'<div class="answer">'+math("s'="+T(sp)+unit)+'</div>'+(finite?tr('<h3>2. Augment lateral</h3>','<h3>2. Aumento lateral</h3>')+math('M_L='+ (lens?'':'-')+F("s'",'s')+'='+(lens?'':'-')+F(val(sp),val(s))+'='+T(M))+tr('<h3>3. Altura de la imatge</h3>','<h3>3. Altura de la imagen</h3>')+math("y'=M_L\\,y="+val(M)+'\\cdot'+val(y))+'<div class="answer">'+math("y'="+T(yp)+unit)+tr('<p>Imatge ','<p>Imagen ')+(real?'real':'virtual')+', '+(M<0?'invertida':tr('dreta','derecha'))+'</p></div>':tr('<p>Imatge a l’infinit.</p>','<p>Imagen en el infinito.</p>'))+(lens?tr('<h3>4. Potència</h3>','<h3>4. Potencia</h3>')+math("P="+F('1',"f'")+'='+F('1',val(f/100))+'='+T(100/f)+'\\,\\mathrm{D}'):tr('<h3>4. Radi de curvatura</h3>','<h3>4. Radio de curvatura</h3>')+math('R=2f='+T(2*f)+unit));renderMath();layoutLabels()}
const theory=()=>({my:[tr('Miopia','Miopía'),tr('Els rajos paral·lels procedents d’un objecte llunyà s’enfoquen davant de la retina. Els objectes llunyans es veuen borrosos. Es corregix amb lents divergents.','Los rayos paralelos procedentes de un objeto lejano se enfocan delante de la retina. Los objetos lejanos se ven borrosos. Se corrige con lentes divergentes.')],hy:[tr('Hipermetropia','Hipermetropía'),tr('Els rajos procedents d’un objecte pròxim s’enfoquen darrere de la retina. Es corregix amb lents convergents.','Los rayos procedentes de un objeto próximo se enfocan detrás de la retina. Se corrige con lentes convergentes.')],pre:[tr('Presbícia','Presbicia'),tr('Disminució de la capacitat d’acomodació del cristal·lí amb l’edat. El punt pròxim s’allunya. Es corregix amb lents convergents.','Disminución de la capacidad de acomodación del cristalino con la edad. El punto próximo se aleja. Se corrige con lentes convergentes.')],ast:[tr('Astigmatisme','Astigmatismo'),tr('La còrnia no és perfectament esfèrica i els diferents meridians no enfoquen al mateix punt. Es corregix amb lents cilíndriques.','La córnea no es perfectamente esférica y los distintos meridianos no enfocan en el mismo punto. Se corrige con lentes cilíndricas.')]});
function visionProblem(q){if(q.type==='ast')return tr('<p>La correcció cilíndrica depén de la potència i l’eix de cada meridià.</p>','<p>La corrección cilíndrica depende de la potencia y el eje de cada meridiano.</p>');const d=q.distance||50,near=q.type==='pre',my=q.type==='my',s=my?-Infinity:-(near?25:25),sp=my?-d:(q.type==='hy'?d:-d),P=100*(1/sp-1/s),fp=100/P;return tr('<h3>Exercici de correcció</h3><label>','<h3>Ejercicio de corrección</h3><label>')+(my?tr('Punt remot','Punto remoto'):tr('Punt remot virtual (hipermetropia) / punt pròxim (presbícia)','Punto remoto virtual (hipermetropía) / punto próximo (presbicia)'))+' (cm) <input id="vision-distance" type="number" min="'+(near?25:1)+'" step="1" value="'+d+tr('"></label><p>Suposem la lent correctora molt pròxima a l’ull.</p><p>s = ','"></label><p>Suponemos la lente correctora muy próxima al ojo.</p><p>s = ')+signed(s)+' cm; s′ = '+signed(sp)+' cm</p><p>1/f′ = 1/s′ − 1/s</p><p>1/f′ = 1/('+fmt(sp)+') − 1/('+fmt(s)+')</p><div class="answer">f′ = '+signed(fp)+' cm<br>P = '+signed(P)+' D</div>'}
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
arrow(ox,axis,ox,oy,white,2.4);label(ox,oy-14,'A');label(ox,axis+25,tr('Objecte','Objeto'));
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
if(!q.correct){line(ret,Math.min(...retinaHits),ret,Math.max(...retinaHits),'#f5d86d',3);label(860,310,tr('Imatge desenfocada','Imagen desenfocada'),'#f5d86d')}else label(790,300,tr('Imatge nítida','Imagen nítida'),imColor);
// Dedicated label bands above and below the anatomy, away from light paths.
function callout(x,y,tx,ty,t){el('path',{d:'M '+x+' '+y+' L '+tx+' '+(ty+(ty<250?8:-16)),stroke:'#a3c2b4','stroke-width':.85,fill:'none'});el('circle',{cx:x,cy:y,r:2.4,fill:'#c6ded2'});el('text',{x:tx,y:ty,fill:white,'text-anchor':'middle',style:'font-size:13px'},t)}
if(q.correct)callout(235,145,200,76,tr('Lent correctora','Lente correctora'));
callout(343,190,306,105,tr('Còrnia','Córnea'));callout(401,203,390,56,'Iris');callout(445,182,480,40,tr('Cristal·lí','Cristalino'));callout(602,158,580,59,tr('Humor vitri','Humor vítreo'));callout(689,164,730,75,'Retina');callout(412,250,310,447,tr('Pupil·la','Pupila'));callout(415,335,430,465,tr('Músculs ciliars','Músculos ciliares'));callout(748,339,818,423,tr('Nervi òptic','Nervio óptico'));
$('step').textContent=q.correct?tr('Amb correcció','Con corrección'):tr('Sense correcció','Sin corrección');$('theory').innerHTML='<strong>'+theory()[q.type][0]+'</strong><p>'+theory()[q.type][1]+tr('</p><p><strong>Anatomia:</strong> la còrnia refracta la llum; l’iris regula l’obertura de la pupil·la; el cristal·lí modifica la seua potència per acomodar la visió; la retina transforma la llum en senyals nerviosos, que es transmeten pel nervi òptic. L’humor vitri ompli la cavitat posterior de l’ull.</p>','</p><p><strong>Anatomía:</strong> la córnea refracta la luz; el iris regula la apertura de la pupila; el cristalino modifica su potencia para acomodar la visión; la retina transforma la luz en señales nerviosas, que se transmiten por el nervio óptico. El humor vítreo llena la cavidad posterior del ojo.</p>');$('result').innerHTML='<div class="answer">'+(q.correct?tr('Focus sobre la retina.','Foco sobre la retina.'):q.type==='my'?tr('Focus davant de la retina.','Foco delante de la retina.'):q.type==='ast'?tr('Dos focus en meridians diferents.','Dos focos en meridianos distintos.'):tr('Focus darrere de la retina.','Foco detrás de la retina.'))+tr('</div><p>Esquema òptic i anatòmic qualitatiu, no a escala. A és l’objecte; A′ és la imatge invertida. Si la imatge es formaria darrere de la retina, es dibuixa amb traç discontinu.</p>','</div><p>Esquema óptico y anatómico cualitativo, no a escala. A es el objeto; A′ es la imagen invertida. Si la imagen se formaría detrás de la retina, se dibuja con trazo discontinuo.</p>')+visionProblem(q);const input=$('vision-distance');if(input)input.onchange=()=>{const v=Number(input.value);if(v>=Number(input.min)&&Number.isFinite(v)){q.distance=v;render()}}}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{stopAnimation();mode=b.dataset.mode;stage=3;sync()});$('type').onchange=()=>{const q=states[mode];q.type=$('type').value;if(mode==='lens')q.f=Math.abs(q.f)*(q.type==='conv'?1:-1);if(mode==='mirror')q.f=Math.abs(q.f)*(q.type==='conc'?-1:1);sync()};$('given').onchange=()=>{states[mode].given=$('given').value;sync()};
$('other').oninput=()=>{if(mode==='vision'||states[mode].given!=='other')return;const input=$('other'),v=input.valueAsNumber,f=mode==='lens'?100/v:v/2,ok=Number.isFinite(v)&&Number.isFinite(f)&&v*focalSign()>0&&f!==0;input.setCustomValidity(ok?'':(mode==='lens'?tr('La potència P','La potencia P'):tr('El radi R','El radio R'))+tr(' ha de ser ',' debe ser ')+(focalSign()>0?tr('positiu','positivo'):tr('negatiu','negativo'))+tr(' i no nul.',' y no nulo.'));input.style.borderColor=ok?'':'#c62828';if(!ok)return;states[mode].f=f;updateDerived();render()};$('other').onchange=()=>{if(!$('other').checkValidity())$('other').reportValidity()};
function focalSign(){return mode==='lens'?(states.lens.type==='conv'?1:-1):(states.mirror.type==='conc'?-1:1)}
function focalMessage(){return mode==='lens'?(focalSign()>0?tr('Lent convergent: f′ > 0','Lente convergente: f′ > 0'):tr('Lent divergent: f′ < 0','Lente divergente: f′ < 0')):(focalSign()<0?tr('Espill còncau: f < 0','Espejo cóncavo: f < 0'):tr('Espill convex: f > 0','Espejo convexo: f > 0'))}
for(const k of ['s','y','f']){$(k).oninput=()=>{const input=$(k);if(input.readOnly)return;const v=input.valueAsNumber,ok=Number.isFinite(v)&&(k==='s'?v<0:k==='y'?v>0:v*focalSign()>0);input.setCustomValidity(ok?'':k==='f'?focalMessage():k==='s'?tr('La posició de l’objecte ha de ser negativa (s < 0).','La posición del objeto debe ser negativa (s < 0).'):tr('L’altura ha de ser positiva (y > 0).','La altura debe ser positiva (y > 0).'));input.style.borderColor=ok?'':'#c62828';if(k==='f')$('focal-rule').textContent=focalMessage()+(ok?'':tr(' · Valor no admés',' · Valor no admitido'));if(!ok)return;states[mode][k]=v;updateDerived();render()};$(k).onchange=()=>{if(!$(k).checkValidity())$(k).reportValidity()};}$('correct').onchange=()=>{states.vision.correct=$('correct').checked;render()};$('reset').onclick=()=>{Object.assign(states[mode],mode==='lens'?{s:-30,y:8,f:10,type:'conv'}:mode==='mirror'?{s:-30,y:8,f:-10,type:'conc'}:{type:'my',correct:false});stage=3;sync()};function stopAnimation(){if(timer!==null)clearTimeout(timer);timer=null;playing=false;animateRay=false;$('play').textContent='Animar';for(const anim of board.getAnimations({subtree:true}))anim.finish()}
function finishAnimation(){stopAnimation();render()}
function advanceAnimation(){if(!playing)return;stage=Math.min(3,stage+1);animateRay=true;render();animateRay=false;timer=setTimeout(stage===3?finishAnimation:advanceAnimation,4300)}
$('prev').onclick=()=>{stopAnimation();stage=Math.max(0,stage-1);render()};
$('next').onclick=()=>{stopAnimation();stage=Math.min(3,stage+1);render()};
$('all').onclick=()=>{stopAnimation();stage=3;render()};
$('play').onclick=()=>{if(mode==='vision')return;if(playing){stopAnimation();render();return}playing=true;stage=0;render();$('play').textContent='Pausa';timer=setTimeout(advanceAnimation,1800)};
$('controls').addEventListener('input',()=>{if(playing)stopAnimation()},true);
$('reset').addEventListener('click',()=>{if(playing)stopAnimation()},true);
$('full').onclick=()=>board.requestFullscreen?.();
function renderMath(){for(const e of document.querySelectorAll('[data-tex]')){if(window.katex)window.katex.render(e.dataset.tex,e,{displayMode:true,throwOnError:false});else e.textContent=e.dataset.tex}}window.addEventListener('load',renderMath);
function layoutLabels(){const labels=[...board.querySelectorAll('[data-label]')],used=[],segments=[...board.querySelectorAll('line')].map(e=>['x1','y1','x2','y2'].map(k=>+e.getAttribute(k)));for(const p of board.querySelectorAll('[data-ray]')){const n=p.getAttribute('d').match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)?.map(Number);if(n?.length===6)segments.push(n.slice(0,4),n.slice(2,6))}const intersects=(b,l)=>{const [x,y,X,Y]=l;let lo=0,hi=1;for(const [p,q] of [[-(X-x),x-b.x],[X-x,b.x+b.width-x],[-(Y-y),y-b.y],[Y-y,b.y+b.height-y]]){if(!p){if(q<0)return false;continue}const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return false}return true};for(const e of labels){const x=+e.getAttribute('x'),y=+e.getAttribute('y');let placed=false;for(const d of [0,18,36,54,72,90,108,126]){for(const [dx,dy] of [[0,d],[0,-d],[d,0],[-d,0],[d,d],[-d,-d]]){e.setAttribute('x',x+dx);e.setAttribute('y',y+dy);const a=e.getBBox(),b={x:a.x-4,y:a.y-4,width:a.width+8,height:a.height+8};if(b.x<8||b.y<8||b.x+b.width>952||b.y+b.height>492||used.some(u=>b.x<u.x+u.width&&b.x+b.width>u.x&&b.y<u.y+u.height&&b.y+b.height>u.y)||segments.some(l=>intersects(b,l)))continue;used.push(b);placed=true;break}if(placed)break}if(!placed){e.setAttribute('visibility','hidden')}else if(Math.hypot(+e.getAttribute('x')-x,+e.getAttribute('y')-y)>30){line(x,y,+e.getAttribute('x'),+e.getAttribute('y')-8,muted,.55,true)}board.append(e)}}
function pos(e){const p=board.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(board.getScreenCTM().inverse())}board.onpointerdown=e=>{if(mode==='vision')return;if(playing)stopAnimation();const p=pos(e),q=states[mode],{X,Y}=transform;if(Math.abs(p.x-X(q.s))<18&&Math.abs(p.y-Y(q.y))<18)drag='y';else if(Math.abs(p.x-X(q.s))<18&&p.y>=Y(q.y)-10&&p.y<=240)drag='s';else if(q.type!=='plane'&&Math.abs(p.y-230)<18&&(Math.abs(p.x-X(q.f))<18||(mode==='lens'&&Math.abs(p.x-X(-q.f))<18)||(mode==='mirror'&&Math.abs(p.x-X(2*q.f))<18)))drag='f';if(drag){board.setPointerCapture(e.pointerId);drag={key:drag,scale:transform.scale,factor:drag==='f'&&mode==='mirror'&&Math.abs(p.x-X(2*q.f))<18?2:1}}};board.onpointermove=e=>{if(!drag)return;const p=pos(e),q=states[mode],k=drag.key,v=k==='y'?(230-p.y)/drag.scale:(p.x-480)/drag.scale;q[k]=k==='s'?Math.min(-1,Math.round(v)):k==='y'?Math.max(1,Math.round(v)):Math.sign(q.f)*Math.max(1,Math.round(Math.abs(v)/drag.factor));$(k).value=String(q[k]);$(k).setCustomValidity('');$(k).style.borderColor='';if(k==='f'&&q.given==='other')$('other').value=Number((mode==='lens'?100/q.f:2*q.f).toPrecision(10));else updateDerived();render()};board.onpointerup=board.onpointercancel=()=>{if(drag){drag=null;sync()}};board.ondblclick=e=>{if(mode==='vision')return;const p=pos(e),q=states[mode],{X,Y}=transform;const k=Math.abs(p.x-X(q.s))<22?(Math.abs(p.y-Y(q.y))<22?'y':'s'):'f';if(!$(k+'l').hidden){const target=k==='f'&&q.given==='other'?'other':k;$(target).focus();$(target).select()}};
document.querySelectorAll('[data-language]').forEach(b=>b.onclick=()=>setLanguage(b.dataset.language));applyLanguage();sync();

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
   const step=mode==='vision'?(q.correct?'Amb correcció':'Sense correcció'):['Objecte i sistema òptic','Raig paral·lel a OX','Raig pel centre o vèrtex','Tercer raig i imatge'][stage];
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

