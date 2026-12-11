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
$("ocr").onclick=async()=>{
 if(!selectedFile)return;
 if(!navigator.onLine){$("ocrStatus").textContent="Você está offline. Digite ou cole o texto da etiqueta manualmente; o OCR offline ainda será integrado.";return}
 if(!window.Tesseract){$("ocrStatus").textContent="Não foi possível carregar o mecanismo OCR. Confira a conexão ou digite o texto manualmente.";return}
 $("ocr").disabled=true;$("ocrStatus").textContent="Preparando leitor em português. Na primeira utilização pode demorar um pouco...";
 try{
  if(!worker)worker=await Tesseract.createWorker("por",1,{logger:m=>{if(m.status==="recognizing text")$("ocrStatus").textContent="Lendo etiqueta: "+Math.round((m.progress||0)*100)+"%"}});
  const result=await worker.recognize(selectedFile);$("raw").value=result.data.text.trim();updateCarrierDetection();
  $("ocrStatus").textContent="Leitura concluída. Transportadora sugerida abaixo. Confira o texto e os dados do destinatário antes de salvar.";
 }catch(err){$("ocrStatus").textContent="Falha na leitura. Tente uma foto mais nítida ou digite o texto manualmente."}
 finally{$("ocr").disabled=false}
};
$("raw").addEventListener("input",updateCarrierDetection);
$("raw").addEventListener("dblclick",()=>{$("address").value=$("raw").value});
$("add").onclick=()=>{const address=$("address").value.trim();if(!address){alert("Confira e digite o endereço do destinatário.");return}
 items.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),name:$("recipient").value.trim(),address,carrier:$("carrier").value,note:$("note").value.trim(),done:false,created:Date.now()});
 $("recipient").value="";$("address").value="";$("note").value="";$("raw").value="";$("photo").value="";$("preview").style.display="none";selectedFile=null;$("ocr").disabled=true;$("carrier").value="Não identificada";$("carrierStatus").textContent="A transportadora será detectada após a leitura da etiqueta.";save()};
$("export").onclick=()=>{const blob=new Blob([JSON.stringify({start:START,items},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="rota-facil-backup.json";a.click();URL.revokeObjectURL(url)};
updateCarrierDetection();render();if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));