# Denial, With One Paw Still Typing

[![make.fun](https://make.fun/badge/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7.svg)](https://make.fun/c/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7)
[![rank](https://make.fun/badge/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7/vansouthrace/deny-cat-keyboard-dec17/rank.svg)](https://make.fun/c/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7)
[![reward](https://make.fun/badge/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7/vansouthrace/deny-cat-keyboard-dec17/reward.svg)](https://make.fun/c/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7)

A one-frame picture of a cat caught sitting on a computer keyboard mid-crime: huge innocent eyes, a tiny "o" mouth of denial, one paw raised palm-out to protest its innocence, and the other paw still planted on a glowing key — while the screen behind it glows with the gibberish it just typed.

Competition: https://make.fun/c/u-jackxyz72-deny-everything-the-cat-on-the-keyboard-ffa826e7

## Run

```sh
node main.ts
```

Renders a 1024x1024 PNG to `/output/entry.png` (falls back to `./entry.png` if `/output` is not writable).

## How it works

`main.ts` is a hand-written rasterizer and PNG encoder with zero dependencies: ellipses, polygons, capsules, and rounded rectangles are drawn into a 2x supersampled buffer, downsampled to 1024x1024, and encoded as PNG using Node's built-in `zlib` plus a small CRC32 implementation. The composition is built to read at thumbnail size: the face fills the frame, the raised paw shows its toe beans in denial, the planted paw squashes a glowing key, and a single sweat drop betrays the whole performance.
