'use strict';
const $=s=>document.querySelector(s), canvas=$('canvas'), ctx=canvas.getContext('2d');
const notes=['Dó','Ré','Mi','Fá','Sol','Lá','Si','Dó ↑'], letters='asdfghjk',freq=[261.63,293.66,329.63,349.23,392,440,493.88,523.25];
const songs=[['Ode à Alegria','3345543211233.22:3345543211221.11:'],['Brilha, Brilha, Estrelinha','1155665:4433221:5544332:5544332:1155665:4433221:'],['Frère Jacques','12311231345:345:5/6/5/4/315/6/5/4/31151:151:']];
songs.push(['Jingle Bells · refrão','333:333:3512/3:4444/4333/322325:'],['Mary Had a Little Lamb','3212333:222:355:3212333322321:'],['Hot Cross Buns','3:2:1:3:2:1:1/1/1/1/2/2/2/2/3:2:1:'],['London Bridge','5.6/54343:234:345:5.6/54343:2:5:31:'],['Remar, remar · Row Your Boat','1.1/1.2/3:3.2/3.4/5:8/8/8/5/5/5/3/3/3/1/1/1/5.4/3.2/1:']);
const score=s=>Array.from(s.matchAll(/([1-8])([.:/]?)/g),m=>[+m[1]-1,({'.':1.5,':':2,'/':0.5})[m[2]]||1]);
let chosen=0,step=0,running=false,timer,ac;
const pulses=Array(8).fill(-10000),pads=[],songButtons=[];
function activateAudio(){ac??=new AudioContext();if(ac.state==='suspended')return ac.resume();return Promise.resolve()}
function strike(i,d=.35,hz=freq[i]){pulses[i]=performance.now();const now=ac.currentTime;[1,2,3,4].forEach((h,j)=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=hz*h;g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime([.22,.075,.034,.014][j],now+.008);g.gain.exponentialRampToValueAtTime(.0001,now+Math.min(1.8,d+.4)/(1+j*.3));o.connect(g).connect(ac.destination);o.start();o.stop(now+2)});}
function stop(){stopRendered();if(typeof ac!=='undefined'&&ac)for(const o of voices)o.stop();$('#stagePlay').textContent='Tocar';clearTimeout(timer);running=false;$('#play').textContent='▶   Tocar música';$('#status').textContent='Em repouso'}
let imported=null, fileRequest=0;
function eventos(){return chosen===-1?imported.eventos:score(songs[chosen][1]).map(([i,beats])=>({beats,notas:[{i,dur:beats,nome:notes[i]}]}))}
let deadline=0,voices=new Set(),rendered=null,source=null,work=null,offset=0,origin=0,speed=1,firstBeat=0;
function midiStrike(n,beat){
  pulses[n.i]=performance.now();
  if(voices.size>=48)return;
  const osc=ac.createOscillator(),gain=ac.createGain(),now=ac.currentTime;
  const length=Math.min(1.5,Math.max(.045,n.dur*beat));
  osc.type='triangle';osc.frequency.value=n.hz;gain.gain.setValueAtTime(.0001,now);
  gain.gain.exponentialRampToValueAtTime(.035*n.velocity/127+.001,now+.005);
  gain.gain.exponentialRampToValueAtTime(.0001,now+length+.04);
  osc.connect(gain).connect(ac.destination);voices.add(osc);
  osc.onended=()=>{voices.delete(osc);osc.disconnect();gain.disconnect()};
  osc.start();osc.stop(now+length+.05);
}
function next(){
  const seq=eventos();
  if(step>=seq.length){stop();return}
  const ev=seq[step++], beat=60/Number($('#tempo').value);
  if(chosen===-1&&imported.midi)ev.notas.forEach(n=>midiStrike(n,beat));
  else ev.notas.forEach(n=>strike(n.i,n.dur*beat,n.hz));
  $('#progress').value=step/seq.length;
  $('#status').textContent=ev.notas.length?'Tocando · '+ev.notas.slice(0,8).map(n=>n.nome).join(' + '):'Pausa';
  deadline+=ev.beats*beat*1000;timer=setTimeout(next,Math.max(0,deadline-performance.now()));
}
songs.forEach(([name],i)=>{let b=document.createElement('button');b.className='song';b.innerHTML='<span>♫</span>'+name;b.onclick=()=>{stop();chosen=i;step=0;$('#progress').value=0;songButtons.forEach((v,j)=>{v.classList.toggle('active',j===i);v.setAttribute('aria-pressed',j===i)})};$('.songs').append(b);songButtons.push(b)});songButtons[0].click();
$('#play').onclick=async()=>{if(running){stop();$('#play').textContent='▶   Continuar';return}const audioReady=activateAudio();showStage();try{await audioReady}catch(err){closeStage();$('#info').textContent='Toque novamente para ativar o áudio.';return}if(chosen===-1&&rendered){playRendered();return}if(step>=eventos().length)step=0;deadline=performance.now();running=true;$('#stagePlay').textContent='Pausar';$('#play').textContent='Ⅱ   Pausar';next()};
$('#tempo').oninput=e=>{if(source){offset+=(ac.currentTime-origin)*speed;origin=ac.currentTime;speed=+e.target.value/120;source.playbackRate.value=speed}$('#bpm').textContent=e.target.value+' BPM'};
async function manual(i){await activateAudio();strike(i)}
notes.forEach((n,i)=>{let b=document.createElement('button');b.className='pad';b.innerHTML=n+'<small>'+letters[i].toUpperCase()+'</small>';b.onclick=()=>manual(i);$('.pads').append(b);pads.push(b)});
document.addEventListener('keydown',e=>{if(e.target.matches("input,select,textarea"))return;const i=letters.indexOf(e.key.toLowerCase());if(e.key.length===1&&i>=0&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)manual(i)});
// World axes are keyboard width, height and distance toward the player.
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),unit=a=>mul(a,1/(Math.hypot(...a)||1));
const ivory=[226,231,214],dark=[44,54,52],lime=[172,242,88],steel=[131,166,165],shell=[59,162,155],gold=[238,174,99];
let faces=[],yaw,scale,w,h;
function project([x,y,z]){const X=x*Math.cos(yaw)+z*Math.sin(yaw),Z=z*Math.cos(yaw)-x*Math.sin(yaw);return [w*.5+X*scale,h*.54+(.50*Z-.866*(y-1))*scale,.866*Z+.5*y]}
function face(points,c){const v=points.map(project),normal=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));const k=.70+.32*Math.abs(dot(normal,[-.38,.84,.39]));faces.push([v.reduce((s,p)=>s+p[2],0)/v.length,v,'rgb('+c.map(n=>Math.min(255,n*k)|0).join(',')+')'])}
function rings(rs,c){for(let j=1;j<rs.length;j++)rs[j].forEach((p,i)=>{const n=(i+1)%rs[j].length;face([rs[j-1][i],rs[j-1][n],rs[j][n],p],c)});face(rs[0],c);face(rs.at(-1),c)}
function oval(pos,size,c){let rs=[];for(let a of [-1.5,-.9,-.36,.22,.78,1.5])rs.push(Array.from({length:14},(_,j)=>{let t=j*Math.PI/7;return add(pos,[Math.cos(t)*Math.cos(a)*size[0],Math.sin(a)*size[1],Math.sin(t)*Math.cos(a)*size[2]])}));rings(rs,c)}
function rod(a,b,r,s,c){const dir=unit(sub(b,a)),u=unit(cross(dir,Math.abs(dir[1])>.9?[1,0,0]:[0,1,0])),v=cross(dir,u);rings([a,b].map((p,k)=>Array.from({length:8},(_,i)=>add(p,mul(add(mul(u,Math.cos(i*Math.PI/4)),mul(v,Math.sin(i*Math.PI/4))),k?s:r)))),c)}
function box(x,y,z,a,b,d,c){rings([y-b/2,y+b/2].map(Y=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*a/2,Y,z+j*d/2])),c)}
function line(a,b){const p=project(a),q=project(b);ctx.beginPath();ctx.moveTo(...p.slice(0,2));ctx.lineTo(...q.slice(0,2));ctx.stroke()}
let last='',raf;
function draw(now){const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio,2);w=rect.width;h=rect.height;
let press=pulses.map(t=>Math.max(0,1-(now-t)/230));let key=[w,h,$('#angle').value,...press].join();
if(last!==key&&w&&h){last=key;if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);yaw=Number($('#angle').value)*Math.PI/180;scale=Math.min(w/10.4,h/5.9);ctx.strokeStyle='#819a811a';for(let i=-16;i<=16;i++){line([i,-.54,-16],[i,-.54,16]);line([-16,-.54,i],[16,-.54,i])}
const shadow=project([0,-.51,-.67]);ctx.save();ctx.translate(shadow[0],shadow[1]);ctx.scale(scale*2.9,scale*.92);const haze=ctx.createRadialGradient(0,0,0,0,0,1);haze.addColorStop(0,"#0009");haze.addColorStop(1,"#0000");ctx.fillStyle=haze;ctx.fillRect(-1,-1,2,2);ctx.restore();faces=[];box(0,-.23,1.1,8.48,.5,2.9,dark);box(0,-.12,2.555,8.38,.055,.04,lime);
press.forEach((v,i)=>{box(i-3.5,.11-v*.095,1.3,.964,.25,2.38,v?lime:ivory);pads[i].classList.toggle('on',v>0)});[0,1,3,4,5].forEach(i=>box(i-3,.31,.79,.50,.29,1.37,[35,41,38]));
for(let i=0;i<8;i++){const x=i-3.5,s=Math.sign(x),n=Math.abs(x),v=press[i];const a=[s*.64,1.39,-1.44+n*.23],b=[s*(.98+n*.83),2.55-n*.12,-1.61+n*.47],c=[x,1.03+n*.085-v*.1,.88+n*.24],tip=[x,.49-v*.33,1.65+n*.12];rod(a,b,.14,.125,steel);rod(add(a,mul(sub(b,a),.18)),add(a,mul(sub(b,a),.80)),.19,.15,shell);rod(b,c,.14,.10,steel);rod(add(b,mul(sub(c,b),.12)),add(b,mul(sub(c,b),.71)),.174,.125,shell);rod(c,tip,.088,.055,dark);oval(b,[.19,.18,.18],dark);oval(add(b,[0,.07,.075]),[.12,.115,.12],gold);oval(c,[.124,.14,.12],dark);oval(tip,[.12,.07,.12],lime)}
oval([0,1.65,-1.65],[.98,.68,1.18],dark);oval([0,1.89,-1.76],[.98,.57,1.13],shell);for(let side of [-1,1]){
  oval([side*.44,2.17,-1.79],[.49,.32,.94],shell);
  rod([side*.35,2.45,-2.14],[side*.48,2.44,-1.69],.05,.063,gold);
  rod([side*.47,2.435,-1.59],[side*.43,2.41,-1.32],.04,.03,lime);
  rod([side*.34,1.23,-.05],[side*.48,1.01,.29],.095,.048,gold);
}oval([0,2.37,-1.75],[.16,.09,.67],dark);oval([0,2.445,-1.68],[.075,.04,.46],lime);oval([0,1.52,-.48],[.75,.54,.67],shell);oval([0,1.53,.05],[.65,.30,.22],dark);for(let s of [-1,1]){oval([s*.32,1.58,.23],[.127,.114,.078],lime);oval([s*.54,1.57,.142],[.062,.067,.055],lime)}
faces.sort((a,b)=>a[0]-b[0]);for(const [,ps,color] of faces){ctx.beginPath();ctx.moveTo(ps[0][0],ps[0][1]);for(const p of ps.slice(1))ctx.lineTo(p[0],p[1]);ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=.56;ctx.stroke()}}
raf=requestAnimationFrame(draw)}raf=requestAnimationFrame(draw);

function installScore(dados,name){
    stop();rendered=null;offset=0;imported=dados;
    let b=songButtons[songs.length];
    if(!b){b=document.createElement('button');b.className='song';$('.songs').append(b);songButtons.push(b)}
    b.textContent='♫ '+name;
    b.onclick=()=>{stop();offset=0;chosen=-1;step=0;$('#progress').value=0;songButtons.forEach(v=>{v.classList.toggle('active',v===b);v.setAttribute('aria-pressed',v===b)});$('#tempo').value=imported.andamento;$('#tempo').oninput({target:$('#tempo')})};
    b.click();$('#info').textContent=dados.total+' notas lidas. Aperte Tocar música.';
 }
const stage=$('.stage');
function showStage(){if(stage.classList.contains('showtime'))return;stage.classList.add('showtime');document.body.style.overflow='hidden';stage.requestFullscreen?.().catch(()=>{});}
function closeStage(){stage.classList.remove('showtime');document.body.style.overflow='';if(document.fullscreenElement===stage)document.exitFullscreen().catch(()=>{});}
$('#exitStage').onclick=()=>{stop();closeStage()};
$('#stagePlay').onclick=()=>$('#play').click();
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement){stop();closeStage()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&stage.classList.contains('showtime')){stop();closeStage()}});
let drag=null;
canvas.onpointerdown=e=>{if(!stage.classList.contains('showtime'))return;drag=[e.clientX,Number($('#angle').value)];canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(drag)$('#angle').value=drag[1]+(e.clientX-drag[0])*100/w};
canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
let previewUrl='',currentFile;
async function readFile(file){
 const req=++fileRequest;$('#review').hidden=true;
 if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=''}
 try{
   if(file.size>16*1024*1024)throw Error('Escolha um arquivo de até 16 MB.');
   if(/image\//.test(file.type)||/\.(png|webp|jpe?g)$/i.test(file.name)){
     $('#info').textContent='Lendo a pauta…';
     previewUrl=URL.createObjectURL(file);$('#pic').src=previewUrl;
     const leitura=await lerImagem(file,$('#clave').value);if(req!==fileRequest)return;
     $('#transcricao').value=leitura.join(' ');$('#review').hidden=false;
     $('#info').textContent=leitura.length+' notas estimadas. Confira alturas e ritmo antes de tocar.';
   }else if(/rush[\s_+-]*e/i.test(file.name)&&/\.midi?$/i.test(file.name)){await prepareRush(file)}else{const dados=/\.midi?$/i.test(file.name)?lerMidi(await file.arrayBuffer()):lerPartitura(await file.text());if(req===fileRequest)installScore(dados,file.name)}
 }catch(err){if(req===fileRequest)$('#info').textContent=err.message}
}
$('#arquivo').onchange=e=>{if(e.target.files[0]){currentFile=e.target.files[0];readFile(currentFile);e.target.value=''}};
$('#clave').onchange=()=>{if(currentFile&&/\.(png|webp|jpe?g)$/i.test(currentFile.name))readFile(currentFile)};
$('#useImage').onclick=()=>{try{installScore(notasRevisadas($('#transcricao').value),currentFile.name);$('#play').click()}catch(err){$('#info').textContent=err.message}};

$('#rush').onclick=()=>{if(chosen===-1&&imported?.midi&&currentFile===rushSource){$('#play').click();return}$('#info').textContent='Escolha o seu MIDI de Rush E Impossible. O arquivo fica neste dispositivo.';$('#rushFile').click()};
let rushSource=null;
function stopRendered(){
  if(!source)return;
  offset+=(ac.currentTime-origin)*speed;
  source.onended=null;source.stop();source.disconnect();source=null;
}
function playRendered(){
  if(offset>=rendered.duration-.01)offset=0;
  if(!offset)step=0;
  source=ac.createBufferSource();source.buffer=rendered;speed=Number($('#tempo').value)/120;
  source.playbackRate.value=speed;source.connect(ac.destination);origin=ac.currentTime;
  source.onended=()=>{source.disconnect();source=null;stop();offset=0;step=0;$('#progress').value=1};
  source.start(0,offset);running=true;$('#stagePlay').textContent='Pausar';$('#play').textContent='Ⅱ   Pausar';
  function tick(){
    if(!source)return;
    const time=offset+(ac.currentTime-origin)*speed,now=performance.now();
    while(step<imported.eventos.length&&imported.eventos[step].at<=time+firstBeat+.008){
      const group=imported.eventos[step++];
      for(const note of group.notas)pulses[note.i]=now;
      if(group.notas.length)$('#status').textContent='Tocando · '+group.notas[0].nome;
    }
    $('#progress').value=Math.min(1,time/rendered.duration);timer=setTimeout(tick,24);
  }tick();
}
function prepareRush(file){
  const request=++fileRequest;stop();$('#review').hidden=true;
  if(work){work.terminate();work=null}
  $('#rush').textContent='Preparando Rush E…';$('#info').textContent='Preparando o piano para os acordes rápidos…';
  return file.arrayBuffer().then(bytes=>{
    if(request!==fileRequest)return;
    const score=lerMidi(bytes);work=new Worker('render-midi.js');
    work.onerror=()=>{work.terminate();work=null;if(request===fileRequest)$('#info').textContent='Falha ao preparar o áudio. Selecione o arquivo novamente.'};
    work.onmessage=({data})=>{
      work.terminate();work=null;if(request!==fileRequest)return;
      try{
        if(data.error)throw Error(data.error);
        ac??=new AudioContext();const buffer=ac.createBuffer(1,data.pcm.length,data.rate);buffer.copyToChannel(data.pcm,0);
        installScore(score,file.name);rendered=buffer;firstBeat=data.start;rushSource=file;
        $('#rush').textContent='▶ Tocar Rush E';$('#info').textContent=score.total+' notas prontas. Toque em Tocar Rush E.';
        $('#rush').focus();
      }catch(err){$('#info').textContent=err.message}
    };
    work.postMessage(score.eventos);
  }).catch(err=>{if(request===fileRequest)$('#info').textContent=err.message});
}
$('#rushFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;currentFile=f;await prepareRush(f);e.target.value=''};
