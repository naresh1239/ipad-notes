# iPad Notes Studio

A lightweight installable app for editing handwritten-style HTML notes. Notes are stored in the `notes` collection and sections in the `settings/sections` document of the `ipad-notes-studio` Firebase Firestore project.

## Run and install

Publish the repository root with GitHub Pages and open its HTTPS URL. The app reads and writes notes directly to Firestore; no browser storage or offline note cache is used. The app runs directly from GitHub Pages with native ES modules; no build step is required. `index.html` loads the React 18 entry point in `src/App.js`, with component modules under `src/components/`, Firebase helpers in `src/firebase.js`, note utilities in `src/noteUtils.js`, and the existing design system in `styles.css`.