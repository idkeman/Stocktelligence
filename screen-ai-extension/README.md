# Stocktelligence Screen AI Chrome Extension

This extension adds a floating Screen AI panel to ordinary webpages. The panel is fixed to the browser viewport, so it stays in the same screen position while you navigate between Chrome tabs and websites. Each tab receives the same overlay from the extension content script.

## Install in Chrome

1. Open the repository on GitHub and download the repository as a ZIP, or download the `screen-ai-extension` folder.
2. Extract the ZIP.
3. Open `chrome://extensions`.
4. Turn on **Developer mode**.
5. Choose **Load unpacked** and select the extracted `screen-ai-extension` folder.
6. Visit a normal website. The **Screen AI** floating button appears at the bottom-right. It also appears on other tabs after you navigate to them.

Chrome internal pages such as `chrome://extensions`, the Chrome Web Store, and some protected pages do not allow extensions to inject overlays.

## Behavior

- The floating assistant is rendered by the extension, not by the website, so it stays in the same viewport position across tabs.
- **Analyze this tab** captures the currently active tab and sends that image to the existing Stocktelligence Supabase Screen AI function.
- Automatic analysis is off by default. Enable it to repeat every five seconds; disable it to stop the timer.
- The extension does not continuously record your screen. It captures a screenshot only when you request analysis or enable automatic analysis.

The extension does not contain the Groq API key. The key remains in Supabase Edge Function secrets.
