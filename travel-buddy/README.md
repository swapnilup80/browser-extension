# Trip Bucket
 
A Chrome/Edge/Brave extension that turns a place name on any web page into a saved trip entry with an address and coordinates, without leaving the page.
 
Highlight the name of a restaurant, hotel or viewpoint, right-click, and pick the right match from a small panel on the same page. One click saves it to a trip list kept in your browser.
 
This is the simple version: it uses OpenStreetMap only, so it needs no account, no API key and no AI service.
 
## Why it's useful
 
Trip planning usually means reading blogs, Reddit threads and review sites, then juggling tabs to find out where each place is. This extension cuts that down:
 
- **No tab switching.** The matches appear on the page you're reading. You save one and keep reading.
- **You choose the right match.** Names repeat around the world, so the panel shows up to five candidates with their types and full addresses, and you click the one you meant.
- **Real coordinates.** Results come from OpenStreetMap, a map database, so the addresses and coordinates are not guessed by an AI.
- **One tidy list.** Everything you save lands in one place, with the page it came from, so you can go back to the original recommendation.
- **Takes it with you.** Export the list as CSV or GPX (for Google Earth, Organic Maps and similar apps).
- **Free and simple.** There is nothing to sign up for or configure.
 
## How it works
 
1. You highlight a place name and choose **Save "…" to trip bucket** from the right-click menu.
2. The extension searches OpenStreetMap (Nominatim) for the name.
3. A panel appears in the top-right corner of the page listing up to five matches, each with its name, type (Eat & drink, Stay, See & do or Place) and address.
4. You click the right match and it's saved. The panel closes by itself and the toolbar icon shows how many places you've saved.
 
If you highlight coordinates, such as `15.2993, 74.1240`, it looks up the address for that point instead.
 
If nothing matches, or the map service can't be reached, you can still choose **Save name only**.
 
## Install
 
1. Unzip the folder.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and select the `trip-bucket` folder.
 
## Using it
 
- **Save a place:** highlight the name, right-click, choose the Trip Bucket item, then click the right match. Press **Esc** to close the panel.
- **Trip area:** in the popup, enter your destination (for example "Goa, India"). Searches will favour that area, which helps with names like "Sunset Point" that exist in many places.
- **Your trip list:** click the toolbar icon to see saved places. Each one has **Open map**, **Source** (the page you found it on), **Copy** (coordinates, or the name if there are none) and **Remove**.
- **Export or clear:** use **Export CSV** or **Export GPX**. **Clear all** asks you to click twice. GPX only includes places that have coordinates.
 
## Privacy and data
 
- Your trip list and settings are stored in `chrome.storage.local` in your browser. Nothing is sent to any server of ours.
- The only data sent anywhere is the text you highlight, plus your trip area if you set one. It goes to OpenStreetMap's Nominatim service to do the lookup.
- The extension does nothing in the background. It runs on a page only when you right-click a selection there.
 
## Limits to know about
 
- Matches are only as good as OpenStreetMap's data. Small or very new places may be missing, and results are not ranked by reviews or popularity.
- There are no descriptions or summaries. You get the name, type, address and coordinates.
- OpenStreetMap's free service allows about one request per second. That's plenty for saving places by hand, but not for bulk use.
- The on-page panel doesn't work in the browser's built-in PDF viewer or on pages like `chrome://extensions`. The toolbar icon flashes a red "!" instead.
- Selecting a longer name, such as "Cafe Lotus Anjuna" rather than "Lotus", and setting a trip area both improve results.
- For Firefox, replace `"service_worker": "background.js"` with `"scripts": ["background.js"]` in `manifest.json`, then load it from `about:debugging`. I haven't tested Firefox.
 
## Permissions
 
| Permission | Why |
|---|---|
| `contextMenus` | adds the right-click menu item |
| `activeTab`, `scripting` | shows the match panel on the tab where you right-clicked |
| `storage` | keeps your trip list and trip area |
| `nominatim.openstreetmap.org` | looks up places and coordinates |
 
## What's in the folder
 
| File | Purpose |
|---|---|
| `manifest.json` | extension definition |
| `background.js` | right-click handler, OpenStreetMap search, saving |
| `content.js` | the on-page match panel |
| `popup.html`, `popup.js` | trip area setting and trip list |
| `icons/` | toolbar and extension icons |
 
## Want descriptions and automatic matching?
 
`trip-bucket-ai` is the next version. It adds a Gemini-written summary for each place and picks the match for you, but it needs a Gemini API key.
 