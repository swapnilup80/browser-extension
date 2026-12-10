I built **Hover Dictionary**, a Manifest V3 extension for Chrome, Edge, Brave and other Chromium browsers. 
When you rest the pointer on a word for about half a second, a small card shows the word, how it's pronounced, and up to three parts of speech, 
each with one or two definitions and examples.
This is useful for easy learning on any webpage. Upgrades can be supported for different languages. 

**To install it:**
Download the files to a folder, say "hover-dictionary" 
Go to chrome://extensions (or edge://extensions) and turn on Developer mode.
Click Load unpacked and select the hover-dictionary folder.
Open any webpage and hover over a word.

How the files work together:

**content.js** finds the exact word under the pointer using the browser's caret APIs. It ignores text boxes, editable areas, and text you're selecting. The card lives in a closed Shadow DOM, so the page's own styles can't change how it looks, and it supports dark mode and reduced motion.
**background.js** gets definitions from the free Free Dictionary API, which needs no API key. It saves results in memory, so a word you've already looked up shows instantly.
**popup.html / popup.js** add a toolbar menu with two switches: one turns lookups on or off, and the other shows meanings only while you hold Alt. That second switch helps if the cards appear too often while you read.

Press **Esc** or **scroll** to close a card. You can also move the pointer into the card to scroll through longer definitions.

The dictionary only covers English.  
