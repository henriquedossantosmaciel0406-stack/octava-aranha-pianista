'use strict';
// Mix the piano into one mono buffer, independently of the animation frame rate.
function renderMidi(groups,rate=22050){
  const start=groups.find(g=>g.notas.length).at;
  const finish=Math.max(0,groups.at(-1).at+groups.at(-1).beats/2-start);
  if(finish>600)throw Error('O modo Rush E aceita até dez minutos de música.');
  const pcm=new Float32Array(Math.ceil((finish+1)*rate)), cache=new Map();
  for(const group of groups){
    const offset=Math.round((group.at-start)*rate);
    for(const n of group.notas){
      const key=n.hz;let sample=cache.get(key);
      if(!sample){
        sample=new Float32Array(Math.ceil(1.6*rate));
        const w=2*Math.PI*key/rate;
        for(let i=0;i<sample.length;i++){const t=i/rate;
          sample[i]=Math.min(1,t/.003)*Math.exp(-3.8*t)*(Math.sin(w*i)+
          (key*2<rate/2?.32*Math.sin(2*w*i)*Math.exp(-4*t):0)+
          (key*3<rate/2?.12*Math.sin(3*w*i)*Math.exp(-6*t):0));
        }cache.set(key,sample);
      }
      const release=Math.round(.055*rate),hold=Math.min(sample.length-release,Math.round(Math.max(.035,n.dur/2)*rate));
      const length=Math.min(hold+release,pcm.length-offset),gain=.11*n.velocity/127;
      for(let i=0;i<length;i++)pcm[offset+i]+=sample[i]*gain*(i<hold?1:(length-i)/release);
    }
  }
  for(let i=0;i<pcm.length;i++)pcm[i]=Math.tanh(pcm[i]);
  return {pcm,rate,start};
}
self.onmessage=({data})=>{try{const result=renderMidi(data);self.postMessage(result,[result.pcm.buffer])}catch(err){self.postMessage({error:err.message})}};