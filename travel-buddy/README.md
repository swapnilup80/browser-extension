How it works:

Highlight a place name on any page, such as a blog, a Reddit thread or a review site.
Right-click and choose Save "…" to trip bucket.
A small panel appears in the top-right corner of the same page with the top matches from OpenStreetMap. Each match shows its name, type (Eat & drink, Stay, See & do) and address.
Click the right match and it's saved. The panel closes by itself, and the toolbar icon shows how many places you've saved.

Things to know:

Trip area: Names like "Sunset Point" exist in many places. Type your destination into the popup (for example "Goa, India") and searches will favour it.
Coordinates: If you highlight text like 15.2993, 74.1240, it looks up the address for that point instead.
No match or offline: If nothing is found, or the map service can't be reached, you can still choose Save name only.
Trip list: Click the toolbar icon to see everything you saved. Each place has Open map, a link back to the page where you found it, Copy and Remove.
Export: You can export to CSV, or to GPX for Google Earth, Organic Maps and similar apps. GPX only includes places that have coordinates.
Privacy: Your list stays in the browser (chrome.storage.local). The only data sent anywhere is the highlighted text, which goes to the Nominatim map service for the lookup. The extension doesn't watch pages in the background and only runs on the tab where you right-click.

Limitations:

Nominatim's free service allows about one request per second, which is plenty for saving places by hand but not for bulk use.
Browser-owned pages, such as the built-in PDF viewer and chrome:// pages, don't allow the on-page panel. On those the toolbar icon flashes a red "!" instead.
For Firefox, replace "service_worker": "background.js" with "scripts": ["background.js"] in manifest.json.