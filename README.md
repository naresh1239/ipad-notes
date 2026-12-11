# iPad Notes Studio

A lightweight installable Progressive Web App for editing handwritten-style HTML notes and publishing them to GitHub Pages.

## Run and install

Publish the repository root with GitHub Pages, then open its HTTPS URL in Chrome and choose **Install Desktop App** (or Chrome's install option). The service worker caches the app shell and starter note for offline use.

## Publish notes

Open **GitHub Setup** and enter the repository owner, repository name, branch, and a GitHub personal access token with repository Contents read/write permission. The token is stored in this browser's local storage. Use **Save & Push to GitHub** to publish the active standalone note, update `notes-manifest.json`, and refresh the embedded notes registry in `index.html`.