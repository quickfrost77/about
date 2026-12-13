# Drama ad — "The Other Husband", Episode 1

`episode1.mp4` is a 32-second 1080x1920 vertical ad that ends on a cliffhanger.

To make a new version, edit `story.json` (app name, messages, timings, end card), then run:

    python3 audio.py      # builds the soundtrack from story.json
    node render.js        # renders episode1.mp4 (needs Playwright + ffmpeg)
    node render.js --preview 2,8,23,30   # just grab still frames
