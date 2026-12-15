(() => {
  if (document.getElementById("__stocktelligence_screen_ai_host")) return;

  const host = document.createElement("div");
  host.id = "__stocktelligence_screen_ai_host";
  host.style.cssText = "all:initial;position:fixed;right:20px;bottom:20px;z-index:2147483647;width:0;height:0;";
  (document.documentElement || document.body).appendChild(host);
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `
    <style>
      *{box-sizing:border-box}
      .launcher{position:fixed;right:0;bottom:0;display:flex;align-items:center;gap:8px;padding:11px 15px;border:1px solid #397b73;border-radius:999px;background:linear-gradient(135deg,#1b8878,#17685f);color:#effffb;font:700 12px system-ui;box-shadow:0 8px 28px #0008;cursor:pointer}
      .panel{position:fixed;right:0;bottom:54px;display:none;flex-direction:column;width:min(380px,calc(100vw - 28px));height:min(510px,calc(100vh - 90px));overflow:hidden;border:1px solid #2b4652;border-radius:14px;background:#101923;color:#e9f0f7;font:12px system-ui;box-shadow:0 18px 60px #000b}
      .panel.open{display:flex}
      header{display:flex;justify-content:space-between;align-items:center;padding:13px 14px;background:#14232c;border-bottom:1px solid #263b47}
      header strong{font-size:13px} header small{display:block;margin-top:3px;color:#91a6b4;font-size:10px}
      button{font:700 11px system-ui;cursor:pointer}
      .close{border:0;background:none;color:#a9bac5;font-size:23px}
      .actions{display:flex;gap:8px;padding:11px 12px 7px}
      .action{flex:1;min-height:34px;padding:8px;border:1px solid #35515c;border-radius:7px;background:#1a2b36;color:#dce8ee}
      .primary{border-color:#248d7a;background:#16806f;color:white}
      .status{padding:4px 13px 8px;color:#9bafbb;font-size:10px;min-height:28px}
      label{display:flex;align-items:center;gap:7px;padding:2px 13px 8px;color:#a9bac5;font-size:10px}
      textarea{min-height:68px;max-height:110px;resize:vertical;margin:0 12px 8px;padding:9px;border:1px solid #2b4350;border-radius:7px;background:#0b131b;color:#e9f0f7;font:11px/1.5 system-ui}
      .answer{flex:1;min-height:60px;overflow:auto;margin:0 12px 11px;padding:11px;border:1px solid #263b47;border-radius:8px;background:#0b131b;color:#dce8ee;font-size:11px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}
      .foot{padding:0 13px 11px;color:#748b99;font-size:9px}
      @media(max-width:500px){.panel{right:0;width:calc(100vw - 8px)}}
    </style>
    <button class="launcher" type="button">✳ Screen AI</button>
    <section class="panel" aria-label="Screen AI">
      <header><div><strong>Screen AI</strong><small>Follows your active Chrome tab</small></div><button class="close" aria-label="Close">×</button></header>
      <div class="actions"><button class="action primary analyze">Analyze this tab</button><button class="action clear">Clear</button></div>
      <div class="status" role="status">Ready. Switch tabs; this assistant stays in the same screen position.</div>
      <label><input class="auto" type="checkbox"> Analyze automatically every 5 seconds</label>
      <textarea class="prompt">Analyze this webpage. Explain what is visible and help me with what I'm doing.</textarea>
      <div class="answer" aria-live="polite">Press “Analyze this tab” to inspect the currently active page.</div>
      <div class="foot">Only the visible tab is captured when you request an analysis. No continuous recording.</div>
    </section>`;
  const $ = selector => root.querySelector(selector);
  const panel = $(".panel"), status = $(".status"), answer = $(".answer"), analyze = $(".analyze"), auto = $(".auto");
  let timer = null, busy = false, lastRun = 0;
  $(".launcher").addEventListener("click", () => panel.classList.toggle("open"));
  $(".close").addEventListener("click", () => panel.classList.remove("open"));
  $(".clear").addEventListener("click", () => answer.textContent = "");
  function stopTimer(){ if(timer){clearInterval(timer);timer=null;} }
  async function runAnalysis(){
    if(busy)return;
    busy=true;analyze.disabled=true;status.textContent="Capturing this tab and analyzing…";answer.textContent="";
    try{
      const result=await chrome.runtime.sendMessage({type:"SCREEN_AI_ANALYZE",prompt:$(".prompt").value.trim()||"Describe this webpage."});
      if(!result?.ok)throw new Error(result?.error||"Analysis failed.");
      answer.textContent=result.text;status.textContent="Analysis complete · "+new URL(result.page).hostname;
    }catch(error){answer.textContent="Screen AI error: "+(error.message||String(error));status.textContent="Could not analyze this tab.";}
    finally{busy=false;analyze.disabled=false;lastRun=Date.now();}
  }
  analyze.addEventListener("click",runAnalysis);
  auto.addEventListener("change",()=>{
    stopTimer();
    if(auto.checked){runAnalysis();timer=setInterval(()=>{if(Date.now()-lastRun>=4800)runAnalysis();},5000);status.textContent="Automatic analysis is on · every 5 seconds.";}
    else status.textContent="Automatic analysis is off. Analyze only when you press the button.";
  });
  window.addEventListener("pagehide",stopTimer);
})();
