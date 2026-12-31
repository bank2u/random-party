# Rehearsal on the real server

Robots fill the room, so that one person can see how a party of 70 feels on the server that will be used. A script plays and holds the clock. An agent or a person starts it, reads the report and looks for causes: agents would be slow and play differently every time.

## Three ways

| Mode | The host | The guests | Shows |
|---|---|---|---|
| `alone` | a robot | 70 robots | Whether the server holds in the worst moments: all join at once, 52 press at once, the whole room loses its signal just as it presses. Ends by itself and leaves the server empty |
| `host` | you, at `/host` | robots, and a few real phones | The desk under a full room, and your own pace |
| `play` | a robot that leaves time to read | robots, and a few real phones | What a guest sees, while 67 others play |

Do them in this order. `alone` first: when that report is not clean, people would only see the same thing with less detail.

What no robot shows: the venue's wifi with 70 phones on it, how smooth an old phone is, LINE's own browser, and whether the words are clear. For those, bring real phones to the venue.

## Start one

**On GitHub**, which needs nothing on your computer. Once: in the repository's Settings, Secrets and variables, Actions, add two secrets, `PARTY_URL` (the address that Cloudflare gave) and `HOST_KEY` (the same as in Cloudflare). Then Actions, robots, Run workflow. The report is on the page of the run. It ends after 40 minutes unless you say more.

Everybody can read what a run prints, because the repository is public. So robots never print a name, a code or a key, and GitHub hides the secrets.

**On a computer** with Node 22 and this repository:

```bash
HOST_KEY=... node game/tests/robots.js https://the-address host real=3
```

`screen=no` is for a party without a big screen, `games=sell,stop` plays only those. The rest is at the top of `tests/robots.js`.

**An agent** starts it through GitHub too and never needs the key: `gh api -X POST repos/<owner>/<repo>/actions/workflows/robots.yml/dispatches -f ref=main -f 'inputs[mode]=alone'`, then reads the log of the job. Do not ask for the key in chat.

## Join with your own phones

1. Start `host` or `play`. It says when the robots are in, after about 20 seconds.
2. Open `/checkin` on a computer. It shows the guests who are still to come: they are kept for real phones. Tap one and scan the QR code. Do one of them from inside LINE.
3. In `play` the robot begins 10 seconds after the last real phone. In `host` you begin.
4. Try to break it: turn off the wifi of one phone in the middle of a question, lock another, press P when the coral box appears.

## Real names are safe

Robots only touch a party in which every guest is called แขก and a number. They stop as soon as they see any other name. The list may also be saved at the very moment when they do something, so everything they send says `robot`, and `server/worker.js` refuses it while one guest is real. `tests/guard.js` and `tests/server.test.js` prove both. To try adding a guest during a rehearsal, call them แขก 71.

So rehearse first, and upload the real list after the last rehearsal. Before that, choose Erase everything, and set a new `HOST_KEY` in Cloudflare: the one that GitHub knows is then worth nothing.

## The report

Three numbers are the usual one, the slowest of 95 in 100, and the slowest of all.

| Line | What a slow one means |
|---|---|
| ไปกลับเปล่าๆ (there and back) | Only the distance between the robots and the server. GitHub's computers are often in America, so this is longer than for a guest. Take it off the lines below |
| กดแล้วเซิร์ฟเวอร์รับ, เครื่องกดพร้อมกัน (a press is confirmed) | The server is busy. The phone itself shows a press at once |
| เปลี่ยนฉาก (a new scene, from the first phone to the last) | Some guests see a result before others |
| จอใหญ่ได้ข้อมูลใหม่ทุก (news for the big screen) | 0.2 seconds is normal. The longest is the longest time that the server stood still |
| เน็ตหลุดทั้งห้อง, เครื่องเน็ตแย่ (back after a lost signal) | `js/line.js` decides this, see "The line to the server" in `AGENTS.md` |
| การกดที่หาย, กดทันแต่ถูกนับว่าสละสิทธิ์ (a lost press, a press in time that did not count) | Must be 0. The run fails otherwise |
| เครื่องที่ต่อกลับไม่ได้, เครื่องที่ไม่ได้รับฉากใหม่ (a phone that never came back, or never heard of a scene) | Must be 0, too |
| สายที่ต้องต่อใหม่ (a line that had to be opened again) | The server or the network closed it, or was too slow to answer |

ไม่ได้ทดสอบ means that the chosen games had no moment for it: the whole room can only lose its signal in a scene that lasts long enough to come back.

A slow line gives a warning and does not fail the run, because the limits are what feels quick to a person and not what the server promises.

`node tools/test.js robots` plays the same against a server on this machine, and is part of `online`.
