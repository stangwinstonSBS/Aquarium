# Aquarium

A true-to-life aquarium that runs by itself, full screen, for as long as you leave it on.

About thirty animals live around a coral reef: a green sea turtle, a blacktip shark, a manta ray, a stingray, two parrotfish, a grouper,
a boarfish, a knifejaw, a filefish, a goatfish, a wrasse, a cuttlefish, two sea nettle jellyfish, a small school of stripeys and one of trevally.
Three are easy to miss: a giant octopus, a scorpionfish and a flounder settle, take on the look of what they are resting on,
and after a while show themselves and swim off. Nobody hunts anybody. The view drifts so slowly round the tank (24 minutes) that you only notice over time.

## Run it

- **On the web:** open the page and press F11 (or click once) for full screen.
- **As one file:** run `node tools/build.js`, then double-click `aquarium.html`. It needs no internet.
- **From this folder:** use any small web server, for example `npx serve`.

It draws 16:9 at up to 3840 x 2160 and lowers its own sharpness if the computer cannot keep up. The light follows the clock.
Turn off the computer's own sleep and screen saver for all-day use.

| Add to the address | What it does |
|---|---|
| `?time=13` | hold one hour of the day (0 to 24) |
| `?cycle=60` | run a whole day every 60 minutes |
| `?fps=30` | cap the frame rate, for a cooler, quieter computer |
| `?scale=0.7` | fix the sharpness (0.1 to 1) instead of adapting |

Combine them with `&`, for example `?time=13&fps=30`.

## Turn it into a film

`node tools/film.js out.mp4 60 3840 30` renders 60 seconds at 4K and 30 frames a second, evenly, however slow the computer is.
It needs Playwright and ffmpeg; `GPU=metal`, `GPU=d3d11` or `GPU=vulkan` in front uses the graphics card.

## What is in here

- `js/cast.js` who lives in the tank and how the reef is laid out: start here to change things
- `js/animals.js`, `js/octopus.js`, `js/jelly.js` how each kind moves
- `js/reef.js`, `js/effects.js`, `js/shaders.js` rock, sand, water, light
- `js/main.js` the camera, time of day, picture quality and unattended running
- `assets/` the scans, listed with their makers in [CREDITS.md](CREDITS.md)
