# Plan: "Auto-play next" toggle (issue #1)

Source: https://github.com/nbarnwell/YouTubeWatchList/issues/1

## Goal

Let the user stop the app from starting the next video automatically when one finishes. Some viewers want to pause between videos without racing to hit pause. Finishing a video must still mark it watched and move "where I'm up to" forward, so progress tracking, the app's core purpose, works the same whichever way the toggle is set.

## Background

- The whole app is `index.html`. It has no build step and no dependencies.
- Pure, DOM-free helpers live in the `<script id="helpers">` block (`index.html:144-189`). `tests/helpers.test.mjs` tests that block by extracting it with a regex and running it in `node:vm`.
- App settings live in the `state` object (`index.html:194-196`), which is saved as JSON to `localStorage` under `ytwl.v1`. Defaults merge in with `Object.assign`, so a new key with a default works for existing users without migration code.
- `playing` (`index.html:284`) is `{ ch, id }` for the video loaded in the player, or `null`. `ch.current` is the channel's "up to" video. `renderNowPlaying` (`index.html:378-385`) shows **Now playing** when `playing` belongs to the selected channel, and otherwise **Up to: ch.current**.

## Steps

1. **Add the setting with a default of on.** In `index.html:195`, add `autoPlayNext: true` to the defaults object:
   `{ apiKey: '', channels: {}, order: [], selected: null, hideWatched: false, hideShort: false, autoPlayNext: true }`

2. **Add the checkbox.** After the "Hide short videos" label at `index.html:110`, add:
   `<label><input type="checkbox" id="autoPlayNext"> Auto-play next</label>`

3. **Keep the checkbox in sync when rendering.** In `renderChannel`, after `index.html:373` (`$('#hideShort').checked = state.hideShort;`), add:
   `$('#autoPlayNext').checked = state.autoPlayNext;`

4. **Save changes to the setting.** After `index.html:474` (the `#hideShort` change listener), add:
   `$('#autoPlayNext').addEventListener('change', e => { state.autoPlayNext = e.target.checked; save(); });`
   Nothing needs re-rendering, because the setting only matters when a video ends.

5. **Respect the setting when a video ends.** Replace the `ENDED` branch of `onState` (`index.html:308-317`) with:

   ```js
   function onState(e) {
     if (e.data === YT.PlayerState.ENDED && playing) {
       const ch = state.channels[playing.ch];
       if (!ch) return;
       setWatched(ch, playing.id, true);
       const nxt = nextUnwatched(ch, playing.id);
       if (!nxt) { save(); toast('All caught up on ' + ch.title + '!'); renderAll(); return; }
       if (state.autoPlayNext) { save(); play(ch.id, nxt.id); return; }
       ch.current = nxt.id;
       playing = null;
       save();
       renderAll();
       scrollToCurrent();
     }
   }
   ```

   The existing `nxt && !ch.watched[nxt.id]` check was redundant, because `findNextUnwatched` only ever returns an unwatched video or `undefined`. Dropping it is fine.

6. **Update the README.** Change `README.md:11` to:
   `- **Continue** plays the next unwatched video. By default the next one starts automatically when a video ends; untick **Auto-play next** to stop after each video.`

## Decisions and rejected alternatives

- **One app-wide setting, not one per channel.** The issue scopes it this way, and it's stored alongside `hideWatched` and `hideShort`.
- **Default on.** Existing users keep today's behaviour. `Object.assign` defaulting handles saved state that doesn't have the key.
- **Set `playing = null` when not auto-playing.** If `playing` still pointed at the finished video, `renderNowPlaying` would say "Now playing: <finished video>". With `null`, it shows "Up to: <next video>", which is what the issue asks for. `null` is already a supported value: the position-saving interval (`index.html:326-333`), `onError` and `stopIfOtherChannel` all guard against it.
- **Don't preload the next video (`cueVideoById`).** Leaving the finished video's end screen in the player is simpler. Cueing would put a second "play" button in the player, which might start the next video without going through `play()`. That would skip setting `ch.current` and `playing`, so position saving and auto-marking watched would break for that video. **Continue** is the single way to start the next video.
- **No new pure helper or unit test for the branch.** The new logic is a single condition wired to the YouTube player and DOM, which the `node:vm` test harness can't reach. Picking which video comes next is already covered by the `findNextUnwatched` tests. Pulling out a helper just to have something to test was rejected as indirection for its own sake. Verify by hand (below).
- **Architecture:** a small single-file app, so no layering changes and no new modules. Nothing needed the user's sign-off.

## Edge cases / gotchas

- **Continue** (`index.html:448-453`) already plays `ch.current` when it isn't watched, so after a non-auto-played end it starts the right video. No change is needed there.
- `save()` must run after `setWatched` in every branch. The early returns in step 5 each call it.
- The checkbox sits in the channel view's controls row, so `renderChannel` must sync it (step 3). Otherwise it shows unticked until a channel is selected.
- **Export backup** writes the whole `state` except `apiKey`, so `autoPlayNext` appears in exports. **Import backup** merges only channels, so importing never changes the setting. That's fine and needs no change.
- "Hide short videos" still applies: `nextUnwatched` uses `seq(ch)`, which filters them out.

## Verification

1. Run the unit tests. All 11 existing tests must still pass:
   `node --test C:\Code\YouTubeWatchList\tests\helpers.test.mjs`
2. Manual checks, with the page served by `serve.cmd` at http://localhost:8765/ and reloaded with Ctrl+F5. To avoid waiting, seek to the last few seconds of a video.
   - **Toggle ticked by default:** with saved state from before this change, **Auto-play next** shows as ticked.
   - **Auto-play on:** when a video ends, it's marked watched and the next unwatched video starts.
   - **Auto-play off:** untick it and let a video end. It's marked watched (faded, ticked) and the next unwatched video is highlighted. The line above the player says "Up to: #N <next title>" and nothing starts. Pressing **Continue** starts that video.
   - **Setting persists:** reload the page and the toggle keeps its state.
   - **All caught up:** with auto-play off and the channel's last unwatched video ending, the "All caught up" message appears.
