(() => {
  "use strict";
  if (window.__stocktelligenceWebScreenAI) return;
  window.__stocktelligenceWebScreenAI = true;
  const ENDPOINT = "https://rupaykpylimgskzioapx.supabase.co/functions/v1/smooth-service";
  let stream=null, video=null, busy=false, timer=null, pipWindow=null;
  const host=document.createElement("div");
  host.id="stocktelligence-screen-ai";
  host.innerHTML = `
    <style>
      #stai-launcher{position:fixed;right:22px;bottom:22px;z-index:2147483000;border:1px solid #318b7b;border-radius:999px;padding:12px 17px;background:#147a6b;color:#fff;font:700 13px system-ui;box-shadow:0 8px 28px #0005;cursor:pointer}
      #stai-panel{position:fixed;right:22px;bottom:76px;z-index:2147483000;width:360px;height:490px;max-width:calc(100vw - 24px);max-height:calc(100vh - 100px);display:none;flex-direction:column;overflow:hidden;border:1px solid #31505b;border-radius:15px;background:#101923;color:#eaf2f5;box-shadow:0 18px 55px #0009;font:12px/1.45 system-ui}
      #stai-panel.stai-open{display:flex} #stai-panel *{box-sizing:border-box}
      #stai-panel .stai-head{display:flex;justify-content:space-between;align-items:center;padding:13px 14px;background:#172832;border-bottom:1px solid #2b424d}
      #stai-panel .stai-head strong{font-size:14px} #stai-panel .stai-head small{display:block;color:#9ab0bb;font-size:10px;margin-top:2px}
      #stai-panel button{cursor:pointer;font:700 11px system-ui} #stai-panel .stai-close{border:0;background:transparent;color:#b7c7cf;font-size:21px}
      #stai-panel .stai-actions{display:flex;gap:7px;padding:10px 11px 6px}
      #stai-panel .stai-btn{flex:1;min-height:34px;border:1px solid #38525d;border-radius:7px;background:#1c303a;color:#e7f1f4;padding:7px}
      #stai-panel .stai-primary{background:#147a6b;border-color:#238d7b;color:white}
      #stai-panel .stai-status{min-height:27px;padding:4px 12px;color:#9eb2bc;font-size:10px}
      #stai-panel .stai-prompt{margin:3px 11px 8px;min-height:58px;max-height:95px;resize:vertical;padding:9px;border:1px solid #314954;border-radius:7px;background:#0b131a;color:#eaf2f5;font:11px/1.45 system-ui}
      #stai-panel .stai-answer{flex:1;min-height:70px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;margin:0 11px 10px;padding:10px;border:1px solid #293f49;border-radius:8px;background:#0b131a;color:#dce9ed;font-size:11px}
      #stai-panel .stai-files{margin:0 11px 8px;padding:8px;border:1px solid #314954;border-radius:7px;background:#101e27}
      #stai-panel .stai-files-title{display:flex;justify-content:space-between;margin-bottom:6px;color:#dce9ed;font-size:10px;font-weight:700}
      #stai-panel .stai-files-help{display:block;color:#8fa6b0;font-size:9px;margin-bottom:7px}
      #stai-panel .stai-file-controls{display:flex;gap:6px;align-items:center}
      #stai-panel .stai-file-pick{display:inline-flex;align-items:center;min-height:28px;padding:5px 8px;border:1px solid #42616d;border-radius:6px;background:#1c303a;color:#e7f1f4;font-size:9px;font-weight:700;cursor:pointer}
      #stai-panel .stai-file-input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
      #stai-panel .stai-file-clear{border:0;background:transparent;color:#9eb2bc;font-size:9px}
      #stai-panel .stai-file-list{max-height:62px;overflow:auto;margin-top:5px;color:#b9cbd2;font-size:9px;white-space:pre-wrap;overflow-wrap:anywhere}
      #stai-panel .stai-file-status{color:#91b9ae;font-size:9px;margin-top:4px}
      #stai-panel .stai-foot{padding:0 12px 10px;color:#7f98a3;font-size:9px}
      #stai-panel .stai-auto{display:flex;gap:7px;align-items:center;padding:0 12px 8px;color:#a9bbc3;font-size:10px}
      #stai-panel .stai-shortcuts{position:absolute;right:8px;top:58px;bottom:9px;width:82px;padding:9px 7px;border:1px solid #2b424d;border-radius:8px;background:#14232c;z-index:2;overflow:auto}
      #stai-panel .stai-shortcuts strong{display:block;color:#a9bbc3;font-size:9px;letter-spacing:.08em;margin-bottom:7px}
      #stai-panel .stai-shortcut{display:flex;align-items:center;gap:5px;margin:7px 0;color:#c5d4da;font-size:9px;line-height:1.2}
      #stai-panel .stai-shortcut kbd{display:inline-flex;align-items:center;justify-content:center;min-width:19px;height:19px;border:1px solid #58717b;border-radius:4px;background:#203640;color:#fff;font:700 10px system-ui}
      #stai-panel .stai-actions,#stai-panel .stai-status,#stai-panel .stai-prompt,#stai-panel .stai-auto,#stai-panel .stai-answer,#stai-panel .stai-foot,#stai-panel .stai-accept-wrap,#stai-panel .stai-files{margin-right:94px}
      #stai-panel .stai-actions{gap:4px} #stai-panel .stai-actions .stai-btn{padding:5px 3px;font-size:9px}
      #stai-panel{overflow:auto}
      #stai-panel .stai-movable{position:relative;flex:0 0 auto;min-width:90px;min-height:28px;resize:both;overflow:auto;scrollbar-width:thin}
      #stai-panel .stai-prompt-widget{margin:3px 94px 8px 11px;min-width:120px;min-height:70px;width:calc(100% - 105px)}
      #stai-panel .stai-prompt-widget .stai-prompt{display:block;width:100%;margin:0;min-height:58px}
      #stai-panel .stai-move-grip{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:flex-end;height:16px;margin:-2px 0 2px;color:#8da7b2;font:700 9px system-ui;cursor:move;touch-action:none;user-select:none}
      #stai-panel .stai-move-grip::after{content:"⠿ MOVE / RESIZE";padding:1px 5px;border:1px solid #38525d;border-radius:4px;background:#172832}
      #stai-panel .stai-file-input{display:block;position:static;width:100%;height:30px;max-width:100%;opacity:1;pointer-events:auto;appearance:auto;color:#c8d8de;font:10px system-ui}
      #stai-panel .stai-file-choose{display:none}
      #stai-panel .stai-files{min-height:110px}
      @media(max-width:500px){#stai-panel{right:8px;bottom:70px;width:calc(100vw - 16px)}#stai-launcher{right:12px;bottom:12px}}
    </style>
    <button id="stai-launcher" type="button">✳ Screen AI</button>
    <section id="stai-panel" aria-label="Screen AI floating assistant">
      <div class="stai-head"><div><strong>Screen AI</strong><small>Browser-native floating assistant</small></div><button class="stai-close" type="button" aria-label="Close">×</button></div>
      <aside class="stai-shortcuts" aria-label="Keyboard shortcuts"><strong>KEYBINDS</strong><div class="stai-shortcut"><kbd>O</kbd> Open / hide</div><div class="stai-shortcut"><kbd>S</kbd> Share</div><div class="stai-shortcut"><kbd>A</kbd> Analyze</div><div class="stai-shortcut"><kbd>P</kbd> Pop out</div><div class="stai-shortcut"><kbd>L</kbd> License</div><div class="stai-shortcut"><kbd>X</kbd> Close</div></aside>
      <div class="stai-actions"><button class="stai-btn stai-primary stai-share" type="button">Start screen share</button><button class="stai-btn stai-analyze" type="button">Analyze now</button><button class="stai-btn stai-popout" type="button">Pop out</button></div>
      <div class="stai-status" role="status">Open the floating window, then start sharing your screen.</div>
      <div class="stai-accept-wrap" style="padding:0 11px 8px"><button class="stai-btn stai-accept" type="button" style="width:100%;border-color:#8a7541;background:#352d1b;color:#f4d98a">Accept Llama License</button><div class="stai-accept-status" role="status" style="padding:5px 2px 0;color:#a9bbc3;font-size:10px">One-time Cloudflare model agreement. Click only if you accept the terms.</div></div>
      <textarea class="stai-prompt" aria-label="AI prompt">Look at my shared screen. Describe what is happening and help me with the task I am working on. Be specific and use the visible content.</textarea>
      <section class="stai-files" aria-label="Files for AI analysis">
        <div class="stai-files-title"><span>ATTACH FILES FOR ANALYSIS</span><span class="stai-file-count">0 files</span></div>
        <small class="stai-files-help">Add PDFs, Word documents, spreadsheets, CSV, text, Markdown, or JSON. The AI reads their contents with your question.</small>
        <div class="stai-file-controls"><button class="stai-file-pick stai-file-choose" type="button">＋ Choose files</button><input class="stai-file-input" type="file" multiple accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.md,.json,.xml,.html,.log"><button class="stai-file-clear" type="button">Clear files</button></div>
        <div class="stai-file-list">No files attached.</div><div class="stai-file-status" role="status">Files are parsed in your browser before being sent for analysis.</div>
      </section>
      <label class="stai-auto"><input class="stai-auto-check" type="checkbox"> Analyze automatically every 5 seconds</label>
      <div class="stai-answer" aria-live="polite">Your screen analysis will appear here.</div>
      <div class="stai-foot">Screen capture starts only after you approve Chrome's sharing prompt. Stop sharing at any time with Chrome's sharing controls.</div>
    </section>`;
  document.body.appendChild(host);
  const $=s=>host.querySelector(s), panel=$("#stai-panel"), status=()=>panel.querySelector(".stai-status"), answer=()=>panel.querySelector(".stai-answer");
  const shareButton=panel.querySelector(".stai-share"), analyzeButton=panel.querySelector(".stai-analyze"), autoCheck=panel.querySelector(".stai-auto-check");
  const acceptButton=panel.querySelector(".stai-accept"), acceptStatus=panel.querySelector(".stai-accept-status");
  const fileInput=panel.querySelector(".stai-file-input"),fileList=panel.querySelector(".stai-file-list"),fileCount=panel.querySelector(".stai-file-count"),fileStatus=panel.querySelector(".stai-file-status");
  let attachedDocuments=[];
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
  // Use a visible native picker control: hidden-input activation can fail in Picture-in-Picture.
  panel.querySelector(".stai-file-choose").addEventListener("click",()=>{if(!fileInput.disabled){if(typeof fileInput.showPicker==="function")fileInput.showPicker();else fileInput.click();}});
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

  // Every section has its own drag handle and native resize corner. Save layout locally.
  const LAYOUT_KEY="stai-panel-layout-v1";
  let savedLayout={};try{savedLayout=JSON.parse(localStorage.getItem(LAYOUT_KEY)||"{}")||{};}catch(_){}
  // A textarea cannot contain a drag handle, so give the prompt its own movable wrapper.
  const promptWidget=document.createElement("div");promptWidget.className="stai-prompt-widget";
  promptField.parentNode.insertBefore(promptWidget,promptField);promptWidget.appendChild(promptField);
  const movableSections=[...panel.children].filter(el=>el.tagName!=="ASIDE"&&!el.classList.contains("stai-head"));
  function saveLayout(){try{localStorage.setItem(LAYOUT_KEY,JSON.stringify(savedLayout));}catch(_){}}
  function setupMovable(el,index){
    const key=el.classList[0]||("section-"+index),saved=savedLayout[key]||{};
    el.classList.add("stai-movable");
    const grip=document.createElement("div");grip.className="stai-move-grip";grip.setAttribute("aria-label","Drag to move this section");el.insertBefore(grip,el.firstChild);
    if(Number.isFinite(saved.x)&&Number.isFinite(saved.y))el.style.transform="translate("+saved.x+"px,"+saved.y+"px)";
    if(Number.isFinite(saved.w))el.style.width=saved.w+"px";
    if(Number.isFinite(saved.h))el.style.height=saved.h+"px";
    grip.addEventListener("pointerdown",event=>{
      if(event.button!==0)return;event.preventDefault();
      const startX=event.clientX,startY=event.clientY,initial=savedLayout[key]||{};
      const initialX=Number(initial.x)||0,initialY=Number(initial.y)||0;
      const move=e=>{const x=initialX+e.clientX-startX,y=initialY+e.clientY-startY;el.style.transform="translate("+x+"px,"+y+"px)";savedLayout[key]={...(savedLayout[key]||{}),x,y};};
      const view=el.ownerDocument.defaultView;
      const up=()=>{view.removeEventListener("pointermove",move);saveLayout();};
      view.addEventListener("pointermove",move);view.addEventListener("pointerup",up,{once:true});
    });
    const rememberSize=()=>{const r=el.getBoundingClientRect();savedLayout[key]={...(savedLayout[key]||{}),w:Math.round(r.width),h:Math.round(r.height)};saveLayout();};
    el.addEventListener("pointerup",rememberSize);
  }
  movableSections.forEach(setupMovable);
  function setStatus(v){status().textContent=v;}
  function stopAuto(){if(timer){clearInterval(timer);timer=null;}}
  function stopCapture(){stopAuto();if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}if(video){video.srcObject=null;video.remove();video=null;}setStatus("Screen sharing stopped.");shareButton.textContent="Start screen share";}
  async function startCapture(){
    if(stream){stopCapture();return;}
    if(!navigator.mediaDevices?.getDisplayMedia){setStatus("Screen sharing is not supported in this browser. Update Chrome and try again.");return;}
    try{
      setStatus("Choose the screen, window, or browser tab you want to share…");
      stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:5},audio:false,preferCurrentTab:false,selfBrowserSurface:"exclude",surfaceSwitching:"include",monitorTypeSurfaces:"include"});
      video=document.createElement("video");video.muted=true;video.playsInline=true;video.srcObject=stream;await video.play();
      stream.getVideoTracks()[0].addEventListener("ended",stopCapture,{once:true});
      shareButton.textContent="Stop sharing";setStatus("Screen is being shared. Press Analyze now for an answer.");
    }catch(error){stream=null;setStatus(error?.name==="NotAllowedError"?"Screen sharing was cancelled or permission was denied.":"Could not start screen sharing: "+(error.message||error));}
  }
  function captureFrame(){
    if(!stream||!video||!video.videoWidth)throw new Error("Start screen sharing first.");
    const scale=Math.min(1,1280/video.videoWidth), canvas=document.createElement("canvas");
    canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
    canvas.getContext("2d",{alpha:false}).drawImage(video,0,0,canvas.width,canvas.height);
    return canvas.toDataURL("image/jpeg",0.78);
  }
  async function analyze(){
    if(busy)return;busy=true;analyzeButton.disabled=true;
    const order=["groq","openrouter","cloudflare"];
    const names={groq:"Groq",openrouter:"OpenRouter",cloudflare:"Cloudflare"};
    try{
      let image=null;
      if(stream&&video&&video.videoWidth)image=captureFrame();
      if(!image&&!attachedDocuments.length)throw new Error("Start screen sharing or attach at least one file first.");
      setStatus(image?"Capturing screen and preparing files…":"Preparing attached files…");
      let prompt=panel.querySelector(".stai-prompt").value.trim()||"Analyze the supplied files and answer my question.";
      if(attachedDocuments.length){
        const allText=attachedDocuments.map((f,i)=>"\n\n===== DOCUMENT "+(i+1)+": "+f.name+" =====\n"+f.text).join("");
        const room=MAX_DOCUMENT_CHARS-prompt.length;
        if(room<1000)throw new Error("Your question is too long to include the attached files.");
        const included=allText.slice(0,room);
        prompt+="\n\nUse the attached document contents as source material. Compare relevant details, answer every part, cite filenames and page/sheet labels when available, and clearly state if information is missing.\n"+included;
        if(included.length<allText.length)prompt+="\n\n[Document text was shortened to fit the AI context limit; later content may be missing.]";
      }
      const saved=localStorage.getItem("stai-next-provider")||"groq";
      const first=Math.max(0,order.indexOf(saved));
      const failures=[];
      for(let attempt=0;attempt<order.length;attempt++){
        const provider=order[(first+attempt)%order.length];
        setStatus("Trying "+names[provider]+(attempt?" after the previous provider rejected the request…":"…"));
        try{
          const response=await fetch(ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({provider,image,prompt})});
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
          answer().textContent=output;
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
    }catch(error){answer().textContent="Screen AI error: "+(error.message||String(error));setStatus("All available providers failed, or screen capture could not start.");}
    finally{busy=false;analyzeButton.disabled=false;}
  }
  async function openFloatingWindow(){
    if(!("documentPictureInPicture" in window)){setStatus("This Chrome version does not support Document Picture-in-Picture. Update Chrome and try again.");panel.classList.add("stai-open");return;}
    try{
      if(pipWindow&&!pipWindow.closed){pipWindow.focus();return;}
      pipWindow=await window.documentPictureInPicture.requestWindow({width:380,height:510});
      const baseStyle=host.querySelector("style").cloneNode(true);
      pipWindow.document.head.appendChild(baseStyle);
      const style=document.createElement("style");
      style.textContent="#stai-panel{position:relative!important;inset:auto!important;display:flex!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;border:0!important;border-radius:0!important;box-shadow:none!important}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#101923}#stai-panel .stai-head{position:sticky;top:0}";
      pipWindow.document.head.appendChild(style);pipWindow.document.body.appendChild(panel);
      pipWindow.addEventListener("keydown",handleShortcut);
      pipWindow.addEventListener("pagehide",()=>{pipWindow=null;if(host.isConnected)host.appendChild(panel);panel.classList.remove("stai-open");},{once:true});
      setStatus("Floating AI is open. Switch to other Chrome tabs now.");
    }catch(error){setStatus("Could not open floating window: "+(error.message||error));panel.classList.add("stai-open");}
  }
  function handleShortcut(event){
    if(event.ctrlKey||event.metaKey||event.altKey||event.repeat)return;
    const target=event.target;
    if(target&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))return;
    const key=event.key.toLowerCase();
    const isOpen=panel.classList.contains("stai-open")||(pipWindow&&!pipWindow.closed);
    if(key==="o"){event.preventDefault();if(pipWindow&&!pipWindow.closed)pipWindow.focus();else panel.classList.toggle("stai-open");return;}
    if(!isOpen)return;
    const actions={s:()=>shareButton.click(),a:()=>analyzeButton.click(),p:()=>panel.querySelector(".stai-popout").click(),l:()=>acceptButton.click(),x:()=>panel.querySelector(".stai-close").click()};
    if(actions[key]){event.preventDefault();actions[key]();}
  }
  document.addEventListener("keydown",handleShortcut);
  $("#stai-launcher").addEventListener("click",()=>{
    if(pipWindow&&!pipWindow.closed)pipWindow.focus();
    else panel.classList.toggle("stai-open");
  });
  panel.querySelector(".stai-popout").addEventListener("click",openFloatingWindow);
  panel.querySelector(".stai-close").addEventListener("click",()=>{if(pipWindow&&!pipWindow.closed)pipWindow.close();panel.classList.remove("stai-open");});
  acceptButton.addEventListener("click",async()=>{
    if(acceptButton.disabled)return;
    acceptButton.disabled=true;acceptButton.textContent="Submitting agreement…";acceptStatus.textContent="Sending the one-time agreement request to Cloudflare…";
    try{
      const response=await fetch(ENDPOINT+"?accept_cloudflare_terms=cf-agree-7d9a2c61e84b43f0a6d1c8e529b7f304",{method:"GET",cache:"no-store"});
      const data=await response.json();
      if(!response.ok||data.accepted!==true){const detail=data.result?.errors?.map(e=>e.message).join("; ")||data.error||data.details||("HTTP "+response.status);throw new Error(detail);}
      acceptButton.textContent="Agreement accepted";acceptStatus.textContent="Cloudflare confirmed the agreement. You can now test the Cloudflare Screen AI provider.";
      setStatus("Cloudflare Llama agreement accepted successfully.");
    }catch(error){acceptButton.disabled=false;acceptButton.textContent="Retry Llama License Acceptance";acceptStatus.textContent="Acceptance was not confirmed: "+(error.message||String(error));setStatus("Cloudflare agreement request failed.");}
  });
  shareButton.addEventListener("click",startCapture);analyzeButton.addEventListener("click",analyze);
  autoCheck.addEventListener("change",()=>{stopAuto();if(autoCheck.checked){if(!stream){autoCheck.checked=false;setStatus("Start screen sharing before enabling automatic analysis.");return;}analyze();timer=setInterval(analyze,5000);setStatus("Automatic analysis is on · every 5 seconds.");}else setStatus("Automatic analysis is off.");});
  window.addEventListener("pagehide",stopCapture);
})();