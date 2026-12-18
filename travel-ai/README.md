# Trip Bucket AI
 
A Chrome/Edge/Brave extension that turns a place name on any web page into a saved trip entry with an address, coordinates and a short description, without leaving the page.
 
Highlight the name of a restaurant, hotel or viewpoint, right-click, and the extension looks it up and shows you the details in a small panel on the same page. One click saves it to a trip list kept in your browser.
 
## Why it's useful
 
Trip planning usually means reading blogs, Reddit threads and review sites, then juggling tabs to find out where each place is. This extension cuts that down:
 
- **No tab switching.** The lookup result appears on the page you're reading. You save it and keep reading.
- **Names become real places.** A bare name like "Tiger Hill" or "The Ritz" is matched to a specific place, using the page title, the text around your selection and an optional trip area to choose between places that share a name.
- **Reliable coordinates.** Gemini identifies the place and writes the summary, and the coordinates are then looked up on OpenStreetMap from the address, rather than trusted from the model's memory. If the map has no match, the panel labels the coordinates as an AI estimate.
- **One tidy list.** Everything you save lands in one place, with the page it came from, so you can go back to the original recommendation.
- **Takes it with you.** Export the list as CSV, GPX (for Google Earth, Organic Maps and similar apps) or JSON.
 
## How it works
 
1. You highlight a place name and choose **Look up "…" with Gemini & save to trip**.
2. If **Check with Google Search** is on, Gemini first researches the place on the web.
3. Gemini then returns the place details as JSON that must follow a fixed schema (found, name, type, address, city, country, coordinates, summary, confidence). The reply streams into the panel as it arrives.
4. Every reply is validated. If it fails, the extension asks once more, telling Gemini exactly what was wrong. If it fails again, you get a clear message and can still save the name.
5. The address is geocoded on OpenStreetMap to get the coordinates.
6. You review the card and click **Save to trip**, or **Discard**. You can press **Cancel** at any time while it loads.
 
## Install
 
1. Unzip the folder.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and select the `trip-bucket-ai` folder.
4. Click the extension icon, paste a Gemini API key (free from [Google AI Studio](https://aistudio.google.com/apikey)) and click **Save**.
 
## Using it
 
- **Look up a place:** highlight the name, right-click, choose the Trip Bucket AI item, and click **Save to trip** when the panel appears. Press **Esc** to close the panel.
- **Trip area:** in the popup, enter your destination (for example "Goa, India"). This helps pick the right place when names repeat around the world.
- **Check with Google Search:** on by default. It gives more accurate addresses but is a little slower. Turn it off for faster, lighter lookups.
- **Your trip list:** click the toolbar icon to see saved places. Each one has **Open map**, **Source** (the page you found it on), **Copy** (coordinates) and **Remove**. The icon badge shows how many places you've saved.
- **Export or clear:** use the **CSV**, **GPX** and **JSON** buttons, or **Clear all** (it asks you to click twice).
 
## Reading the result panel
 
- **Confidence** (high, medium, low) is Gemini's own estimate that it found the right place.
- **Coordinates: OpenStreetMap** means the map confirmed the location. **Coordinates: AI estimate** means the map had no match, so double-check before relying on them.
- **Checked with Google Search** means the web search step contributed.
- If nothing is found, you can still choose **Save name only**.
 
## Privacy and data
 
- Your trip list and API key are stored in `chrome.storage.local` in your browser. They are not encrypted, so don't use the extension on a shared browser profile.
- What is sent to Google (Gemini): the text you highlighted, the page title, the site's domain name, about 400 characters of text around your selection, and your trip area. The full page address is not sent.
- What is sent to OpenStreetMap (Nominatim): the place name, city and country, or the address, or your highlighted text plus the trip area.
- Your API key is used only by the extension's background script. Web pages never see it.
- The extension does nothing in the background. It runs on a page only when you right-click a selection there.
 
## Limits to know about
 
- You need a Gemini API key. Free keys have usage limits, and the extension will tell you if you hit one.
- AI can be wrong. The summary and address come from a language model, so treat them as a good first pass and use **Open map** to confirm anything important.
- The on-page panel doesn't work in the browser's built-in PDF viewer or on pages like `chrome://extensions`. The toolbar icon flashes a red "!" instead.
- OpenStreetMap's free service allows about one request per second. That's plenty for saving places by hand, but not for bulk use.
- Very new or very small places may not be found. Selecting a longer name, such as "Cafe Lotus Anjuna" rather than "Lotus", and setting a trip area both help.
 
## Permissions
 
| Permission | Why |
|---|---|
| `contextMenus` | adds the right-click menu item |
| `activeTab`, `scripting` | shows the result panel on the tab where you right-clicked |
| `storage` | keeps your trip list, API key and settings |
| `generativelanguage.googleapis.com` | calls the Gemini API |
| `nominatim.openstreetmap.org` | looks up coordinates |
 
## What's in the folder
 
| File | Purpose |
|---|---|
| `manifest.json` | extension definition |
| `background.js` | right-click handler, lookup pipeline, saving |
| `lib.js` | Gemini streaming, JSON schema, validation and retry (shared with the benchmark) |
| `content.js` | the on-page result panel |
| `popup.html`, `popup.js` | settings and trip list |
| `package.json` | lets the benchmark import `lib.js`; the browser ignores it |
 