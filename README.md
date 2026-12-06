# YouTube Watch List

A single-page app for working through a YouTube channel's videos in order, oldest first. Your progress stays saved in your browser, unlike YouTube's own "watched" markers, which can disappear.

It fetches every upload from the channels you add, plays them in order with YouTube's embedded player, and marks each one watched when it finishes. It also remembers where you stopped inside a video. Your progress is kept in your browser's local storage. Nothing is sent anywhere except requests to YouTube's API.

## Features

- Add channels by `@handle`, channel URL or `UC…` channel id.
- Every upload, numbered from #1 (the oldest).
- **Continue** plays the next unwatched video. By default the next one starts automatically when a video ends; untick **Auto-play next** to stop after each video.
- Resumes part-way through a video.
- **✓ up to here** marks a video and everything before it as watched.
- Import your **Google Takeout** watch history to tick off videos you've already seen.
- Hide watched videos, or hide short videos (3 minutes or less, e.g. Shorts).
- **Refresh** adds new uploads without losing progress.
- Export and import a backup of your progress.

## Requirements

- A modern browser.
- A free **YouTube Data API v3 key** (see below).
- Python 3.7 or later, or any other static file server, to serve the page over `http://localhost`.

## Getting started

### 1. Serve the page

YouTube's embedded player often won't play (Error 153) when the page is opened straight from disk as a `file://` URL. Serve it locally instead:

- **Windows:** double-click `serve.cmd`. It opens <http://localhost:8765/>.
- **macOS / Linux:** in this folder, run

  ```sh
  python3 -m http.server 8765 --bind 127.0.0.1
  ```

  then open <http://localhost:8765/>.

Your progress is stored separately for each address. Always open the page at the same address and port, or your progress won't be there.

### 2. Get a YouTube Data API key

1. Go to the [Google Cloud Console](https://console.cloud.google.com/) and create a new project.
2. With that project selected, open [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com) and click **Enable**.
3. Go to [APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials), click **Create credentials → API key**, and copy the key.
4. Recommended: edit the key, set **API restrictions → Restrict key → YouTube Data API v3**, and save. Leave **Application restrictions** set to **None**.
5. In the app, open **Settings**, paste the key, and click outside the box.

A new key can take a minute or two to start working. The free quota of 10,000 units a day is plenty: fetching a channel costs about 2 units per 50 videos.

The key is stored only in your browser's local storage, and it's left out of exported backups.

### 3. Add channels and start watching

1. Type a channel's `@handle` or paste its URL into the box on the left and click **Add**.
2. Press **Continue**.

## Finding where you got to

If you've already watched some of a channel, either:

- **Import your watch history.** At [Google Takeout](https://takeout.google.com/), click **Deselect all**, tick **YouTube and YouTube Music**, and under "All YouTube data included" choose only **history**. When the export arrives, unzip it. Wait until extraction has finished, then in **Settings** import `Takeout/YouTube and YouTube Music/history/watch-history.html` (or `.json`). Any video in your history is marked watched, in every channel you've added. Importing only ever adds ticks, so it's safe to import again after adding more channels. Takeout only includes the history Google still keeps, so there may be gaps.
- **Mark it yourself.** Find the last video you remember watching and click **✓ up to here**.

## Backups

Everything lives in your browser's local storage. Clearing site data, or switching browser or port, loses it. Use **Settings → Export backup** now and then. **Import backup** merges a backup into what you already have.

## Limitations

- YouTube's own "watched" markers aren't updated. The API doesn't allow it.
- Videos whose owners have disabled embedding can't play in the page. A link opens them on YouTube instead.
- Private and deleted videos are left out.

## Development

The app is `index.html` alone, with no build step and no dependencies. The pure logic (parsing, ordering, history import) lives in the `<script id="helpers">` block, and Node's built-in test runner covers it. You need Node 18 or later:

```sh
node --test tests/helpers.test.mjs
```

## License

[MIT](LICENSE). You're free to use and build on this, as long as you keep the copyright notice.
