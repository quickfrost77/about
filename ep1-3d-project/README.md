# Dharma Yuddha Ep 1: 3D cartoon reel (source)

Built on the `zach-d-films` engine from https://github.com/artemnovitckii/claude-animation-skills (three.js).

- `src/maha.js`: the Mahabharata cast (`makeIndian`: crowns, dhotis, sari, beards, turban), dice, chaupar board, palace, royal court, the endless-sari ribbons
- `src/shots.js`: the 9 shots, captions, title overlay (`TITLES`), red `!` captions
- `audio/`: character voice lines (AI TTS) + word timings; `audio3d.py` builds the soundtrack (needs numpy)

Render (needs the kit's `node_modules` linked here, plus ffmpeg):
```
ln -s <claude-animation-skills>/kit/node_modules node_modules
./stills.sh 3,11,20,35        # check frames
./render_parts.sh             # 4 parallel parts -> part0..3.mp4
```
