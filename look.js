// Same 34 "look" measurements as shot-on-look-test.py, computed in the browser.
// Shrinks like Pillow's BILINEAR resize (triangle filter, horizontal pass then vertical, 8-bit between passes)
function pilResize(src,sw,sh,dw,dh){
  const pass=(inp,iw,ih,ow,horiz)=>{
    const n=horiz?ow:ih/1,scale=(horiz?iw:ih)/(horiz?ow:dh),sup=Math.max(1,scale),len=horiz?iw:ih,outLen=horiz?ow:dh;
    const ws=[],st=[];
    for(let o=0;o<outLen;o++){const ctr=(o+.5)*scale;let a=Math.max(0,Math.floor(ctr-sup+.5)),b=Math.min(len,Math.floor(ctr+sup+.5));
      const w=[];let t=0;for(let i=a;i<b;i++){let v=1-Math.abs((i-ctr+.5)/sup);if(v<0)v=0;w.push(v);t+=v}
      ws.push(w.map(v=>t?v/t:0));st.push(a)}
    const OW=horiz?ow:iw,OH=horiz?ih:dh,out=new Uint8ClampedArray(OW*OH*4);
    for(let y=0;y<OH;y++)for(let x=0;x<OW;x++){
      const o=horiz?x:y,w=ws[o],a=st[o];let r=0,g=0,b=0;
      for(let k=0;k<w.length;k++){const i=horiz?((y*iw+a+k)*4):(((a+k)*iw+x)*4);r+=inp[i]*w[k];g+=inp[i+1]*w[k];b+=inp[i+2]*w[k]}
      const j=(y*OW+x)*4;out[j]=Math.round(r);out[j+1]=Math.round(g);out[j+2]=Math.round(b);out[j+3]=255}
    return out;
  };
  const h=dw===sw?src:pass(src,sw,sh,dw,true);
  return dh===sh?h:pass(h,dw,sh,dw,false);
}
function lookFeatures(img){
  const iw=img.naturalWidth,ih=img.naturalHeight,sc=512/Math.max(iw,ih);
  const W=Math.max(1,Math.round(iw*sc)),H=Math.max(1,Math.round(ih*sc));
  const c=document.createElement("canvas");c.width=iw;c.height=ih;const x=c.getContext("2d",{willReadFrequently:true});
  x.drawImage(img,0,0);
  const full=x.getImageData(0,0,iw,ih).data;
const d=(W===iw&&H===ih)?full:pilResize(full,iw,ih,W,H),N=W*H;lookFeatures.last={d,W,H};
  const R=new Float32Array(N),G=new Float32Array(N),B=new Float32Array(N),L=new Float32Array(N),S=new Float32Array(N),Hu=new Float32Array(N);
  for(let i=0,j=0;i<N;i++,j+=4){
    const r=d[j]/255,g=d[j+1]/255,b=d[j+2]/255;R[i]=r;G[i]=g;B[i]=b;
    const mx=Math.max(r,g,b),mn=Math.min(r,g,b),dd=Math.max(mx-mn,1e-6);
    S[i]=mx>0?(mx-mn)/Math.max(mx,1e-6):0;L[i]=.299*r+.587*g+.114*b;
    let h=mx===r?(((g-b)/dd)%6+6)%6:mx===g?(b-r)/dd+2:(r-g)/dd+4;Hu[i]=h/6;
  }
  const mean=a=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i];return s/a.length};
  const std=(a,m)=>{let s=0;for(let i=0;i<a.length;i++){const v=a[i]-m;s+=v*v}return Math.sqrt(s/a.length)};
  const mr=mean(R),mg=mean(G),mb=mean(B),ms=mean(S),ml=mean(L);
  const lh=new Array(8).fill(0),hh=new Array(8).fill(0);let hs=0,hi=0,lo=0;
  for(let i=0;i<N;i++){lh[Math.min(7,Math.floor(L[i]*8))]++;const k=Math.min(7,Math.max(0,Math.floor(Hu[i]*8)));hh[k]+=S[i];hs+=S[i];if(L[i]>.97)hi++;if(L[i]<.03)lo++}
  const at=(y,xx)=>L[y*W+xx];
  const lap=[],hp=[];let ed=0,cnt=0;
  for(let y=1;y<H-1;y++)for(let xx=1;xx<W-1;xx++){
    const v=at(y,xx);lap.push(at(y-1,xx)+at(y+1,xx)+at(y,xx-1)+at(y,xx+1)-4*v);
    let bl=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)bl+=at(y+a,xx+b);hp.push(Math.abs(v-bl/9));
    if(Math.abs(at(y,xx+1)-v)+Math.abs(at(y+1,xx)-v)>.08)ed++;cnt++;
  }
  const lapA=Float32Array.from(lap),lm=mean(lapA),lv=std(lapA,lm)**2;
  hp.sort((a,b)=>a-b);const med=hp.length?(hp.length%2?hp[(hp.length-1)/2]:(hp[hp.length/2-1]+hp[hp.length/2])/2):0;
  const cy=Math.floor(H/4),cx=Math.floor(W/4);let cs=0,cn=0,ks=0,kn=0;
  for(let y=0;y<H;y++)for(let xx=0;xx<W;xx++){const v=L[y*W+xx];
    if(y>=cy&&y<H-cy&&xx>=cx&&xx<W-cx){cs+=v;cn++}
    if((y<cy||y>=H-cy)&&(xx<cx||xx>=W-cx)){ks+=v;kn++}}
  const RG=new Float32Array(N),YB=new Float32Array(N);for(let i=0;i<N;i++){RG[i]=R[i]-G[i];YB[i]=.5*(R[i]+G[i])-B[i]}
  const mrg=mean(RG),myb=mean(YB);
  const colorful=Math.sqrt(std(RG,mrg)**2+std(YB,myb)**2)+.3*Math.sqrt(mrg*mrg+myb*myb);
  return [mr,mg,mb,std(R,mr),std(G,mg),std(B,mb),ms,std(S,ms),...lh.map(v=>v/N),...hh.map(v=>v/Math.max(hs,1e-6)),
    hi/N,lo/N,std(L,ml),Math.log(lv+1e-6),Math.log(med+1e-4),(kn?ks/kn:0)/Math.max(cn?cs/cn:0,1e-6),mr/Math.max(mg,1e-6),mb/Math.max(mg,1e-6),cnt?ed/cnt:0,colorful];
}

// 27 extra measurements (tone curve, color by brightness, shadow noise, sharpening, vignetting, fringing)
function boxMean(a,W,H,r){
  const P=r+1,PW=W+2*P,PH=H+2*P,c=new Float64Array((PW+1)*(PH+1));
  for(let y=0;y<PH;y++){const sy=Math.min(H-1,Math.max(0,y-P));let row=0;
    for(let x=0;x<PW;x++){const sx=Math.min(W-1,Math.max(0,x-P));row+=a[sy*W+sx];c[(y+1)*(PW+1)+x+1]=c[y*(PW+1)+x+1]+row}}
  const k=2*r+1,o=new Float32Array(W*H);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const y0=y+1,x0=x+1,y1=y0+k,x1=x0+k;
    o[y*W+x]=(c[y1*(PW+1)+x1]-c[y0*(PW+1)+x1]-c[y1*(PW+1)+x0]+c[y0*(PW+1)+x0])/(k*k)}
  return o;
}
function median(arr){if(!arr.length)return 0;const s=Float32Array.from(arr).sort(),n=s.length;return n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2}
function lookFeatures2(px,W,H){
  const N=W*H,R=new Float32Array(N),G=new Float32Array(N),B=new Float32Array(N),L=new Float32Array(N),S=new Float32Array(N);
  for(let i=0,j=0;i<N;i++,j+=4){const r=px[j]/255,g=px[j+1]/255,b=px[j+2]/255;R[i]=r;G[i]=g;B[i]=b;L[i]=.299*r+.587*g+.114*b;
    const mx=Math.max(r,g,b),mn=Math.min(r,g,b);S[i]=mx>0?(mx-mn)/Math.max(mx,1e-6):0}
  const sorted=Float32Array.from(L).sort(),qt=q=>{const p=q*(N-1),i=Math.floor(p),f=p-i;return i+1<N?sorted[i]*(1-f)+sorted[i+1]*f:sorted[i]};
  const out=[.01,.05,.25,.5,.75,.95,.99].map(qt);
  for(const C of [R,G,B]){let c=0;for(let i=0;i<N;i++)if(C[i]>.98)c++;out.push(c/N)}
  const eps=1e-3,mk=[i=>L[i]<.25,i=>L[i]>=.25&&L[i]<=.7,i=>L[i]>.7];
  for(const m of mk){let n=0,r=0,g=0,b=0;for(let i=0;i<N;i++)if(m(i)){n++;r+=R[i];g+=G[i];b+=B[i]}
    if(n<20){out.push(0,0);continue}out.push(Math.log((r/n+eps)/(g/n+eps)),Math.log((b/n+eps)/(g/n+eps)))}
  for(const m of mk){let n=0,s=0;for(let i=0;i<N;i++)if(m(i)){n++;s+=S[i]}out.push(n>=20?s/n:0)}
  const b1=boxMean(L,W,H,1),CH=new Float32Array(N);for(let i=0;i<N;i++)CH[i]=R[i]-G[i];const cb=boxMean(CH,W,H,1);
  const hpSh=[],chAll=[],chSh=[];
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x,c=Math.abs(CH[i]-cb[i]);chAll.push(c);if(L[i]<.25){hpSh.push(Math.abs(L[i]-b1[i]));chSh.push(c)}}
  out.push(hpSh.length>=20?Math.log(median(hpSh)+1e-4):Math.log(1e-4));
  out.push(Math.log(median(chAll)+1e-4));
  out.push(chSh.length>=20?Math.log(median(chSh)+1e-4):Math.log(1e-4));
  const b3=boxMean(L,W,H,3);let d1=0,d2=0;for(let i=0;i<N;i++){d1+=Math.abs(L[i]-b1[i]);d2+=Math.abs(b1[i]-b3[i])}
  out.push(Math.log((d1/N+1e-5)/(d2/N+1e-5)));
  let c0=0,n0=0,s1=0,n1=0,s2=0,n2=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const dy=(y-(H-1)/2)/(H/2),dx=(x-(W-1)/2)/(W/2),rr=Math.sqrt(dy*dy+dx*dx),v=L[y*W+x];
    if(rr<.4){c0+=v;n0++}else if(rr>=.6&&rr<.9){s1+=v;n1++}if(rr>=1.1){s2+=v;n2++}}
  const C0=c0/n0+eps;out.push((s1/n1)/C0,n2?(s2/n2)/C0:1);
  out.push(Math.max(W,H)/Math.min(W,H));
  let fs=0,fn=0;
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;
    const gl=Math.abs(L[i+1]-L[i])+Math.abs(L[i+W]-L[i]);if(gl>.15){fs+=Math.abs((Math.abs(R[i+1]-R[i])+Math.abs(R[i+W]-R[i]))-(Math.abs(B[i+1]-B[i])+Math.abs(B[i+W]-B[i])));fn++}}
  out.push(fn>=20?fs/fn:0);
  return out;
}
