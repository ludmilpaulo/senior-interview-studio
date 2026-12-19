# Senior Interview Studio

A practical, browser-based interview practice workspace for senior software engineering roles.

## Topics

- React
- TypeScript
- Django
- React Native
- Tailwind CSS
- PostgreSQL

## Practice workflow

- Browse and filter interview questions by technology, difficulty, and interview stage.
- Work through a timed TypeScript challenge with an annotated example solution.
- Record answer notes, confidence ratings, and feedback for the next attempt.
- Review weaker topics and adjust your target role and technology emphasis.
- Export practice records as JSON.

## Run locally

The app is a single static HTML file with no build dependencies.

```sh
python3 -m http.server 8000
```

Open http://localhost:8000 in a browser.

Practice records are saved in the browser's local storage on the current device. Use **Export data** to save a JSON copy before changing browsers or clearing site data.

## GitHub Pages

This repository contains a static `index.html` and can be served with GitHub Pages. In repository settings, choose **Pages**, set the deployment source to the `main` branch and root folder, then save.

## Live Site

The hosted ChatGPT Site is available at https://senior-interview-studio.cloudlesswaterlily.chatgpt.site. Access to that hosted version requires signing in to ChatGPT.
