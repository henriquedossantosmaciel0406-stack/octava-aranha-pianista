'use strict';
// Standard MIDI files with beat-based timing. Keep tempo changes across tracks.
function lerMidi(buffer){
  const view=new DataView(buffer), bytes=new Uint8Array(buffer);
  let p=0,end=bytes.length;
  function byte(){if(p>=end)throw Error('Arquivo MIDI incompleto.');return bytes[p++]}
  function number(n){let v=0;while(n--)v=v*256+byte();return v}
  function tag(){return String.fromCharCode(byte(),byte(),byte(),byte())}
  function variable(){let n=0;for(let k=0;k<4;k++){const b=byte();n=n*128+(b&127);if(b<128)return n}throw Error('Tempo MIDI inválido.')}
  if(tag()!=='MThd')throw Error('Escolha um MIDI padrão (.mid ou .midi).');
  const header=number(4),format=number(2),tracks=number(2),division=number(2);
  if(header<6||format>1||!division||(division&32768))throw Error('Escolha um MIDI tipo 0 ou 1 com tempo musical.');
  p=8+header;
  const tempos=[{tick:0,us:500000}],notes=[];
  for(let t=0;t<tracks;t++){
    end=bytes.length;if(tag()!=='MTrk')throw Error('Trilha MIDI inválida.');
    const len=number(4);end=p+len;if(end>bytes.length)throw Error('Trilha MIDI incompleta.');
    let tick=0,running=0;const active=new Map();
    while(p<end){
      tick+=variable();let s=byte();
      if(s<128){if(!running)throw Error('Evento MIDI inválido.');s=running;p--}
      if(s===255){running=0;const type=byte(),n=variable();if(type===81&&n===3){const us=number(3);if(us)tempos.push({tick,us})}else p+=n}
      else if(s===240||s===247){running=0;const size=variable();p+=size}
      else if(s<240){running=s;const kind=s>>4,ch=s&15,key=byte(),velocity=kind===12||kind===13?0:byte();
        if(ch!==9&&(kind===8||kind===9)){const id=ch*128+key,old=active.get(id);
          if(old){old.end=tick;active.delete(id)}
          if(kind===9&&velocity){const n={tick,end:tick+division/4,key,velocity};notes.push(n);active.set(id,n);if(notes.length>400000)throw Error('O arquivo ultrapassa 400 mil notas.')}
        }
      }else throw Error('Evento MIDI incompatível.');
      if(p>end)throw Error('Evento MIDI incompleto.');
    }
    for(const n of active.values())n.end=Math.max(n.end,tick);
  }
  if(!notes.length)throw Error('Nenhuma nota melódica no arquivo.');
  tempos.sort((a,b)=>a.tick-b.tick);let last=tempos[0];last.sec=0;
  for(const t of tempos){t.sec=last.sec+(t.tick-last.tick)*last.us/1e6/division;last=t}
  function seconds(tick){let lo=0,hi=tempos.length;while(lo+1<hi){const m=(lo+hi)>>1;if(tempos[m].tick<=tick)lo=m;else hi=m}const t=tempos[lo];return t.sec+(tick-t.tick)*t.us/1e6/division}
  notes.sort((a,b)=>a.tick-b.tick||b.velocity-a.velocity);
  let previous=-1,groups=[],finish=0;
  for(const n of notes){const at=seconds(n.tick),off=seconds(n.end);finish=Math.max(finish,off);
    if(n.tick!==previous){groups.push({at,notas:[]});previous=n.tick}
    const pc=n.key%12,leg=[0,0,1,1,2,3,3,4,4,5,5,6][pc];
    groups.at(-1).notas.push({i:pc===0&&n.key>=72?7:leg,hz:440*2**((n.key-69)/12),dur:Math.max(.025,off-at)*2,nome:['Dó','Dó♯','Ré','Ré♯','Mi','Fá','Fá♯','Sol','Sol♯','Lá','Lá♯','Si'][pc],velocity:n.velocity});
  }
  if(groups[0].at>0)groups.unshift({at:0,notas:[]});
  groups.forEach((g,i)=>g.beats=((groups[i+1]?.at??finish)-g.at)*2);
  return {midi:true,eventos:groups,total:notes.length,andamento:120};
}