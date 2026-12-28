<div align="center">

# toeic-player

**TOEIC words, floating quietly over whatever I'm doing.**

Made for exactly one user: me.

<img src="docs/demo.gif" width="860" alt="A small word player pops up from the menu bar, stays on top while the window behind it changes, fades out with a shortcut, then runs a quiz">

<sub>The real app, on a mock desktop.</sub>

</div>

> [!NOTE]
> The words and audio I study with belong to a book, so I can't publish them. This repo comes with 20 sample words instead. The app itself is complete.

## Two ways to study

| On the web | In the menu bar (macOS) |
|---|---|
| Pick lessons and listen in order, shuffled, or twice each | Always on top, on every desktop |
| Quiz yourself, or sit a graded exam | Fades out until you can read the code behind it |
| Works on a phone, too | Lets clicks pass through to the window below |

<div align="center">
<img src="docs/listen.png" width="300" alt="Word list with the current word highlighted">
&nbsp;&nbsp;
<img src="docs/quiz.png" width="300" alt="Multiple choice quiz">
</div>

### Widget shortcuts

| Keys | |
|---|---|
| `⌥⌘↑` `⌥⌘↓` | More solid / more see-through |
| `⌥⌘P` | Play or pause |
| `⌥⌘←` `⌥⌘→` | Previous / next word |
| `⌥⌘1`–`⌥⌘4` | Answer the quiz |
| `⌥⌘T` | Let clicks pass through |
| `⌥⌘W` | Show or hide |

## Try it

```bash
python3 tools/make_sample.py   # macOS: reads the sample words aloud into mp3/
python3 serve.py               # http://localhost:8765
```

```bash
cd widget && npm install && npm start   # opens the local server in the widget
```

<details>
<summary><b>Use your own words</b></summary>

Replace `segments.json` and put the audio in `mp3/`. Each entry is one word:

```json
{ "seq": 1, "lesson": "1강", "word": "ticket", "meaning": "표", "file": "sample-1.wav", "start": 0, "end": 1.23, "wordEnd": 0.48 }
```

One audio file per lesson is enough. `start` and `end` mark the word inside it. `wordEnd` is where the English part stops, so "word only" mode never leaks the meaning.

Stars and mistakes sync through Supabase once you fill in the two values in `index.html`. Everything else works without it.

</details>

<details>
<summary><b>Small decisions</b></summary>

- **One file per lesson, not one per word.** The app seeks to an offset. That needs Range requests, which `python3 -m http.server` ignores, so `serve.py` handles them.
- **No unfair quiz questions.** A word with several meanings never shows up as two correct options.
- **Written answers are forgiving.** Any one of the listed meanings counts.
- **Electron over Tauri.** The app is much bigger, but opacity, click-through and global shortcuts are built in. With one user, that is a good trade.

</details>

<details>
<summary><b>Checks</b></summary>

```bash
node tools/check-quiz.mjs
node tools/check-exam.mjs
python3 serve.py --check
```

</details>
