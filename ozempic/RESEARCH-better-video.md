# How to make the next video better

Research done on 18 Dec 2026, after the flat 2D Ozempic video was rejected.

## Why the last video was weak

I checked the video against the craft rules in HeyGen's HyperFrames skills (now installed in `.claude/skills/`). It breaks most of them.

| Problem in my video | What the rules say |
|---|---|
| 13 separate facts, one scene each | An explainer follows one person and one example from start to finish. A tour of facts is "a diagram, not an explainer". |
| Every scene pops or slides in the same way, then a hard cut to a new colour | Scenes should flow into each other. Something on screen carries the eye across each cut. |
| Things bob and float to fill time | Idle wobble is banned. Something meaningful should be happening at every second. |
| Captions repeat the voice, and sit at 1330–1420 px | Shorts, Reels and TikTok cover everything below 1248 px with their own buttons and text. The screen should not repeat the voice word for word. |
| Gradient backgrounds, floating sparkles, signs that label what the picture already shows | These are listed as the tells of a generated video. |
| Robot voice, music I wrote in code, beeps I synthesised | "Do not write music in code: nobody can hear whether it is good." Use a real track and real sound effects. |
| Stiff characters: both arms move together, faces snap | Offset the parts, go through a reaction, hold it. |

The art is the other limit. Everything was drawn by me in code. That will never look like a channel that uses illustrators or AI-generated footage.

## What I found

### 1. HyperFrames (installed, tested here)
- Open-source video tool from HeyGen, built for AI agents. Apache 2.0 licence.
- It runs in this environment: its `doctor` check reports render ready.
- What it adds over what I did by hand:
  - a fixed process: three different story ideas, you pick one, a written spec, build, automatic checks, review frames;
  - checks for the Shorts safe area and layout problems before render;
  - 213 ready-made blocks: caption styles, transitions, charts, title cards;
  - a real music catalogue and sound effects, and better voices.
- A free HeyGen sign-in unlocks the music catalogue, image search, and 3 minutes a month of their better voice.

### 2. AI-generated pictures and video
- Faceless health channels mostly work this way: script, realistic AI voice (ElevenLabs), AI clips (Veo and similar) or stock footage, captions.
- Claude Code skills exist for this, mostly through fal.ai (Veo, Kling, Seedance).
- This is the biggest jump in how the video looks. It needs a paid API key, which you would have to set up.

### 3. Remotion
- The other popular code-video tool, with official Claude skills.
- Not installed: the skills repo has no licence file, and Remotion needs a paid licence for some uses. HyperFrames covers the same ground.

## Proposed way of working from now on
1. One story, not a list: one person, one meal, the messenger followed from stomach to brain.
2. Three different story ideas in words. You pick one.
3. Storyboard for your approval, as before.
4. Build with HyperFrames, pass its checks, then render.
5. Real music and sound effects. A better voice than the current one.

## Sources
- HyperFrames: https://github.com/heygen-com/hyperframes and https://www.heygen.com/hyperframes
- HyperFrames as a Claude plugin: https://claude.com/plugins/hyperframes
- Remotion skills: https://www.remotion.dev/docs/ai/skills
- Skill round-ups: https://claudeskills.info/best/video-skills/ and https://github.com/wilwaldon/Claude-Code-Video-Toolkit
- AI video skills through fal.ai: https://claudeskills.info/skills/calesthio/openmontage/ai-video-gen/
- Faceless health channel workflows: https://fluxnote.io/guides/create-faceless-health-youtube-shorts and https://www.heygen.com/blog/best-ai-video-tools-youtube-creators-2026
- How Kurzgesagt works (about 1,200 hours a video): https://kurzgesagt.org/youtube/
