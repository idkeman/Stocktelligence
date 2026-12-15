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
      #stai-panel .stai-foot{padding:0 12px 10px;color:#7f98a3;font-size:9px}
      #stai-panel .stai-auto{display:flex;gap:7px;align-items:center;padding:0 12px 8px;color:#a9bbc3;font-size:10px}
      @media(max-width:500px){#stai-panel{right:8px;bottom:70px;width:calc(100vw - 16px)}#stai-launcher{right:12px;bottom:12px}}
    </style>
    <button id="stai-launcher" type="button">✳ Screen AI</button>
    <section id="stai-panel" aria-label="Screen AI floating assistant">
      <div class="stai-head"><div><strong>Screen AI</strong><small>Browser-native floating assistant</small></div><button class="stai-close" type="button" aria-label="Close">×</button></div>
      <div class="stai-actions"><button class="stai-btn stai-primary stai-share" type="button">Start screen share</button><button class="stai-btn stai-analyze" type="button">Analyze now</button><button class="stai-btn stai-popout" type="button">Pop out</button></div>
      <div class="stai-status" role="status">Open the floating window, then start sharing your screen.</div>
      <div style="padding:0 11px 8px"><button class="stai-btn stai-accept" type="button" style="width:100%;border-color:#8a7541;background:#352d1b;color:#f4d98a">Accept Llama License</button><div class="stai-accept-status" role="status" style="padding:5px 2px 0;color:#a9bbc3;font-size:10px">One-time Cloudflare model agreement. Click only if you accept the terms.</div></div>
      <textarea class="stai-prompt" aria-label="AI prompt">Look at my shared screen. Describe what is happening and help me with the task I am working on. Be specific and use the visible content.</textarea>
      <label class="stai-auto"><input class="stai-auto-check" type="checkbox"> Analyze automatically every 5 seconds</label>
      <div class="stai-answer" aria-live="polite">Your screen analysis will appear here.</div>
      <div class="stai-foot">Screen capture starts only after you approve Chrome's sharing prompt. Stop sharing at any time with Chrome's sharing controls.</div>
    </section>`;
  document.body.appendChild(host);
  const $=s=>host.querySelector(s), panel=$("#stai-panel"), status=()=>panel.querySelector(".stai-status"), answer=()=>panel.querySelector(".stai-answer");
  const shareButton=panel.querySelector(".stai-share"), analyzeButton=panel.querySelector(".stai-analyze"), autoCheck=panel.querySelector(".stai-auto-check");
  const acceptButton=panel.querySelector(".stai-accept"), acceptStatus=panel.querySelector(".stai-accept-status");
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
    try{
      setStatus("Capturing a frame and asking the AI…");
      const nextProvider=localStorage.getItem("stai-next-provider")||"groq";
      const provider=nextProvider;
      const order=["groq","openrouter","cloudflare"];
      localStorage.setItem("stai-next-provider",order[(order.indexOf(provider)+1)%order.length]);
      const providerName=provider==="groq"?"Groq":provider==="openrouter"?"OpenRouter":"Cloudflare";
      const nextName=provider==="groq"?"OpenRouter":provider==="openrouter"?"Cloudflare":"Groq";
      setStatus("Sending this request to "+providerName+"…");
      const response=await fetch(ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({provider,image:captureFrame(),prompt:panel.querySelector(".stai-prompt").value.trim()||"Describe what is visible on my screen."})});
      if(!response.ok){let detail="AI request failed ("+response.status+").";try{const d=await response.json();detail=d.error||detail;if(d.details)detail+="\n"+d.details;}catch(_){}throw new Error(detail);}
      if((response.headers.get("content-type")||"").includes("application/json")){
        const d=await response.json();answer().textContent=d.text||d.answer||d.error||JSON.stringify(d);
      }else{
        const reader=response.body.getReader(),decoder=new TextDecoder();let buffer="",output="";
        while(true){const part=await reader.read();if(part.done)break;buffer+=decoder.decode(part.value,{stream:true});const lines=buffer.split("\n");buffer=lines.pop()||"";for(const line of lines){const t=line.trim();if(!t.startsWith("data:"))continue;const payload=t.slice(5).trim();if(!payload||payload==="[DONE]")continue;try{const e=JSON.parse(payload),piece=e.choices?.[0]?.delta?.content,full=e.choices?.[0]?.message?.content;if(typeof piece==="string")output+=piece;if(typeof full==="string")output+=full;}catch(_){}}}
        answer().textContent=output||"The AI returned an empty response.";
      }
      setStatus("Analysis complete · "+providerName+". Next request: "+nextName+".");
    }catch(error){answer().textContent="Screen AI error: "+(error.message||String(error));setStatus("Analysis failed. Check screen sharing and the AI backend.");}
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
      pipWindow.addEventListener("pagehide",()=>{pipWindow=null;if(host.isConnected)host.appendChild(panel);panel.classList.remove("stai-open");},{once:true});
      setStatus("Floating AI is open. Switch to other Chrome tabs now.");
    }catch(error){setStatus("Could not open floating window: "+(error.message||error));panel.classList.add("stai-open");}
  }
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