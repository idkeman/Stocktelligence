(() => {
  "use strict";
  if (window.__stocktelligenceWebScreenAI) return;
  window.__stocktelligenceWebScreenAI = true;
  const ENDPOINT = "https://rupaykpylimgskzioapx.supabase.co/functions/v1/smooth-service";
  let stream=null, video=null, busy=false, timer=null, pipWindow=null, startingCapture=false;
  const host=document.createElement("div");
  host.id="stocktelligence-screen-ai";
  host.innerHTML = `
    <style>
      #stai-launcher{position:fixed;right:14px;bottom:14px;z-index:2147483000;border:1px solid #318b7b;border-radius:999px;padding:10px 14px;background:#147a6b;color:#fff;font:700 12px system-ui;box-shadow:0 8px 28px #0005;cursor:pointer}
      #stai-panel{position:fixed;right:12px;bottom:58px;z-index:2147483000;width:350px;height:min(470px,calc(100vh - 76px));max-width:calc(100vw - 20px);max-height:calc(100vh - 76px);display:none;flex-direction:column;overflow:hidden;border:1px solid #31505b;border-radius:13px;background:#101923;color:#eaf2f5;box-shadow:0 18px 55px #0009;font:11px/1.35 system-ui}
      #stai-panel.stai-open{display:flex} #stai-panel *{box-sizing:border-box;min-width:0}
      #stai-panel.stai-fullscreen{position:fixed!important;inset:2vh 2vw!important;width:96vw!important;height:96vh!important;max-width:96vw!important;max-height:96vh!important;z-index:2147483646!important;border-radius:14px!important}
      #stai-panel.stai-fullscreen .stai-prompt{flex:0 0 76px;height:76px;max-height:18vh;font-size:14px;resize:none}
      #stai-panel.stai-fullscreen .stai-chat-stream{flex:1 1 auto;min-height:120px;overflow-y:auto;display:flex;flex-direction:column;gap:14px;padding:20px clamp(16px,7vw,100px)}
      #stai-panel.stai-fullscreen .stai-chat-message{max-width:min(850px,88%);padding:13px 16px;border-radius:14px;font-size:14px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}
      #stai-panel.stai-fullscreen .stai-chat-message.user{align-self:flex-end;background:#185e56;color:#fff;border-bottom-right-radius:4px}
      #stai-panel.stai-fullscreen .stai-chat-message.assistant{align-self:flex-start;background:#1b2b35;color:#e8f1f4;border-bottom-left-radius:4px}
      #stai-panel.stai-fullscreen .stai-chat-message .who{display:block;margin-bottom:5px;font-size:10px;font-weight:700;opacity:.72}
      #stai-panel.stai-fullscreen .stai-composer{display:flex;align-items:flex-end;gap:8px;padding:10px 12px 14px;border-top:1px solid #293f49;background:#111e27}
      #stai-panel.stai-fullscreen .stai-prompt{flex:1 1 auto;width:auto;min-height:62px;height:62px;max-height:160px;margin:0;padding:12px;border-radius:12px;font-size:14px}
      #stai-panel.stai-fullscreen .stai-composer .stai-analyze{flex:0 0 100px;min-height:44px;border-radius:10px;font-size:13px}
      #stai-panel.stai-fullscreen .stai-attachment-row{margin:6px 12px;flex:0 0 auto}
      #stai-panel.stai-fullscreen .stai-chat-tools{display:none}
      #stai-panel.stai-fullscreen .stai-actions{padding:8px 12px 2px}
      #stai-panel.stai-fullscreen .stai-status{padding:4px 14px}
      #stai-panel.stai-fullscreen .stai-answer{font-size:13px;padding:14px}
      #stai-panel.stai-fullscreen .stai-status{font-size:11px}
      #stai-panel .stai-provider{max-width:155px;min-height:28px;border:1px solid #42616d;border-radius:6px;background:#0b131a;color:#eaf2f5;padding:4px;font:10px system-ui}
      #stai-panel.stai-fullscreen .stai-provider{max-width:240px;min-height:34px;font-size:12px}
      #stai-panel.stai-fullscreen .stai-head strong{font-size:17px}
      #stai-panel.stai-fullscreen .stai-actions{gap:9px;padding:10px}
      #stai-panel.stai-fullscreen .stai-btn{min-height:38px;font-size:12px}
      #stai-panel.stai-fullscreen .stai-attachment-row{gap:10px;margin:0 12px 8px}
      #stai-panel.stai-fullscreen .stai-files-title{font-size:11px}
      #stai-panel.stai-fullscreen .stai-file-choose{min-height:34px;font-size:11px}
      #stai-panel.stai-fullscreen .stai-answer{margin:8px 12px 12px;line-height:1.55}
      #stai-panel .stai-chat-tools{display:flex;align-items:center;gap:7px;padding:0 9px 5px}
      #stai-panel .stai-chat-clear{border:0;background:transparent;color:#9eb2bc;font-size:9px}
      #stai-panel.stai-fullscreen .stai-chat-tools{padding:0 12px 8px}
      #stai-panel.stai-fullscreen .stai-chat-clear{font-size:11px}
      #stai-panel .stai-head{flex:0 0 auto;display:flex;justify-content:space-between;align-items:center;padding:8px 11px;background:#172832;border-bottom:1px solid #2b424d}
      #stai-panel .stai-head strong{font-size:13px} #stai-panel .stai-head small{display:block;color:#9ab0bb;font-size:9px;margin-top:1px}
      #stai-panel button{cursor:pointer;font:700 10px system-ui} #stai-panel .stai-close{border:0;background:transparent;color:#b7c7cf;font-size:20px}
      #stai-panel .stai-actions{flex:0 0 auto;display:flex;gap:6px;padding:7px 9px 3px}
      #stai-panel .stai-btn{flex:1;min-height:30px;border:1px solid #38525d;border-radius:7px;background:#1c303a;color:#e7f1f4;padding:5px}
      #stai-panel .stai-primary{background:#147a6b;border-color:#238d7b;color:white}
      #stai-panel .stai-status{flex:0 0 auto;min-height:20px;padding:3px 10px;color:#9eb2bc;font-size:9px}
      #stai-panel .stai-prompt{flex:0 0 48px;width:calc(100% - 18px);height:48px;min-height:42px;max-height:64px;resize:vertical;margin:3px 9px 5px;padding:7px;border:1px solid #314954;border-radius:7px;background:#0b131a;color:#eaf2f5;font:10px/1.35 system-ui}
      #stai-panel .stai-answer{flex:1 1 auto;min-height:70px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 9px 8px;padding:9px;border:1px solid #293f49;border-radius:8px;background:#0b131a;color:#dce9ed;font-size:10px}
      #stai-panel .stai-files{flex:0 0 auto;margin:0 9px 4px;padding:6px;border:1px solid #314954;border-radius:7px;background:#101e27}
      #stai-panel .stai-attachment-row{flex:0 0 auto;display:flex;gap:6px;margin:0 9px 4px}
      #stai-panel .stai-files,#stai-panel .stai-images{flex:1 1 50%;min-width:0;margin:0;padding:6px;border:1px solid #314954;border-radius:7px;background:#101e27}
      #stai-panel .stai-files-title{display:flex;justify-content:space-between;margin-bottom:3px;color:#dce9ed;font-size:9px;font-weight:700}
      #stai-panel .stai-files-help{display:none}
      #stai-panel .stai-file-controls{display:flex;gap:5px;align-items:center}
      #stai-panel .stai-file-choose{flex:1;min-height:28px;border:1px solid #42616d;border-radius:5px;background:#1c303a;color:#e7f1f4;padding:4px 7px;font:700 9px system-ui}
      #stai-file-picker{position:fixed!important;left:-10000px!important;top:0!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important}
      #stai-panel .stai-file-clear{flex:0 0 auto;border:0;background:transparent;color:#9eb2bc;font-size:9px}
      #stai-panel .stai-file-list{max-height:30px;overflow:auto;margin-top:2px;color:#b9cbd2;font-size:8px;white-space:pre-wrap;overflow-wrap:anywhere}
      #stai-panel .stai-file-status{color:#91b9ae;font-size:8px;margin-top:2px}
      #stai-panel .stai-image-list{max-height:30px;overflow:auto;margin-top:2px;color:#b9cbd2;font-size:8px;white-space:pre-wrap;overflow-wrap:anywhere}
      #stai-panel .stai-image-status{color:#91b9ae;font-size:8px;margin-top:2px}
      #stai-image-picker{position:fixed!important;left:-10000px!important;top:0!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important}
      #stai-panel .stai-auto{flex:0 0 auto;display:flex;gap:6px;align-items:center;padding:0 10px 3px;color:#a9bbc3;font-size:9px}
      #stai-panel .stai-foot{display:none}
      @media(max-width:500px){#stai-panel{right:8px;bottom:54px;width:calc(100vw - 16px);height:min(470px,calc(100vh - 68px));max-height:calc(100vh - 68px)}#stai-launcher{right:12px;bottom:10px}}
    </style>
    <button id="stai-launcher" type="button">✳ Screen AI</button>
    <section id="stai-panel" aria-label="Screen AI floating assistant">
      <div class="stai-head"><div><strong>Screen AI Chat</strong><small>Alt + P · Full AI menu</small></div><div style="display:flex;align-items:center;gap:8px"><select class="stai-provider" aria-label="Select AI provider"><option value="auto">Auto cycle providers</option><option value="zai">Z.AI</option><option value="groq">Groq</option><option value="openrouter">OpenRouter</option><option value="cohere">Cohere</option><option value="mixlayer">Mixlayer</option><option value="sensenova">SenseNova</option><option value="moondream">Moondream</option><option value="vlmrun">VLM Run</option><option value="unorouter">UnoRouter</option><option value="cloudflare">Cloudflare</option></select><button class="stai-close" type="button" aria-label="Close">×</button></div></div>
            <div class="stai-actions"><button class="stai-btn stai-primary stai-share" type="button">Start screen share</button><button class="stai-btn stai-analyze" type="button">Send message</button></div>
      <div class="stai-status" role="status">Attach documents or start screen sharing to begin.</div>
      <textarea class="stai-prompt" aria-label="Message to selected AI" placeholder="Message the selected AI… (Ctrl + Enter to send)"></textarea>
      <div class="stai-attachment-row">
        <section class="stai-files" aria-label="Document attachments">
          <div class="stai-files-title"><span>ATTACH FILES</span><span class="stai-file-count">0 files</span></div>
          <div class="stai-file-controls"><button class="stai-file-choose" type="button">＋ Attach files</button><button class="stai-file-clear" type="button">Clear</button></div>
          <div class="stai-file-list">No files attached.</div><div class="stai-file-status" role="status">Document text extraction.</div>
        </section>
        <section class="stai-images" aria-label="Additional image attachments">
          <div class="stai-files-title"><span>ATTACH IMAGES</span><span class="stai-image-count">0 images</span></div>
          <div class="stai-file-controls"><button class="stai-image-choose stai-file-choose" type="button">＋ Add images</button><button class="stai-image-clear stai-file-clear" type="button">Clear</button></div>
          <div class="stai-image-list">No images attached.</div><div class="stai-image-status" role="status">Images accompany your prompt.</div>
        </section>
      </div> <label class="stai-auto"><input class="stai-auto-check" type="checkbox"> Analyze automatically every 5 seconds</label>
      <div class="stai-chat-tools"><span style="color:#9eb2bc;font-size:9px">Conversation</span><button class="stai-chat-clear" type="button">Clear chat</button></div><div class="stai-answer stai-chat-stream" aria-live="polite"><div class="stai-chat-message assistant"><span class="who">ASSISTANT</span>Hey! What would you like help with?</div></div><div class="stai-composer"><textarea class="stai-prompt" aria-label="Message to selected AI" placeholder="Message the AI…"></textarea><button class="stai-btn stai-primary stai-analyze" type="button">Send</button></div>
      <div class="stai-foot">Screen capture starts only after you approve Chrome's sharing prompt. Stop sharing at any time with Chrome's sharing controls.</div>
    </section>`;
  document.body.appendChild(host);
  const fileInput=document.createElement("input");
  fileInput.id="stai-file-picker";fileInput.type="file";fileInput.multiple=true;
  fileInput.accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.md,.json,.xml,.html,.log";
  const imageInput=document.createElement("input");
  imageInput.id="stai-image-picker";imageInput.type="file";imageInput.multiple=true;imageInput.accept="image/*";
  host.appendChild(fileInput);
  host.appendChild(imageInput);
  const $=s=>host.querySelector(s), panel=$("#stai-panel"), status=()=>panel.querySelector(".stai-status"), answer=()=>panel.querySelector(".stai-answer");
  const shareButton=panel.querySelector(".stai-share"), analyzeButton=panel.querySelector(".stai-analyze"), autoCheck=panel.querySelector(".stai-auto-check"),providerSelect=panel.querySelector(".stai-provider");
  const chatHistory=[];

  function renderChat(){
    const stream=answer();stream.replaceChildren();
    if(!chatHistory.length){const welcome=document.createElement("div");welcome.className="stai-chat-message assistant";welcome.textContent="Hey! What would you like help with?";stream.appendChild(welcome);return;}
    for(const message of chatHistory){
      const bubble=document.createElement("div");bubble.className="stai-chat-message "+(message.role==="user"?"user":"assistant");
      const who=document.createElement("span");who.className="who";who.textContent=message.role==="user"?"YOU":"ASSISTANT · "+(message.provider||"AI");
      const body=document.createElement("div");body.textContent=message.text;bubble.append(who,body);stream.appendChild(bubble);
    }
    stream.scrollTop=stream.scrollHeight;
  }
  const fileList=panel.querySelector(".stai-file-list"),fileCount=panel.querySelector(".stai-file-count"),fileStatus=panel.querySelector(".stai-file-status");
  const imageList=panel.querySelector(".stai-image-list"),imageCount=panel.querySelector(".stai-image-count"),imageStatus=panel.querySelector(".stai-image-status");
  panel.querySelector(".stai-file-choose").addEventListener("click",()=>{fileInput.click();});
  panel.querySelector(".stai-image-choose").addEventListener("click",()=>{imageInput.click();});
  let attachedDocuments=[];
  let attachedImages=[];
  const promptField=panel.querySelector(".stai-prompt");
  const PROMPT_STORAGE_KEY="stai-saved-prompt-v1";
  try{const savedPrompt=localStorage.getItem(PROMPT_STORAGE_KEY);if(savedPrompt!==null)promptField.value=savedPrompt;}catch(_){}
  promptField.addEventListener("input",()=>{try{localStorage.setItem(PROMPT_STORAGE_KEY,promptField.value);}catch(_){}});
  const MAX_FILE_BYTES=12*1024*1024,MAX_DOCUMENT_CHARS=60000;
  function loadScript(src,ready){
    return new Promise((resolve,reject)=>{
      if(ready()){resolve();return;}
      const existing=[...document.scripts].find(x=>x.src===src);
      const script=existing||document.createElement("script");
      if(!existing){script.src=src;script.async=true;document.head.appendChild(script);}
      script.addEventListener("load",()=>ready()?resolve():reject(new Error("Document parser did not initialize.")),{once:true});
      script.addEventListener("error",()=>reject(new Error("Could not load a document parser. Check your connection.")),{once:true});
    });
  }
  async function parseDocument(file){
    if(file.size>MAX_FILE_BYTES)throw new Error(file.name+" exceeds the 12 MB per-file limit.");
    const ext=(file.name.split(".").pop()||"").toLowerCase();
    if(["txt","md","csv","json","xml","html","log"].includes(ext))return await file.text();
    if(ext==="pdf"){
      await loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",()=>!!window.pdfjsLib);
      window.pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      const pdf=await window.pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;let pages=[];
      for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i),content=await page.getTextContent();pages.push("[Page "+i+"] "+content.items.map(x=>x.str||"").join(" "));}
      return pages.join("\n\n");
    }
    if(ext==="docx"){
      await loadScript("https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js",()=>!!window.mammoth);
      const result=await window.mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});return result.value;
    }
    if(["xlsx","xls"].includes(ext)){
      await loadScript("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js",()=>!!window.XLSX);
      const book=window.XLSX.read(await file.arrayBuffer(),{type:"array"});return book.SheetNames.map(name=>"SHEET: "+name+"\n"+window.XLSX.utils.sheet_to_csv(book.Sheets[name])).join("\n\n");
    }
    throw new Error(file.name+" has an unsupported file type.");
  }
  function renderAttachedFiles(){
    fileCount.textContent=attachedDocuments.length+" file"+(attachedDocuments.length===1?"":"s");
    fileList.textContent=attachedDocuments.length?attachedDocuments.map(x=>"• "+x.name+" ("+x.text.length.toLocaleString()+" characters)").join("\n"):"No files attached.";
  }
  fileInput.addEventListener("change",async()=>{
    const incoming=[...fileInput.files];fileInput.value="";
    if(!incoming.length)return;
    fileInput.disabled=true;fileStatus.textContent="Reading "+incoming.length+" file(s)…";
    for(const file of incoming){
      if(attachedDocuments.some(x=>x.name===file.name)){fileStatus.textContent=file.name+" is already attached.";continue;}
      try{const textContent=await parseDocument(file);if(!textContent.trim())throw new Error(file.name+" has no extractable text. Scanned PDFs may need OCR.");attachedDocuments.push({name:file.name,text:textContent});}
      catch(error){fileStatus.textContent=error.message||String(error);}
    }
    renderAttachedFiles();
    if(attachedDocuments.length)fileStatus.textContent="Ready. Attached text will be sent with your next question.";
    fileInput.disabled=false;
  });
  panel.querySelector(".stai-file-clear").addEventListener("click",()=>{attachedDocuments=[];renderAttachedFiles();fileStatus.textContent="All attached files cleared.";});

  function setStatus(v){status().textContent=v;}
  function renderAttachedImages(){
    imageCount.textContent=attachedImages.length+" images";
    imageList.textContent=attachedImages.length?attachedImages.map(x=>"• "+x.name).join("\n"):"No images attached.";
  }
  imageInput.addEventListener("change",async()=>{
    const incoming=[...imageInput.files];imageInput.value="";
    if(!incoming.length)return;
    imageInput.disabled=true;imageStatus.textContent="Preparing images…";
    for(const file of incoming){
      if(attachedImages.length>=6){imageStatus.textContent="Maximum of 6 images.";break;}
      if(attachedImages.some(x=>x.name===file.name))continue;
      if(!file.type.startsWith("image/"))continue;
      if(file.size>10*1024*1024){imageStatus.textContent=file.name+" exceeds the 10 MB limit.";continue;}
      try{
        const bitmap=await createImageBitmap(file);
        const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
        const canvas=document.createElement("canvas");
        canvas.width=Math.max(1,Math.round(bitmap.width*scale));
        canvas.height=Math.max(1,Math.round(bitmap.height*scale));
        canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);
        bitmap.close();
        attachedImages.push({name:file.name,data:canvas.toDataURL("image/jpeg",0.84)});
      }catch(error){imageStatus.textContent=error.message||String(error);}
    }
    renderAttachedImages();
    imageStatus.textContent=attachedImages.length?"Ready. Images will be included with your next prompt.":"No supported images added.";
    imageInput.disabled=false;
  });
  panel.querySelector(".stai-image-clear").addEventListener("click",()=>{
    attachedImages=[];renderAttachedImages();imageStatus.textContent="All additional images cleared.";
  });

  function stopAuto(){if(timer){clearInterval(timer);timer=null;}}
  function stopCapture(){stopAuto();if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}if(video){video.srcObject=null;video.remove();video=null;}setStatus("Screen sharing stopped.");shareButton.textContent="Start screen share";}
  async function startCapture(){
    if(stream){stopCapture();return;}
    if(startingCapture)return;
    if(!navigator.mediaDevices?.getDisplayMedia){setStatus("Screen sharing is not supported here. Use recent desktop Chrome or Edge.");return;}
    startingCapture=true;
    try{
      setStatus("Choose the screen, window, or browser tab you want to share…");
      // Request screen capture first. PiP can consume transient user activation,
      // which otherwise makes getDisplayMedia fail intermittently on first click.
      // Both calls are still started synchronously from the original button gesture.
      const captureTask=navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:5,max:10}},audio:false,preferCurrentTab:false,selfBrowserSurface:"exclude",surfaceSwitching:"include",monitorTypeSurfaces:"include"});
      const pipTask=openFloatingWindow();
      stream=await captureTask;
      await pipTask;
      video=document.createElement("video");video.muted=true;video.playsInline=true;video.srcObject=stream;
      await video.play();
      const track=stream.getVideoTracks()[0];
      if(!track)throw new Error("The selected source did not provide a video track. Try sharing the screen or a window.");
      track.addEventListener("ended",stopCapture,{once:true});
      shareButton.textContent="Stop sharing";setStatus("Screen shared · press Analyze for an answer.");
    }catch(error){
      if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}
      if(video){video.srcObject=null;video.remove();video=null;}
      shareButton.textContent="Start screen share";
      setStatus(error?.name==="NotAllowedError"?"Screen sharing was cancelled or permission was denied. Click Start screen share and choose a source.":error?.name==="NotReadableError"?"Chrome could not access that source. Close other apps or tabs using it, then try again.":"Could not start screen sharing: "+(error.message||error));
    }finally{startingCapture=false;}
  }
  function captureFrame(){
    if(!stream||!video||!video.videoWidth)throw new Error("Start screen sharing first.");
    const scale=Math.min(1,1280/video.videoWidth), canvas=document.createElement("canvas");
    canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
    canvas.getContext("2d",{alpha:false}).drawImage(video,0,0,canvas.width,canvas.height);
    return canvas.toDataURL("image/jpeg",0.78);
  }
  async function analyze(options={}){
    if(busy)return;busy=true;analyzeButton.disabled=true;
    const order=["zai","groq","openrouter","cohere","mixlayer","sensenova","moondream","vlmrun","unorouter","cloudflare"];
    const names={zai:"Z.AI",groq:"Groq",openrouter:"OpenRouter",cohere:"Cohere",mixlayer:"Mixlayer",sensenova:"SenseNova",moondream:"Moondream",vlmrun:"VLM Run",unorouter:"UnoRouter",cloudflare:"Cloudflare"};
    try{
      let image=null;
      if(stream&&video&&video.videoWidth)image=captureFrame();
      if(!image&&!attachedDocuments.length&&!attachedImages.length&&!promptField.value.trim())throw new Error("Type a message, attach a file or image, or start screen sharing first.");
      setStatus(image?"Capturing screen and preparing files…":"Preparing attached files…");
      let prompt=panel.querySelector(".stai-prompt").value.trim()||"Analyze the shared screen and attached material. Describe what is visible and help me with the task.";
      const documents=[];
      const images=attachedImages.map(item=>item.data);
      if(attachedDocuments.length){
        let remaining=MAX_DOCUMENT_CHARS;
        for(const file of attachedDocuments){
          if(remaining<=0)break;
          const textContent=file.text.slice(0,remaining);
          documents.push({name:file.name,text:textContent});
          remaining-=textContent.length;
        }
        if(!documents.length)throw new Error("The attached files contain no text to send.");
      }
      let first=0;
      const requestedProvider=options.provider||providerSelect.value;
      if(requestedProvider!=="auto"&&order.includes(requestedProvider))first=order.indexOf(requestedProvider);
      else try{const savedNext=localStorage.getItem("stai-next-provider");if(order.includes(savedNext))first=order.indexOf(savedNext);}catch(_){}
      const failures=[];
      const maxAttempts=requestedProvider==="auto"?order.length:1;
      for(let attempt=0;attempt<maxAttempts;attempt++){
        const provider=order[(first+attempt)%order.length];
        setStatus("Trying "+names[provider]+(attempt?" after the previous provider rejected the request…":"…"));
        try{
          const response=await fetch(ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({provider,image,prompt,documents,images})});
          if(!response.ok){
            let detail="HTTP "+response.status;
            try{const d=await response.json();detail=d.error||detail;if(d.details)detail+=" · "+d.details;}catch(_){}
            throw new Error(detail);
          }
          let output="";
          if((response.headers.get("content-type")||"").includes("application/json")){
            const d=await response.json();
            if(d.error)throw new Error(d.error+(d.details?" · "+d.details:""));
            output=d.text||d.answer||"";
            if(!output)throw new Error("Provider returned an empty response.");
          }else{
            const reader=response.body.getReader(),decoder=new TextDecoder();let buffer="",streamError="";
            while(true){
              const part=await reader.read();if(part.done)break;
              buffer+=decoder.decode(part.value,{stream:true});
              const lines=buffer.split("\n");buffer=lines.pop()||"";
              for(const line of lines){
                const t=line.trim();if(!t.startsWith("data:"))continue;
                const payload=t.slice(5).trim();if(!payload||payload==="[DONE]")continue;
                try{
                  const e=JSON.parse(payload);
                  if(e.error)streamError=typeof e.error==="string"?e.error:JSON.stringify(e.error);
                  const piece=e.choices?.[0]?.delta?.content,full=e.choices?.[0]?.message?.content;
                  if(typeof piece==="string")output+=piece;
                  if(typeof full==="string")output+=full;
                }catch(_){}
              }
            }
            if(streamError)throw new Error(streamError);
            if(!output.trim())throw new Error("Provider returned an empty response.");
          }
          chatHistory.push({role:"user",provider:names[provider],text:prompt},{role:"assistant",provider:names[provider],text:output});
          if(chatHistory.length>40)chatHistory.splice(0,chatHistory.length-40);
          renderChat();
          promptField.value="";
          try{localStorage.setItem(PROMPT_STORAGE_KEY,"");}catch(_){}
          localStorage.setItem("stai-next-provider",order[(order.indexOf(provider)+1)%order.length]);
          const next=names[order[(order.indexOf(provider)+1)%order.length]];
          setStatus("Analysis complete · "+names[provider]+". Next request starts with "+next+".");
          return;
        }catch(error){
          failures.push(names[provider]+": "+(error.message||String(error)));
          if(attempt<order.length-1)setStatus(names[provider]+" rejected the request. Automatically trying "+names[order[(first+attempt+1)%order.length]]+"…");
        }
      }
      throw new Error("All AI providers rejected or failed. "+failures.join(" | "));
    }catch(error){chatHistory.push({role:"assistant",provider:"Error",text:error.message||String(error)});renderChat();setStatus("The request could not be completed.");}
    finally{busy=false;analyzeButton.disabled=false;}
  }
  async function openFloatingWindow(){
    if(!("documentPictureInPicture" in window)){
      panel.classList.add("stai-open");
      setStatus("Automatic floating is not supported in this browser; the compact corner panel stays on this page. Desktop Chrome or Edge supports floating.");
      return;
    }
    try{
      if(pipWindow&&!pipWindow.closed){pipWindow.focus();return;}
      pipWindow=await window.documentPictureInPicture.requestWindow({width:350,height:470});
      pipWindow.document.addEventListener("keydown",handleShortcut);
      pipWindow.document.head.appendChild(host.querySelector("style").cloneNode(true));
      const style=document.createElement("style");
      style.textContent="#stai-panel{position:relative!important;inset:auto!important;display:flex!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;margin:0!important}#stai-panel.stai-fullscreen{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:100vw!important;max-height:100vh!important;border:0!important;border-radius:0!important;z-index:2147483646!important}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#101923}#stai-panel .stai-head{position:sticky;top:0}";
      pipWindow.document.head.appendChild(style);
      // The file input must live in the same document as its button. Browsers
      // block file-picker activation when a PiP button clicks an input in the
      // opener document, even when the click handler itself is valid.
      pipWindow.document.body.appendChild(panel);
      pipWindow.document.body.appendChild(fileInput);
      pipWindow.document.body.appendChild(imageInput);
      pipWindow.addEventListener("pagehide",()=>{
        const closedWindow=pipWindow;
        pipWindow=null;
        // Restore both nodes to the main page so uploads still work after PiP closes.
        if(host.isConnected){
          host.appendChild(fileInput);
          host.appendChild(imageInput);
          host.appendChild(panel);
        }
        panel.classList.remove("stai-open");
      },{once:true});
      setStatus("Screen AI is floating. Switch tabs while sharing.");
    }catch(error){pipWindow=null;panel.classList.add("stai-open");setStatus("Automatic floating was blocked; the compact corner panel remains here. "+(error.message||error));}
  }
  function handleShortcut(event){
    if(event.altKey&&event.key.toLowerCase()==="p"&&!event.ctrlKey&&!event.metaKey&&!event.repeat){
      event.preventDefault();event.stopPropagation();
      if(pipWindow&&!pipWindow.closed){panel.classList.toggle("stai-fullscreen");pipWindow.focus();return;}
      panel.classList.add("stai-open");panel.classList.toggle("stai-fullscreen");
      return;
    }
    if(event.ctrlKey||event.metaKey||event.altKey||event.repeat)return;
    const target=event.target;
    if(target&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))return;
    const key=event.key.toLowerCase(),isOpen=panel.classList.contains("stai-open")||(pipWindow&&!pipWindow.closed);
    if(key==="o"){event.preventDefault();if(pipWindow&&!pipWindow.closed)pipWindow.focus();else panel.classList.toggle("stai-open");return;}
    if(!isOpen)return;
    const actions={s:()=>shareButton.click(),a:()=>analyzeButton.click(),x:()=>panel.querySelector(".stai-close").click()};
    if(actions[key]){event.preventDefault();actions[key]();}
  }
  document.addEventListener("keydown",handleShortcut);
  panel.addEventListener("keydown",event=>{
    if((event.ctrlKey||event.metaKey)&&event.key==="Enter"){event.preventDefault();analyze();}
  });
  panel.querySelector(".stai-chat-clear").addEventListener("click",()=>{chatHistory.length=0;renderChat();});
  $("#stai-launcher").addEventListener("click",()=>{
    if(pipWindow&&!pipWindow.closed)pipWindow.focus();
    else panel.classList.toggle("stai-open");
  });
  panel.querySelector(".stai-close").addEventListener("click",()=>{if(pipWindow&&!pipWindow.closed)pipWindow.close();panel.classList.remove("stai-open");});
  shareButton.addEventListener("click",startCapture);analyzeButton.addEventListener("click",analyze);
  autoCheck.addEventListener("change",()=>{stopAuto();if(autoCheck.checked){if(!stream){autoCheck.checked=false;setStatus("Start screen sharing before enabling automatic analysis.");return;}analyze();timer=setInterval(analyze,5000);setStatus("Automatic analysis is on · every 5 seconds.");}else setStatus("Automatic analysis is off.");});
  window.addEventListener("pagehide",stopCapture);
})();