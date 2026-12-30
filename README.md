# FitFolio

**Your portfolio, fitted to each job.**

FitFolio is an AI resume builder. You upload your projects once, paste a job description, and Claude picks the best-matching projects and writes a one-page resume that you can download as a PDF or as LaTeX.

## Features

- Reads projects from READMEs, PDFs, Word files, zips or folders. One combined README can hold several projects.
- Writes a short description, resume points and LaTeX for each project.
- Writes a resume for a job description, and shows which of the job's requirements your material covers.
- Shows the real PDF as you edit. Click a part of the page to change its text.
- Flags numbers that aren't in your material, and leaves out skills you haven't mentioned.
- Skips key and password files, and blanks out common kinds of secrets found inside project files.

## How it runs

FitFolio is plain HTML, CSS and JavaScript with no build step. It was made as an artifact on claude.ai, which provides three things through `window.claude`:

| Needs | Used for |
| --- | --- |
| `sample` | Asking Claude to read projects and write resumes |
| `db` and `user` | Saving each person's projects, details and resumes |
| `downloads` | Saving the PDF and LaTeX files |

**Outside claude.ai, for example on GitHub Pages, the page opens but can't write resumes, save work or download files.** Running it on its own would need a small server that holds an AI API key, a place to store data, and ordinary browser downloads. Never put an API key in these files, because anyone can read them.

To look at the interface on your computer, run `python3 -m http.server` in this folder and open http://localhost:8000.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page and its libraries |
| `app.css` | The look |
| `app.js` | Screens, saving and the requests to Claude |
| `files.js` | Reads uploaded files, zips and folders |
| `render.js` | Draws the PDF and writes the LaTeX |
| `fonts.js` | Fonts for the PDF |

## Credits

Uses [jsPDF](https://github.com/parallax/jsPDF), [PDF.js](https://github.com/mozilla/pdf.js), [JSZip](https://github.com/Stuk/jszip) and [Mammoth](https://github.com/mwilliamson/mammoth.js). The PDF font is CMU Serif, under the SIL Open Font License (see `FONT-LICENSE.txt`).
