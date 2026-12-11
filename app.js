const START="Rua Rita Raimundo de Caxias, N71 – Vila Nova, Itabirinha/MG";
const KEY="rota-facil-pacotes-v1";let items=JSON.parse(localStorage.getItem(KEY)||"[]"),selectedFile=null,worker=null;
const $=id=>document.getElementById(id);
function normalize(s){return (s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase()}
function detectCarrier(text){
 const t=normalize(text).replace(/[^A-Z0-9]+/g," ");
 if(/\bLOGGI\b/.test(t))return "Loggi";
 if(/\bIMILE\b|\bI MILE\b/.test(t))return "iMile";
 if(/TOTAL\s*EXPRESS|TOTAL\s*EXPR[E3]SS/.test(t))return "Total Express";
 return "Não identificada";
}
function extractLabelFields(text){
 const raw=(text||"").replace(/\r/g,"\n");
 const lines=raw.split(/\n+/).map(x=>x.replace(/[|]/g," ").replace(/\s+/g," ").trim()).filter(Boolean);
 const norm=x=>normalize(x).replace(/[^A-Z0-9 ]/g," ").replace(/\s+/g," ").trim();
 const hasAddress=x=>/\b(RUA|AVENIDA|AV|TRAVESSA|ALAMEDA|RODOVIA|ESTRADA|PRACA)\b/i.test(norm(x));
 const isMeta=x=>/\b(ORDER ID|PEDIDO|RASTREIO|TRACKING|REMETENTE|REMITENTE)\b/i.test(norm(x));
 const clean=x=>x.replace(/^[^A-Za-zÀ-ÿ0-9]+/,"").replace(/\s+/g," ").trim();
 let name="",address=[];
 // 1) Prioriza o bloco logo após DESTINATÁRIO, mesmo que o OCR acrescente letras/símbolos.
 const d=lines.findIndex(x=>/DESTINAT.RIO/i.test(norm(x)));
 if(d>=0){
   let candidates=[];
   const inline=clean(lines[d].replace(/.*DESTINAT.RIO/i,""));
   if(inline.length>3)candidates.push(inline);
   for(let k=d+1;k<Math.min(lines.length,d+6);k++){
     const x=clean(lines[k]);
     if(isMeta(x))break;
     if(x.length>3&&!hasAddress(x)&&!/^(ES|E|B|NOME)$/i.test(norm(x)))candidates.push(x);
   }
   name=candidates.find(x=>!/^ID\b/i.test(norm(x))&&!/\b(CEP|BAIRRO)\b/i.test(norm(x)))||"";
   for(let k=d+1;k<Math.min(lines.length,d+14);k++){
     const x=clean(lines[k]);
     if(isMeta(x))break;
     if(hasAddress(x)||/^BAIRRO\s*:/i.test(x)||/^CEP\s*:/i.test(x)||/\bITABIRINHA\b|\bMG\b/i.test(norm(x)))address.push(x);
   }
 }
 // 2) Fallback: localiza rua e captura os componentes de endereço nas linhas seguintes.
 if(!address.length){
   const street=lines.findIndex(hasAddress);
   if(street>=0){
     for(let k=street;k<Math.min(lines.length,street+8);k++){
       const x=clean(lines[k]);
       if(isMeta(x))break;
       if(x.length>2&&!/^(DESTINAT.RIO|ID|PEDIDO)\b/i.test(norm(x)))address.push(x);
     }
   }
 }
 // 3) Fallback para o formato de etiqueta com "ORDER ID" antes do nome.
 if(!name){
   const order=lines.findIndex(x=>/ORDER\s*ID/i.test(norm(x)));
   if(order>=0){
     for(let k=order+1;k<Math.min(lines.length,order+7);k++){
       const x=clean(lines[k]);
       if(isMeta(x))break;
       if(x.length>3&&!hasAddress(x)&&!/^(ID|CEP|BAIRRO)\b/i.test(norm(x))){name=x;break;}
     }
   }
 }
 // Remove duplicatas e dados de identificação que não são endereço.
 address=address.filter((x,k,arr)=>arr.findIndex(y=>norm(y)===norm(x))===k&&!/^ID\b/i.test(norm(x)));
 return {name,address:address.join(", ")};
}
function fillFieldsFromOCR(text){
 const data=extractLabelFields(text);let filled=[];
 if(data.name&&!$("recipient").value.trim()){$("recipient").value=data.name;filled.push("destinatário");}
 if(data.address&&!$("address").value.trim()){$("address").value=data.address;filled.push("endereço");}
 return {data,filled};
}
function updateCarrierDetection(){
 const carrier=detectCarrier($("raw").value);
 $("carrier").value=carrier;
 $("carrierStatus").textContent=carrier==="Não identificada"?"Não consegui reconhecer a transportadora pelo texto. Escolha manualmente na lista.":"Transportadora identificada automaticamente: "+carrier+". Confira antes de cadastrar.";
}
function save(){localStorage.setItem(KEY,JSON.stringify(items));render()}
function render(){
 $("total").textContent=items.length;$("pending").textContent=items.filter(x=>!x.done).length;$("delivered").textContent=items.filter(x=>x.done).length;
 const list=$("list");list.innerHTML="";
 if(!items.length){list.innerHTML='<div id="empty">Nenhum pacote cadastrado ainda.</div>';return}
 items.forEach((x,i)=>{const el=document.createElement("article");el.className="stop"+(x.done?" done":"");
 const title=document.createElement("strong");title.textContent=(i+1)+". "+(x.name||"Destinatário não informado");
 const carrier=document.createElement("div");carrier.className="carrier-tag";carrier.textContent="Transportadora: "+(x.carrier||"Não identificada");
 const addr=document.createElement("div");addr.textContent=x.address;const small=document.createElement("small");small.textContent=x.note||"Sem referência";
 const actions=document.createElement("div");actions.className="actions";const done=document.createElement("button");done.className="secondary";done.textContent=x.done?"Reabrir":"Marcar entregue";done.onclick=()=>{x.done=!x.done;save()};
 const del=document.createElement("button");del.className="danger";del.textContent="Excluir";del.onclick=()=>{if(confirm("Excluir este pacote?")){items.splice(i,1);save()}};
 actions.append(done,del);el.append(title,carrier,addr,small,actions);list.append(el)});
}
$("photo").addEventListener("change",e=>{selectedFile=e.target.files?.[0]||null;const img=$("preview");
 if(!selectedFile){img.style.display="none";$("ocr").disabled=true;return}
 img.src=URL.createObjectURL(selectedFile);img.style.display="block";$("ocr").disabled=false;
 $("ocrStatus").textContent="Foto carregada. Toque em “Ler texto da etiqueta”. A leitura automática requer internet nesta versão.";
});
async function prepareOCRImage(file,angle){
 const bitmap=await createImageBitmap(file),rot=angle*Math.PI/180;
 const swap=angle===90||angle===270,srcW=swap?bitmap.height:bitmap.width,srcH=swap?bitmap.width:bitmap.height;
 const scale=Math.min(2.2,2000/Math.max(srcW,srcH));
 const canvas=document.createElement("canvas");canvas.width=Math.round(srcW*scale);canvas.height=Math.round(srcH*scale);
 const ctx=canvas.getContext("2d",{willReadFrequently:true});
 ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(rot);
 ctx.drawImage(bitmap,-bitmap.width*scale/2,-bitmap.height*scale/2,bitmap.width*scale,bitmap.height*scale);bitmap.close();
 const image=ctx.getImageData(0,0,canvas.width,canvas.height),d=image.data;
 for(let i=0;i<d.length;i+=4){const gray=.299*d[i]+.587*d[i+1]+.114*d[i+2];const enhanced=Math.max(0,Math.min(255,(gray-128)*1.45+128));d[i]=d[i+1]=d[i+2]=enhanced;}
 ctx.putImageData(image,0,0);return canvas;
}
$("ocr").onclick=async()=>{
 if(!selectedFile)return;
 if(!navigator.onLine){$("ocrStatus").textContent="Sem internet. Digite ou cole o texto manualmente; a leitura automática precisa baixar os dados do OCR.";return}
 if(!window.Tesseract){$("ocrStatus").textContent="O leitor OCR não carregou. Verifique a conexão e tente novamente.";return}
 $("ocr").disabled=true;$("ocrStatus").textContent="Preparando leitura em português e testando as quatro orientações da etiqueta...";
 try{
  if(!worker)worker=await Tesseract.createWorker("por",1,{logger:m=>{if(m.status==="recognizing text")$("ocrStatus").textContent="Analisando etiqueta... "+Math.round((m.progress||0)*100)+"%"}});
  let best=null,attempt=0;
  for(const angle of [0,90,180,270]){
   const canvas=await prepareOCRImage(selectedFile,angle);
   for(const mode of ["6","11"]){
    attempt++;await worker.setParameters({tessedit_pageseg_mode:mode});
    const result=await worker.recognize(canvas);
    const txt=(result.data.text||"").trim(),confidence=Number(result.data.confidence)||0;
    const score=confidence+Math.min(txt.length,500)*0.025;
    if(txt&&(!best||score>best.score))best={text:txt,confidence,score,angle};
    $("ocrStatus").textContent="Testando orientação "+angle+"° ("+attempt+"/8)...";
   }
  }
  if(best){
   $("raw").value=best.text;updateCarrierDetection();const parsed=fillFieldsFromOCR(best.text);
   if(best.confidence<40||best.text.length<25)$("ocrStatus").textContent="Leitura fraca ("+Math.round(best.confidence)+"% de confiança; melhor ângulo "+best.angle+"°). Não confie nos dados sem conferir. Tente outra foto, de frente, sem reflexo e com a etiqueta ocupando a imagem.";
   else $("ocrStatus").textContent="Leitura concluída (melhor ângulo "+best.angle+"°, confiança aproximada "+Math.round(best.confidence)+"%). "+(parsed.filled.length?"Preenchi automaticamente: "+parsed.filled.join(" e ")+". Confira os campos.":"Não consegui separar nome/endereço com segurança; confira o texto reconhecido e preencha os campos manualmente.")
  }else{
   $("raw").value="";$("ocrStatus").textContent="Não foi possível reconhecer texto nesta foto. Tente uma foto mais próxima, reta, nítida e com boa iluminação.";
  }
 }catch(err){console.error(err);$("ocrStatus").textContent="O OCR encontrou um erro ao processar a imagem. Tente novamente com outra foto ou digite o texto manualmente."}
 finally{$("ocr").disabled=false}
};
$("raw").addEventListener("input",updateCarrierDetection);
$("raw").addEventListener("dblclick",()=>{$("address").value=$("raw").value});
$("add").onclick=()=>{const address=$("address").value.trim();if(!address){alert("Confira e digite o endereço do destinatário.");return}
 items.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),name:$("recipient").value.trim(),address,carrier:$("carrier").value,note:$("note").value.trim(),done:false,created:Date.now()});
 $("recipient").value="";$("address").value="";$("note").value="";$("raw").value="";$("photo").value="";$("preview").style.display="none";selectedFile=null;$("ocr").disabled=true;$("carrier").value="Não identificada";$("carrierStatus").textContent="A transportadora será detectada após a leitura da etiqueta.";save()};
$("export").onclick=()=>{const blob=new Blob([JSON.stringify({start:START,items},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="rota-facil-backup.json";a.click();URL.revokeObjectURL(url)};
updateCarrierDetection();render();if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));