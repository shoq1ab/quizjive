// QR Model 2, low error correction, one block. Version 3 fits the player link and version 4 fits the longer host link.
const versions=[{limit:53,dataWords:55,parityWords:15,size:29},{limit:78,dataWords:80,parityWords:20,size:33},{limit:106,dataWords:108,parityWords:26,size:37}];
export function qrSvg(url) {
  const bytes = new TextEncoder().encode(url);
  const version = versions.find(v=>bytes.length<=v.limit);
  if (!version) throw Error('The link is too long for this QR code.');
  const {dataWords,parityWords,size} = version;
  const bits = [];
  function append(value, width) {
    for (let i=width-1;i>=0;i--) bits.push((value>>i)&1);
  }
  append(4,4); append(bytes.length,8);
  for (const byte of bytes) append(byte,8);
  append(0,4);
  const data=[];
  for(let i=0;i<bits.length;i+=8) data.push(bits.slice(i,i+8).reduce((a,b)=>2*a+b,0));
  for(let i=0;data.length<dataWords;i++) data.push(i%2 ? 17 : 236);
  function multiply(a,b) {
    let c=0;
    while(b) {
      if(b&1) c^=a;
      a=(a<<1)^((a&128)?285:0);
      b>>=1;
    }
    return c;
  }
  let generator=[1], root=1;
  for(let i=0;i<parityWords;i++) {
    const next=Array(generator.length+1).fill(0);
    generator.forEach((v,j)=>{next[j]^=v;next[j+1]^=multiply(v,root);});
    generator=next; root=multiply(root,2);
  }
  const parity=[...data,...Array(parityWords).fill(0)];
  for(let i=0;i<dataWords;i++) {
    const lead=parity[i];
    generator.forEach((v,j)=>parity[i+j]^=multiply(v,lead));
  }
  const code=[...data,...parity.slice(dataWords)];
  const m=Array.from({length:size},()=>Array(size).fill(null));
  const set=(x,y,v)=>{if(x>=0&&x<size&&y>=0&&y<size)m[y][x]=Number(v);};
  for(const [cx,cy] of [[3,3],[size-4,3],[3,size-4],[size-7,size-7]]) {
    const alignment=cx===size-7;
    const radius=alignment?2:4;
    for(let dy=-radius;dy<=radius;dy++) for(let dx=-radius;dx<=radius;dx++) {
      const d=Math.max(Math.abs(dx),Math.abs(dy));
      set(cx+dx,cy+dy,alignment?d!==1:d!==2&&d!==4);
    }
  }
  for(let i=8;i<size-8;i++){set(i,6,i%2===0);set(6,i,i%2===0);}
  const format=0x77c4; // L correction, mask 0
  const bit=i=>(format>>i)&1;
  for(let i=0;i<=5;i++)set(8,i,bit(i));
  set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));
  for(let i=9;i<15;i++)set(14-i,8,bit(i));
  for(let i=0;i<8;i++)set(size-1-i,8,bit(i));
  for(let i=8;i<15;i++)set(8,size-15+i,bit(i));
  set(8,size-8,1);
  let offset=0, up=true;
  for(let right=size-1;right>=1;right-=2) {
    if(right===6)right=5;
    for(let i=0;i<size;i++)for(let dx=0;dx<2;dx++) {
      const x=right-dx,y=up?size-1-i:i;
      if(m[y][x]!==null)continue;
      m[y][x]=((code[offset>>3]>>(7-offset%8))&1)^Number((x+y)%2===0);
      offset++;
    }
    up=!up;
  }
  const path=m.map((row,y)=>row.map((v,x)=>v?'M'+(x+4)+' '+(y+4)+'h1v1h-1z':'').join('')).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+(size+8)+' '+(size+8)+'" shape-rendering="crispEdges"><path fill="white" d="M0 0h'+(size+8)+'v'+(size+8)+'H0z"/><path d="'+path+'"/></svg>';
}
