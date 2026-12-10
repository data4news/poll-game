# Bulls-eye! 🎯 A polling game

An interactive version of the "Bulls-eye" game from **Polling Data: A primer for a midterm election year** (Prof. Dhrumil Mehta, Columbia University).

Archers are shooting at a target you can't see. All you can see is where the arrows landed. In each round you bet $0–$100 on whether the target is **left** or **right** of center, or you **stand**. Then the twist: there are no archers. Each arrow is a public opinion poll from the final 21 days of a real U.S. Senate race, and the target is the actual result.

| Round | Race | What it teaches |
|---|---|---|
| 1 | North Carolina Senate, 2020 (Cunningham vs. Tillis) | Interpreting probabilities: "favored" candidates can lose |
| 2 | Florida Senate, 2018 (Nelson vs. Scott) | Close calls: standing wins a $100 abstention bonus |
| 3 | Michigan Senate, 2020 (Peters vs. James) | Write a headline, then grade it. An inaccurate one costs $100 |
| 4 | Florida Senate, 2016 (Murphy vs. Rubio) | Same data, very different headlines |
| 5 | Iowa Senate, 2014 (Braley vs. Ernst) | Herding, and why not all polls are created equal |

A **time slider** under the board (with a Play button) replays the arrows in the order they landed and highlights the newest ones. Before the reveal it counts "Day X of 21". After the reveal it shows real dates, and the poll average line updates to cover only the polls released so far.

The final screen shows that polling errors are correlated across these races, plus the primer's "why might an archer miss the mark?" analogy and suggested readings.

**Payouts** follow the primer. A win returns 1.5× your wager (bet $50, get $75 back: +$25). A loss costs your wager. Standing keeps your $100.

## Running it

It's a static site with no build step and no external requests.

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

Opening `index.html` directly from disk also works.

## Data sources

### Polls

| Round | Source | Polls used |
|---|---|---|
| NC 2020, FL 2018, MI 2020 | FiveThirtyEight, **`senate_polls_historical.csv`**, linked from [fivethirtyeight/data/polls](https://github.com/fivethirtyeight/data/tree/master/polls). Its original URL, `projects.fivethirtyeight.com/polls-page/data/senate_polls_historical.csv`, now redirects to ABC News, so it is read from the [Internet Archive snapshot of 6 March 2025](https://web.archive.org/web/20250306125405/https://projects.fivethirtyeight.com/polls-page/data/senate_polls_historical.csv). | 34 / 41 / 33 |
| FL 2016, IA 2014 | `senate_polls_historical.csv` starts with the 2018 cycle. These races come from FiveThirtyEight's pollster-ratings database in the same repo: [**`pollster-ratings/raw_polls.csv`**](https://github.com/fivethirtyeight/data/blob/be387bc1649413be1c85f2181b2c32aacee24315/pollster-ratings/raw_polls.csv) (commit `be387bc`). | 28 / 21 |

FiveThirtyEight data is licensed CC BY 4.0. Every source row for each race, before any filtering, is saved in [`data/polls/`](data/polls/).

**Processing** (`scripts/build_data.py`):
- Only general-election, non-hypothetical questions that include both major-party candidates are kept.
- A poll is included if its median field date falls within 21 days of Election Day.
- One question per poll: likely voters over registered voters over adults. If a pollster asked more than one version, the full-ballot version is used.
- Margin = Republican % − Democratic %. Positive means right of center.
- The "poll average" is a simple unweighted mean, not FiveThirtyEight's weighted average.
- Partisan and tracking polls are kept, and flagged in the game.

### Election results

Official certified results, from the Federal Election Commission's *Federal Elections* reports (compiled from each state's certified results). Only the five races in the game are extracted, into [`data/results.csv`](data/results.csv).

| Race | Democrat | Republican | Total votes | Margin | Source |
|---|---|---|---|---|---|
| NC 2020 | Cal Cunningham 2,569,965 (46.94%) | Thom Tillis 2,665,598 (48.69%) | 5,474,952 | R+1.75 | FEC, [*Federal Elections 2020*](https://www.fec.gov/introduction-campaign-finance/election-results-and-voting-information/federal-elections-2020/) ([xlsx](https://www.fec.gov/documents/4228/federalelections2020.xlsx)), sheet "12. US Senate Results by State" |
| FL 2018 | Bill Nelson 4,089,472 (49.93%) | Rick Scott 4,099,505 (50.05%) | 8,190,005 | R+0.12 | FEC, [*Federal Elections 2018*](https://www.fec.gov/introduction-campaign-finance/election-results-and-voting-information/federal-elections-2018/) ([xlsx](https://www.fec.gov/documents/2706/federalelections2018.xlsx)), sheet "2018 US Senate Results by State" |
| MI 2020 | Gary Peters 2,734,568 (49.90%) | John James 2,642,233 (48.22%) | 5,479,720 | D+1.69 | FEC, [*Federal Elections 2020*](https://www.fec.gov/introduction-campaign-finance/election-results-and-voting-information/federal-elections-2020/) ([xlsx](https://www.fec.gov/documents/4228/federalelections2020.xlsx)), sheet "12. US Senate Results by State" |
| FL 2016 | Patrick Murphy 4,122,088 (44.31%) | Marco Rubio 4,835,191 (51.98%) | 9,301,820 | R+7.67 | FEC, [*Federal Elections 2016*](https://www.fec.gov/introduction-campaign-finance/election-results-and-voting-information/federal-elections-2016/) ([xlsx](https://www.fec.gov/documents/1890/federalelections2016.xlsx)), sheet "2016 US Senate Results by State" |
| IA 2014 | Bruce Braley 494,370 (43.76%) | Joni Ernst 588,575 (52.10%) | 1,129,700 | R+8.34 | FEC, [*Federal Elections 2014*](https://www.fec.gov/introduction-campaign-finance/election-results-and-voting-information/federal-elections-2014/) ([xls](https://www.fec.gov/documents/1700/federalelections2014.xls)), sheet "2014 US Senate Results by State" |

Percentages are of all votes cast in the race, including third-party candidates. These margins match the `margin_actual` column in FiveThirtyEight's `raw_polls.csv` for all five races.

### Quoted material

The headlines, quotations and lesson text come from the primer. Articles cited in the game include Nate Silver's ["The Media Has A Probability Problem"](https://web.archive.org/web/20260428014908/https://fivethirtyeight.com/features/the-media-has-a-probability-problem/) and ["Here's Proof Some Pollsters Are Putting A Thumb On The Scale"](https://web.archive.org/web/20260409211656/https://fivethirtyeight.com/features/heres-proof-some-pollsters-are-putting-a-thumb-on-the-scale/) (FiveThirtyEight, archived), and G. Elliott Morris, *Strength in Numbers* (W. W. Norton, 2022).

## Rebuilding the data

```sh
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python scripts/build_data.py
```

Downloads are cached in `.cache/` (gitignored). The script writes `data/game-data.js`, `data/results.csv` and `data/polls/*.csv`.

## Files

```
index.html            page shell
css/style.css         styles (light and dark)
js/content.js         narrative: headlines, lessons, readings (from the primer)
js/game.js            game logic and the SVG board
data/game-data.js     generated: polls, results and sources for each round
data/results.csv      generated: certified results, with citations
data/polls/*.csv      generated: raw source rows for each race
scripts/build_data.py data pipeline
```
