"use strict";
const pi=Math.PI, root3=Math.sqrt(3);
function design(p,known=false){
  const {q,area,v,h,temp,rho,eta,k,ratio,d,local,given,thick,alpha}=p;
  const inlet=area??q/3600/v, density=rho??1.293*273.15/(273.15+temp);
  const width=inlet/h, pd=density*v*v/2;
  const phi=known?eta*width/(pi*given):1-ratio*eta**2/(1.75*k);
  if(!(phi>0 && phi<1) || (!known && !(phi>.05 && phi<.6))) throw Error("开孔率无有效解，请检查直径或调整 η、K、r。");
  const diameter=known?given*1000:eta*width/(pi*phi)*1000;
  const length=pi*diameter, height=h*1000, gamma=phi<.22?phi/local:1;
  if(gamma>1 || diameter<=thick) throw Error("请检查盲板目标开孔率及板厚。");
  const effective=height*gamma, margin=(height-effective)/2;
  const pressure=k*1.75*(1-phi)/phi**2*(width*1000/length)**2*pd;
  const holes=[],segments=[];
  for(const [i,a] of alpha.entries()){
    const pitch=.9523*d/Math.sqrt(a*phi/gamma), dy=pitch*root3/2, span=length/4;
    if(!(pitch>d)) throw Error("局部孔距小于或等于孔径，请调整分段系数。");
    const rows=Math.max(0,1+Math.floor((effective-d)/dy)), cols=Math.floor(span/pitch);
    if(rows*Math.max(1,cols)>20000 || rows>20000) throw Error("单段孔数过大，请缩小工况。");
    const start=holes.length;
    for(let j=0;j<rows;j++){
      const y=height/2+(j-(rows-1)/2)*dy;
      for(let x=(span-cols*pitch)/2+pitch/2+(j%2)*pitch/2;x<=span-d/2;x+=pitch)
        if(x>=d/2) holes.push({x:i*span+x,y});
    }
    segments.push({pitch,count:holes.length-start,rate:a*phi/gamma,estimate:Math.round(span*effective/(root3/2*pitch*pitch))});
  }
  return {diameter,length,height,thick,d,phi,pd,pressure,inlet,width,density,margin,holes,segments,flow:inlet*v*3600};
}
function dxf(m){
  const pairs=['0','SECTION','2','HEADER','9','$INSUNITS','70','4','0','ENDSEC','0','SECTION','2','ENTITIES'];
  const rect=[[0,0],[m.length,0],[m.length,m.height],[0,m.height]];
  rect.forEach(([x,y],i)=>{const [a,b]=rect[(i+1)%4];pairs.push(0,'LINE',8,'OUTLINE',10,x,20,y,30,0,11,a,21,b,31,0)});
  for(const {x,y} of m.holes)pairs.push(0,'CIRCLE',8,'HOLES',10,x,20,y,30,0,40,m.d/2);
  pairs.push(0,'ENDSEC',0,'EOF');return pairs.join('\r\n')+'\r\n';
}
