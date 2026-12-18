# Classroom Mix

A small Apple Music companion for making a classroom-safe duplicate of an existing playlist.

## What it does

- Authorizes with Apple Music using MusicKit JS.
- Lists the user’s library playlists.
- Scans a selected playlist’s `contentRating` metadata.
- Excludes explicit and unrated tracks from the copy.
- Creates a new playlist without changing the original.

This is intentionally a companion web app: Apple Music does not provide a general third-party plug-in system that can run inside the Music app.

## Run it

1. Create an Apple Music developer token and replace the placeholder in `src/main.ts`.
2. Install dependencies with `npm install`.
3. Start the Vite development server with `npm run dev`.
4. Register the development server's origin in your Apple Music developer setup, open the displayed URL, authorize Apple Music, scan a playlist, and create the copy.

The strict filter requires a known clean rating; unrated tracks are held out for review. The original playlist is never deleted or edited.
