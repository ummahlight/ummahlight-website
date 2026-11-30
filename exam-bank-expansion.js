'use strict';
(()=>{
const bank=[];
function item(exam,q,answer,wrong,explanation){const unique=[...new Set([String(answer),...wrong.map(String)])].slice(0,4);if(unique.length<4)return;const pos=(bank.length*7)%4,options=unique.filter(x=>x!==String(answer));options.splice(pos,0,String(answer));bank.push({exam,subject:'Mathematics',q,o:options,a:pos,e:explanation})}
for(const exam of ['WAEC','NECO']){
 for(let n=0;n<500;n++){
  let x=7+(n*13)%83,y=3+(n*17)%47;
  let answer,wrong,q,e;
  switch(n%8){
   case 0: answer=x+y;q=`A school has ${x} morning pupils and ${y} afternoon pupils. How many pupils are there altogether?`;wrong=[x+y+1,x+y-1,x*y];e=`Add the groups: ${x} + ${y} = ${answer}.`;break;
   case 1: if(x<y)x+=50;answer=x-y;q=`A shop had ${x} exercise books and sold ${y}. How many remain?`;wrong=[answer+1,answer-1,x+y];e=`Subtract the number sold: ${x} − ${y} = ${answer}.`;break;
   case 2: answer=x*y;q=`A box contains ${x} packets, each with ${y} pencils. How many pencils are there?`;wrong=[answer+x,answer-y,x+y];e=`Multiply packets by pencils per packet: ${x} × ${y} = ${answer}.`;break;
   case 3: {const divisor=2+n%9, quotient=3+(n*11)%37;answer=quotient;q=`${divisor*quotient} students are divided equally into ${divisor} groups. How many students are in each group?`;wrong=[quotient+1,quotient-1,divisor*quotient];e=`Divide equally: ${divisor*quotient} ÷ ${divisor} = ${answer}.`;break;}
   case 4: {const base=100+(n*19)%900,pct=5+(n*7)%46;answer=base*pct/100;q=`What is ${pct}% of ₦${base}?`;wrong=[answer+pct,answer-1,base-pct];e=`Convert ${pct}% to a decimal and multiply: ${pct/100} × ${base} = ${answer}.`;break;}
   case 5: {const a=2+n%12,b=3+(n*5)%18;answer=a+b;q=`Solve for x: x − ${a} = ${b}.`;wrong=[b-a,a-b,a+b+1];e=`Add ${a} to both sides: x = ${b} + ${a} = ${answer}.`;break;}
   case 6: {const len=4+n%31,wid=3+(n*3)%19;answer=len*wid;q=`Find the area of a rectangle ${len} cm long and ${wid} cm wide.`;wrong=[2*(len+wid),len+wid,len*2+wid];e=`Area = length × width = ${len} × ${wid} = ${answer} cm².`;break;}
   default:{const rate=2+n%8,time=2+(n*3)%9,principal=1000+(n*31)%9000;answer=principal*rate*time/100;q=`Find the simple interest on ₦${principal} at ${rate}% per year for ${time} years.`;wrong=[principal*rate/100,principal*time/100,principal*rate*time];e=`Simple interest = principal × rate × time = ${principal} × ${rate}/100 × ${time} = ₦${answer}.`;}
  }
  item(exam,q,answer,wrong,e)
 }
}
window.UMMAH_EXAM_EXPANSIONS=bank;
})();
