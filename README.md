# Photo Journal AI Tests

A small photo journal app with three AI features, and the tests that decide if what the AI makes is good enough to show.
The app is simple on purpose. The testing around it is the point.

Everything is made up: the days, the people and the notes. The pictures were made by an image model.

![The app makes a picture and labels it](docs/app-picture.jpg)

## What it covers

| Problem | In the app | How it is tested | See it fail |
| --- | --- | --- | --- |
| **Correct, beyond string matching** | Ask a question about your day | A judge model compares the meaning with a reference answer | "You paid $8 for the atlas" is right, but an exact match says no |
| **Matches what the user asked for** | "Summarize my day in a formal tone, in two sentences" | Code checks the length. The judge checks tone, key points and what to leave out | Ask for formal, get casual |
| **Good enough to show a user** | Every summary | The judge looks for proof in the journal for every claim | A summary that invents an event is blocked |
| **Pictures and their labels** | "Two golden retriever dogs running on a beach" | The judge counts, and checks place, style and labels. A side by side comparison finds loss of quality | Ask for three ducklings, get two |

## The whole flow

There are two moments to catch a bad result: **before a release**, and **while a user waits**.

**Before a release: is the new version as good as the old one?**

```mermaid
flowchart TB
  U["Someone changes a prompt or a model"] --> Q["1. Quick component checks<br/>a few cases, real models"]
  Q --> E["2. Full evaluation<br/>every case, 2 tries each"]
  E --> C["3a. Code checks<br/>length, format, real picture"]
  E --> J["3b. Judge model<br/>true? as asked? sensible?<br/>which picture is better?"]
  X["Judge exam<br/>results with known marks"] -. "tests the judge" .-> J
  C --> G{"4. Gate: clearly worse<br/>than the old version?"}
  J --> G
  G -->|yes| S["Stopped"]
  G -->|no| R["Released"]
```

**While a user waits: is this one result safe to show?**

```mermaid
flowchart LR
  A["User types<br/>a request"] --> M["Model makes<br/>an answer, summary<br/>or picture"]
  M --> K{"Guard:<br/>code checks,<br/>then the judge"}
  K -->|pass| V["Shown to the user"]
  K -->|"fails once"| M
  K -->|"fails twice"| F["Safe message, and for<br/>a summary the user's<br/>own notes"]
```

### Step by step, with one example

The user asks for the farmers market day: *"Tell a friend about my day in a casual tone, in three sentences at most."*

1. **The app builds the prompt.** `app/features.js` puts the four notes of that day and the request together and sends them to a model (`llama3.2:3b`).
2. **The model writes a summary.** The candidate version, with a storytelling prompt, wrote: *"... It was a lovely day, with a street musician's accordion playing in the background, adding to the charm."*
3. **Code checks it first** (`judge/checks.js`). Is it empty, too long, or full of formatting marks? This is free and instant, so it comes before the judge.
4. **The judge checks it next** (`judge/judge.js`). A second model (`qwen3.5:4b`) splits the text into claims and copies the proof for each one from the notes. It finds no proof for "It was a lovely day", "adding to the charm" and three more.
5. **The guard decides** (`app/guard.js`). One claim without proof is enough to fail. The app tries once more, and that fails too.
6. **The user sees something safe:** their own notes, with a short explanation.

<img src="docs/app-blocked.jpg" alt="The app shows the user's own notes, and lists what the guard blocked" width="720">

Before a release, the same judge marks all 12 summary requests, and the gate compares the marks with the old version.

## Quick check or full user flow?

| | Component check | Full user flow |
| --- | --- | --- |
| **What it does** | Calls one AI feature directly | Opens a browser, types, clicks and reads the screen |
| **Where** | `test/component`, `evals` | `test/e2e` |
| **Tools** | Node.js, Mocha | Node.js, Mocha, Puppeteer |
| **Models** | Real | Recorded replies of the real models |
| **Finds** | Wrong facts, wrong tone, wrong pictures | A guard that is not connected, a wrong button, a blank page, a missing message |
| **How many** | Many, because AI quality needs many examples | Seven, because one per path is enough |

The rule I used: **if the question is "is the model's work good?", a component check is enough. If the question is "does the user see the right thing?", it needs the full flow.**

For example, "the summary is true" needs no browser. "An untrue summary is replaced by the user's notes" cannot be tested without one.

The user flow tests play back recorded replies, so a failure always means that the app is broken and never that the model had a bad day.

## See the demo

You need [Node.js](https://nodejs.org) 20 or newer. The demo plays back recorded replies, so it needs no model and no internet.

```
npm install
npm start
```

Open http://localhost:4700 and try this:

1. **Question**, first example, **Ask**. You get the answer.
2. **Summary**, second example, **Write summary**. You get a summary.
3. Change **AI version** at the top to **Candidate update** and do the same again. Now you see your own notes. Open **What the guard blocked** to see what was invented.
4. **Picture**, second example (cupcakes). The current version shows a picture with labels. The candidate shows none, because it did not match.

Then the tests:

| Command | What it does | Needs models |
| --- | --- | --- |
| `npm test` | Unit tests and the seven user flows, in under a minute | No |
| `npm run watch:e2e` | The user flows slowly, in a browser you can watch | No |
| `npm run compare -- summary-v1 summary-v2` | The gate stops the new prompt | No |
| `npm run compare -- picture-v1 picture-v2` | The gate on the faster image model | No |
| `npm run duel -- picture-v1 picture-v2 saved` | The side by side picture votes | No |
| `npm run table -- summary-v1 summary-v2` | Saved results side by side | No |
| `npm run test:component` | Component checks with the real models | Yes |
| `npm run exam -- text` | Tests the judge itself | Yes |
| `npm run evaluate -- summary summary-v1 my-run` | A full evaluation, saved in `results/my-run.json` | Yes |
| `npm run start:live` | The app with real models, for any request | Yes |

For the rows that need models, install [Ollama](https://ollama.com/download) (macOS 14 or newer) and run
`ollama pull llama3.2:3b`, `ollama pull qwen3.5:4b` and `ollama pull gemma3:4b` (about 9 GB). They are slow on an Intel Mac.

## What the runs showed

All runs used real models on GitHub's servers. Every result is saved in `results/`.

### Can the judge be trusted?

It marked results whose right mark was already known. These were not used while writing its prompts.

| The judge decides | Results | Agrees | Bad ones it passed | Good ones it failed |
| --- | --- | --- | --- | --- |
| Is every claim in the journal? | 20 | 95% | 0 of 9 | 1 of 11 |
| Does the answer mean the same? | 10 | 100% | 0 of 5 | 0 of 5 |
| Key points, tone, on topic, sensible | 12 each | 100% | 0 of 9 | 0 of 39 |
| Picture: how many | 23 | 96% | 1 of 10 | 0 of 13 |
| Picture: right place | 18 | 100% | 0 of 5 | 0 of 13 |
| Picture: right style | 17 | 94% | 0 of 4 | 1 of 13 |
| Picture: visible flaws | 13 | **69%** | 2 of 4 | 2 of 9 |

**The judge failed on flaws**, so that mark decides nothing here. It called good pictures "too smooth" and missed cups that had melted together.
Comparing two pictures turned out to be much easier for it, which is why the side by side comparison exists.

### Does the gate stop the right updates?

| Update | Old | New | Change (95% range) | Gate |
| --- | --- | --- | --- | --- |
| Summary: the same version again | 50% | 38% | -12 points (-37 to +13) | Could be luck, let through |
| Summary: a prompt that asks for vivid storytelling | 50% | 4% | -46 points (-71 to -17) | **Stopped** |
| Summary: a smaller model | 50% | 4% | -46 points (-67 to -25) | **Stopped** |
| Question: a smaller model | 83% | 50% | -33 points (-50 to -17) | **Stopped** |
| Picture: the same version again | 79% | 79% | 0 points (-21 to +21) | Let through |
| Picture: a version that draws in fewer steps | 79% | 42% | -37 points (-67 to -4) | **Stopped** |

And side by side, where equal quality is 50% of the votes:

| New pictures | Votes won against the old version | Gate |
| --- | --- | --- |
| The same version again | 50% (40% to 60%) | Let through |
| Fewer steps | 17% (6% to 27%) | **Stopped** |

![Four pictures from the old version, and the same four from the faster one](docs/pictures-old-new.jpg)

### What I learned from it

- **String matching misses most right answers.** The judge found 92% of the answers correct. An exact match with the reference finds 17%, and searching for the reference inside the answer finds 58%.
- **One score can hide a loss.** The faster image model counts better than the old one (92% against 79%). It lost because its "photographs" no longer look like photographs. That is why each check is reported separately.
- **The tests found a mistake nobody planned.** To make summaries stricter, I gave the prompt an example about flying a kite with Nora. In 2 of 24 summaries the model then told the user that *they* had flown a kite with Nora.
- **The judge invents things too.** An early version listed claims that were not in the text, such as "the water clock was spicy". Now code drops any claim that is not made of the words of the text.
- **An improvement needs proof as well.** The stricter prompt moved summaries from 38% to 50%, but the range is -12 to +38. That may be luck, so I don't call it better.

## Choices worth knowing

- **Code before judge.** Whatever code can decide, code decides: length, format, count and tone comparison, and the final verdict. It is free and never changes its mind.
- **The judge is tested too.** It marks results whose right mark is known. Without that exam, its marks are only an opinion.
- **The judge is not told what to find.** It counts the dogs, and code compares that with the request. Asked "are there two dogs?", a model likes to say yes.
- **The judge shows its proof.** The judge has to copy the words that back up a claim. Asked for a mark alone, it made more mistakes on the practice exam.
- **The judge comes from another model family** than the models it marks, because a judge can favor its own style.
- **A broken verdict is a fail,** so a fault can never look like a pass.
- **The guard is smaller than the evaluation.** A user is waiting, so the guard only asks if the result is true and matches. Tone and key points are measured before the release.
- **The gate redraws whole cases** 10,000 times (a bootstrap) to see how much the score could move by luck. It stops an update only when the whole 95% range is below zero.

## Where things are

| Folder | What is in it |
| --- | --- |
| `app/` | The app: server, page, AI features and the guard |
| `judge/` | Code checks, the judge, and the arithmetic of the gate |
| `evals/` | Commands: full evaluation, judge exam, gate, table |
| `test/` | Mocha tests: `unit`, `component` and `e2e` |
| `prompts/` | The words sent to the app's models and to the judge |
| `data/` | The journal, the test cases, the exams, the pictures and the recorded replies |
| `results/` | Every saved result, with its marks and the reasons |

On GitHub, every pull request runs the unit tests, the user flows, the gate and the component checks. The label `run-models` adds the full evaluation.

## Limits

- **Half of the summaries fail the full evaluation.** The model is small enough for a laptop, and it struggles most with a casual tone. The guard is there for that reason, and a larger model would be the next step.
- **The guard can miss something.** In one recorded reply it let "an afternoon of relaxation" through, which the notes do not say.
- With 12 cases for each feature, the gate only catches large drops. Small ones look like luck.
- The cases and the known marks of the judge exams were written for this project with AI help. Real use needs real requests, and people to mark real results.
- The judge's check of the labels has had no exam of its own.
- The pictures are made ahead of time, because that is too slow for a laptop. The faster version is the same image model (Stable Diffusion XL) with fewer drawing steps, not a new model.

Built with AI assistance (Claude Code).
