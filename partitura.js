'use strict';
function lerPartitura(texto) {
  const xml = new DOMParser().parseFromString(texto, 'application/xml');
  if (xml.querySelector('parsererror') || xml.documentElement.localName !== 'score-partwise')
    throw Error('Escolha uma partitura MusicXML no formato partwise (.musicxml ou .xml).');
  const compassos = [], nomes = ['Dó','Ré','Mi','Fá','Sol','Lá','Si'];
  const passos = ['C','D','E','F','G','A','B'], tons = [0,2,4,5,7,9,11];
  let andamento = Number(xml.querySelector('sound[tempo]')?.getAttribute('tempo')) || 108;
  for (const parte of xml.documentElement.children) {
    if (parte.localName !== 'part') continue;
    let div = 1;
    [...parte.children].filter(e=>e.localName==='measure').forEach((m,k)=>{
      const comp = compassos[k] ??= {duracao:0, notas:[]};
      let t=0, anterior=0;
      for(const el of m.children) {
        const tipo=el.localName;
        if(tipo==='attributes' && el.querySelector('divisions')) {
          div=Number(el.querySelector('divisions').textContent);
          if(!(div>0)) throw Error('Divisão de tempo inválida na partitura.');
        }
        const dur=Number(el.querySelector('duration')?.textContent || 0)/div;
        if(!Number.isFinite(dur)||dur<0) throw Error('Duração inválida na partitura.');
        if(tipo==='backup') t=Math.max(0,t-dur);
        if(tipo==='forward') t+=dur;
        if(tipo==='note' && dur>0) {
          const acorde=!!el.querySelector('chord'), inicio=acorde?anterior:t;
          const pitch=el.querySelector('pitch');
          if(pitch) {
            const i=passos.indexOf(pitch.querySelector('step')?.textContent);
            const oit=Number(pitch.querySelector('octave')?.textContent), alt=Number(pitch.querySelector('alter')?.textContent||0);
            if(i<0 || !Number.isFinite(oit+alt)) throw Error('A partitura contém uma altura inválida.');
            const midi=12*(oit+1)+tons[i]+alt;
            comp.notas.push({inicio,dur,i:i===0&&oit>=5?7:i,hz:440*2**((midi-69)/12),nome:nomes[i]+(alt===1?'♯':alt===-1?'♭':'')+oit});
          }
          anterior=inicio;if(!acorde)t+=dur;
          comp.duracao=Math.max(comp.duracao,inicio+dur);
        }
        comp.duracao=Math.max(comp.duracao,t);
      }
    });
  }
  let offset=0,total=0;const grupos=new Map([[0,[]]]);
  for(const m of compassos){for(const n of m.notas){const pos=Math.round((offset+n.inicio)*1e6)/1e6;if(!grupos.has(pos))grupos.set(pos,[]);grupos.get(pos).push(n);total++}offset+=m.duracao}
  if(!total)throw Error('O arquivo não contém notas com altura e duração.');
  const entradas=[...grupos].sort((a,b)=>a[0]-b[0]);
  return {andamento,total,eventos:entradas.map(([pos,notas],i)=>({notas,beats:(entradas[i+1]?.[0]??offset)-pos}))};
}
