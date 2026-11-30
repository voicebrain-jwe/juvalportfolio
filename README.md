# Louis Juval Tabernero — Portfolio

A static, cinematic "Journey Into the Deep" portfolio. Visitors dive from the ocean surface to the ocean floor as they scroll.
Plain HTML, CSS and JavaScript. No build step, no backend, no database.

## Features
- Depth-based sections: Surface (Home) → Sunlight (About) → Twilight (Skills) → Midnight (VoiceBrain, Projects) → Abyssal (Experience, Education, Certifications) → Ocean Floor (Contact)
- Featured project section for **VoiceBrain** ([voicebrain.online](https://voicebrain.online)), with an underwater spotlight, screenshots and a details modal
- Canvas ocean (`js/ocean.js`): marine snow, rising bubbles, fish schools, bioluminescent jellyfish, bubble bursts on section change
- SVG whale and dolphins with tail animation, light rays with an SVG water-distortion filter, animated coral and seaweed on the ocean floor
- Depth gauge, active-section nav, animated hamburger menu, custom cursor (desktop only), click ripples and bubbles
- Ocean ambience toggle (generated with Web Audio, muted by default) and an animation toggle (respects `prefers-reduced-motion`)
- View Resume (opens the PDF in a new tab) and Download Resume buttons in the nav, hero, About and Contact sections
- Works without the CDN libraries: GSAP, Lucide and Devicon only add enhancements

## Project structure
```
index.html
css/style.css
js/main.js          UI, scroll journey, modals, audio, cursor
js/ocean.js         canvas marine environment
assets/images/      profile photo, VoiceBrain logo and screenshots, OG image
assets/marine/      favicon, whale and dolphin SVGs
assets/documents/   Louis_Juval_Tabernero_Resume.pdf (public resume)
assets/video/       real sea turtle footage (MP4 + poster images)
.nojekyll
```
`resume-source/` (the editable DOCX) and the original `.docx` resume are listed in `.gitignore`, so they never get published.

## Run locally
Open `index.html` in a browser, or serve the folder:
```bash
npx serve .
# or
python -m http.server 8000
```

## Deploy to GitHub Pages
```bash
git init
git add .
git commit -m "Portfolio site"
git branch -M main
git remote add origin https://github.com/voicebrain-jwe/juvalportfolio.git
git push -u origin main
```
Then on GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save.**
The site will be live at `https://voicebrain-jwe.github.io/juvalportfolio/` after a minute or two.

All asset paths are relative, so the site works under a project path like `/juvalportfolio/`.

### Vercel / Netlify
Import the repository and deploy with no build command. Set the output directory to the project root.

## Updating content
- **Resume:** regenerate the PDF from `resume-source/Louis_Juval_Tabernero_Resume_Improved.docx` (File → Save As → PDF) and replace `assets/documents/Louis_Juval_Tabernero_Resume.pdf`.
- **Certificate previews:** put an image in `assets/images/certificates/` and set it on the matching item in `index.html`, for example `data-cert-img="assets/images/certificates/java-nc3.webp"`. A **Preview** button appears automatically.
- **LinkedIn:** add another `<a class="social">` link in the Contact section.

## Credits
Sea turtle footage by **Kora27** via Wikimedia Commons, licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/):
- [Green sea turtle (Chelonia mydas), DSCF1118](https://commons.wikimedia.org/wiki/File:Gr%C3%BCne_Schildkr%C3%B6te._Chel%C3%B3nia_m%C3%BDdas._%D0%97%D0%B5%D0%BB%D1%91%D0%BD%D0%B0%D1%8F_%D1%87%D0%B5%D1%80%D0%B5%D0%BF%D0%B0%D1%85%D0%B0._DSCF1118.webm), used in the hero
- [Hawksbill sea turtle (Eretmochelys imbricata), DSCF2364](https://commons.wikimedia.org/wiki/File:%D0%9C%D0%BE%D1%80%D1%81%D0%BA%D0%B0%D1%8F_%D1%87%D0%B5%D1%80%D0%B5%D0%BF%D0%B0%D1%85%D0%B0._Meeresschildkr%C3%B6te_(Eretmochelys_imbricata)_DSCF2364.webm), used in the "Built for Depth" interlude

The clips were trimmed, slowed, and color graded. The edited files in `assets/video/` are shared under the same CC BY-SA 4.0 license.
