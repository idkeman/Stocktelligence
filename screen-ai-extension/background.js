const ENDPOINT = "https://rupaykpylimgskzioapx.supabase.co/functions/v1/smooth-service";

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "SCREEN_AI_ANALYZE") return;
  (async () => {
    try {
      const tab = sender.tab;
      if (!tab || typeof tab.windowId !== "number") throw new Error("Could not identify the active browser tab.");
      const [active] = await chrome.tabs.query({ active: true, windowId: tab.windowId });
      if (!active || active.id !== tab.id) throw new Error("That tab is no longer active. Try Analyze again.");
      const image = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "jpeg", quality: 76 });
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, prompt: String(message.prompt || "Describe what is visible on this tab.") })
      });
      if (!response.ok) {
        let detail = "Request failed (" + response.status + ").";
        try { const data = await response.json(); detail = data.error || detail; if (data.details) detail += "\n" + data.details; } catch (_) {}
        throw new Error(detail);
      }
      if (!response.body) throw new Error("The AI response stream was empty.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "", output = "";
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        buffer += decoder.decode(part.value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const data = trimmed.slice(5).trim();
          if (!data || data === "[DONE]") continue;
          try {
            const event = JSON.parse(data);
            const piece = event.choices?.[0]?.delta?.content;
            if (typeof piece === "string") output += piece;
          } catch (_) {}
        }
      }
      if (!output) throw new Error("The AI returned no text.");
      sendResponse({ ok: true, text: output, page: active.url || "" });
    } catch (error) {
      sendResponse({ ok: false, error: error?.message || String(error) });
    }
  })();
  return true;
});
