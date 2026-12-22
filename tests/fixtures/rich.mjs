// Kućanstvo s puno podataka (pas, dvije osobe, treninzi, šetnje, obroci, zdravlje, podsjetnici, dnevnik) za testove prikaza.
// Tekst korisnika je neutralan ili engleski, da i18n test ne prijavi korisnikov tekst kao neprevedeno.
const D=864e5,now=Date.now(),dk=t=>{const d=new Date(t);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,0)+"-"+String(d.getDate()).padStart(2,0)};
export const richRecs = (months = 13) => { const r = [];const a=o=>r.push({u:now-1000,d:"dev-x",by:"p1",...o});
a({id:"p1",c:"person",name:"Ana",email:"ana@example.com",color:"#f2603f",created:1});a({id:"p2",c:"person",name:"Marko",email:"marko@example.com",color:"#2f8a3a",created:2});
a({id:"d1",c:"dog",name:"Argo",breed:"Haski",birth:now-months*30.44*D,arrived:now-300*D,group:"spic",size:"l",sex:"m",goals:[],created:1,weight:27,chip:"191100000000000",allergies:"chicken"});
["sjedi","ime","dodir"].forEach((s,i)=>{for(let k=0;k<6;k++)a({id:`ses${i}${k}`,c:"ses",dog:"d1",person:k%2?"p1":"p2",at:now-k*D-i*36e5,sk:s,lvl:1,ok:8,n:10,dur:130,media:[]});a({id:`sk_d1_p1_${s}`,c:"sk",dog:"d1",person:"p1",skill:s,lvl:i,done:i===0,n:60,ok:48,ses:6,last:now-D*8,rates:[.7,.8,.9],lastN:10})});
for(let k=0;k<12;k++){const tr=[...Array(40)].map((_,i)=>[45.815+k*.001+Math.sin(i/6)*.003,15.97+i*.0004]);a({id:"w"+k,c:"walk",dog:"d1",start:now-k*D-7e6,end:now-k*D-5e6,dur:2000+k*60,dist:2300+k*150,track:k%3?tr:[],media:[],trainings:[],source:k%3?"gps":"manual"})}
a({id:"f1",c:"food",name:"Adult Large Lamb with a very long product name",brand:"Brit Care",kcal:380,type:"dry"});
for(let k=0;k<9;k++)a({id:"m"+k,c:"meal",dog:"d1",at:now-k*D*.5,food:"f1",given:180,eaten:"all"});
for(let k=0;k<6;k++)a({id:"wg"+k,c:"weight",dog:"d1",at:now-k*30*D,kg:27-k*.6,bcs:5});
a({id:"v1",c:"vet",dog:"d1",kind:"vaccine",title:"Bjesnoća",product:"Nobivac Rabies",batch:"A123",date:dk(now-370*D),due:dk(now-5*D),clinic:"Vet Test"});a({id:"v2",c:"vet",dog:"d1",kind:"flea",title:"Ampula protiv buha i krpelja",date:dk(now-20*D),due:dk(now+10*D)});a({id:"v3",c:"vet",dog:"d1",kind:"visit",title:"Godišnji pregled",date:dk(now-40*D),notes:"Red ear, drops for 7 days"});
[["feed","08:00","Jutarnji obrok"],["feed","18:00","Večernji obrok"],["walk","07:30","Jutarnja šetnja"],["med","20:00","Tablet"]].forEach((x,i)=>a({id:"r"+i,c:"rem",dog:"d1",kind:x[0],time:x[1],title:x[2],days:i===3?[0,2]:[],active:i!==2,grams:i<2?180:0}));a({id:"r9",c:"rem",dog:"d1",kind:"vet",time:"09:00",title:"Bjesnoća (rok)",date:dk(now+3*D),active:true});
for(let k=0;k<5;k++)a({id:"mood_d1_"+dk(now-k*D),c:"mood",dog:"d1",day:dk(now-k*D),mood:5-k%4,tags:[],note:"Calm day"});
a({id:"pr1",c:"prob",dog:"d1",pid:"povlaci",start:now-6*D,ans:null,m:{}});return r};
