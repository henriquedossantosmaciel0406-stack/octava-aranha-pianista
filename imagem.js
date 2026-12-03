'use strict';
// Reconhece cabeças preenchidas nas posições diatônicas de uma pauta impressa.
function detectarNotas(pixels,w,h,clave) {
  const gray=new Uint8Array(w*h), hist=new Uint32Array(256);
  for(let i=0;i<gray.length;i++){gray[i]=(pixels[i*4]*.299+pixels[i*4+1]*.587+pixels[i*4+2]*.114)|0;hist[gray[i]]++}
  let total=0;for(let i=0;i<256;i++)total+=hist[i]*i;
  let weight=0,sum=0,best=-1,threshold=128;
  for(let i=0;i<255;i++){weight+=hist[i];sum+=i*hist[i];if(!weight||weight===gray.length)continue;
    const delta=sum/weight-(total-sum)/(gray.length-weight),v=weight*(gray.length-weight)*delta*delta;
    if(v>best){best=v;threshold=i}}
  // Estima a inclinação pela projeção horizontal de colunas amostradas.
  let slope=0,quality=-1,rows;
  for(let a=-24;a<=24;a++){const s=a*.0025,r=new Uint16Array(h);
    for(let x=0;x<w;x+=4){const shift=Math.round((x-w/2)*s);for(let y=Math.max(0,shift);y<Math.min(h,h+shift);y++)if(gray[y*w+x]<=threshold)r[y-shift]++}
    let q=0;for(const n of r)q+=n**4;
    if(q>quality){quality=q;slope=s;rows=r}}
  const peaks=[],limit=Math.max(8,Math.max(...rows)*.36);
  for(let y=0;y<h;y++)if(rows[y]>=limit){let p=y;while(y+1<h&&rows[y+1]>=limit){y++;if(rows[y]>rows[p])p=y}peaks.push(p)}
  const staves=[];
  for(let j=0;j+4<peaks.length;j++){const five=peaks.slice(j,j+5),d=(five[4]-five[0])/4;
    if(d>=5&&five.every((y,k)=>Math.abs(y-five[0]-k*d)<=Math.max(1.5,d*.17))){staves.push({top:five[0],d});j+=4}}
  if(!staves.length)throw Error('Não encontrei cinco linhas regulares. Recorte uma pauta, fotografe de frente e tente de novo.');
  const nomes=['C','D','E','F','G','A','B'],resultado=[];
  for(const {top,d} of staves){
    const ink=(x,y)=>{x=Math.round(x);y=Math.round(y+(x-w/2)*slope);return x>=0&&x<w&&y>=0&&y<h&&gray[y*w+x]<=threshold?1:0};
    let start=0;while(start<w&&[0,1,2,3,4].filter(k=>ink(start,top+k*d)).length<3)start++;
    const candidates=[];
    for(let pos=-3;pos<=12;pos++){const cy=top+4*d-pos*d/2;
      for(let x=Math.ceil(start+2*d);x<w-d;x+=Math.max(1,Math.floor(d/7))){
        let fill=0,empty=0;
        for(const dx of [-.35,-.16,0,.16,.35])for(const dy of [-.23,.23])fill+=ink(x+dx*d,cy+(dy-dx*.25)*d);
        if(fill<9)continue;
        for(const dx of [-.82,.82])for(const dy of [-.24,.24])empty+=1-ink(x+dx*d,cy+dy*d);
        for(const dx of [-.2,.2])for(const dy of [-.68,.68])empty+=1-ink(x+dx*d,cy+dy*d);
        if(empty>=6)candidates.push({x,pos,score:fill+empty});
      }}
    const picked=[];for(const c of candidates.sort((a,b)=>b.score-a.score))if(!picked.some(p=>Math.abs(p.x-c.x)<d*.9))picked.push(c);
    for(const c of picked.sort((a,b)=>a.x-b.x)){const n=(clave==='fa'?18:30)+c.pos;resultado.push(nomes[n%7]+Math.floor(n/7))}
  }
  if(!resultado.length)throw Error('A pauta apareceu, mas as notas ficaram ilegíveis. Tente uma imagem mais nítida.');
  return resultado;
}
async function lerImagem(file,clave){
  const url=URL.createObjectURL(file),img=new Image();
  try{img.src=url;await img.decode();const scale=Math.min(1,1800/img.width,2400/img.height);
    const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(img.width*scale));cv.height=Math.max(1,Math.round(img.height*scale));
    const c=cv.getContext('2d');c.fillStyle='white';c.fillRect(0,0,cv.width,cv.height);c.drawImage(img,0,0,cv.width,cv.height);
    return detectarNotas(c.getImageData(0,0,cv.width,cv.height).data,cv.width,cv.height,clave);
  }finally{URL.revokeObjectURL(url)}
}
function notasRevisadas(texto){
  const tokens=texto.trim().toUpperCase().split(/\s+/),letters='CDEFGAB',semi=[0,2,4,5,7,9,11];
  const eventos=tokens.map(token=>{const m=/^([A-G])([#B]?)([0-8])(?:\/(0\.25|0\.5|1|1\.5|2|3|4))?$/.exec(token);
    if(!m)throw Error('Confira a nota “'+token+'”. Exemplos: C4, F#4, D4/2.');
    const i=letters.indexOf(m[1]),hz=440*2**((12*(+m[3]+1)+semi[i]+(m[2]==='#'?1:m[2]==='B'?-1:0)-69)/12),beats=Number(m[4]||1);
    return {beats,notas:[{i:i===0&&+m[3]>=5?7:i,hz,dur:beats,nome:token.split('/')[0]}]}});
  return {eventos,andamento:108,total:eventos.length};
}
