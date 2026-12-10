#!/usr/bin/env python3
"""Build the game's data files from their original public sources.

Polls
-----
* FiveThirtyEight `senate_polls_historical.csv` — the file the README in
  https://github.com/fivethirtyeight/data/tree/master/polls links to. The
  original URL (projects.fivethirtyeight.com) now redirects to ABC News, so we
  read the Internet Archive's copy of it. Covers 2018-2024 cycles.
* FiveThirtyEight `pollster-ratings/raw_polls.csv` (same GitHub repo) for the
  2014 and 2016 races, which pre-date the polls-page database.

Election results
----------------
* Federal Election Commission, "Federal Elections <year>" — official, certified
  results compiled from each state's election authority.

Only rows for the five races in the game are kept. Everything is written to
`data/`:

* data/polls/<race>.csv   — every source row for that race, untouched
* data/results.csv        — certified vote totals for the top two candidates
* data/game-data.js       — processed data the game loads (window.GAME_DATA)

Run:  python3 scripts/build_data.py   (needs openpyxl and xlrd; see requirements.txt)
"""

from __future__ import annotations

import csv
import datetime as dt
import json
import sys
import urllib.request
from collections import defaultdict
from pathlib import Path

import openpyxl
import xlrd

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache"
OUT = ROOT / "data"
RETRIEVED = "2026-12-10"
WINDOW_DAYS = 21  # "public opinion polls in the final 21 days prior to the election"

# --------------------------------------------------------------------------
# Sources
# --------------------------------------------------------------------------
SOURCES = {
    "538_polls_page": {
        "title": "FiveThirtyEight, Senate polls (historical) — senate_polls_historical.csv",
        "publisher": "FiveThirtyEight / ABC News",
        "listed_at": "https://github.com/fivethirtyeight/data/tree/master/polls",
        "original_url": "https://projects.fivethirtyeight.com/polls-page/data/senate_polls_historical.csv",
        "url": "https://web.archive.org/web/20250306125405/https://projects.fivethirtyeight.com/polls-page/data/senate_polls_historical.csv",
        "download": "https://web.archive.org/web/20250306125405id_/https://projects.fivethirtyeight.com/polls-page/data/senate_polls_historical.csv",
        "note": "Original URL now redirects to abcnews.com; read from the Internet Archive snapshot of 6 March 2025.",
        "license": "CC BY 4.0",
    },
    "538_raw_polls": {
        "title": "FiveThirtyEight, Pollster ratings raw polls — raw_polls.csv",
        "publisher": "FiveThirtyEight / ABC News",
        "listed_at": "https://github.com/fivethirtyeight/data/tree/master/pollster-ratings",
        "url": "https://github.com/fivethirtyeight/data/blob/be387bc1649413be1c85f2181b2c32aacee24315/pollster-ratings/raw_polls.csv",
        "download": "https://raw.githubusercontent.com/fivethirtyeight/data/be387bc1649413be1c85f2181b2c32aacee24315/pollster-ratings/raw_polls.csv",
        "note": "senate_polls_historical.csv starts with the 2018 cycle, so 2014 and 2016 polls come from 538's pollster-ratings database in the same repository (commit be387bc, 25 Jan 2024).",
        "license": "CC BY 4.0",
    },
}


def fec_source(year: int, doc_path: str, sheet: str) -> dict:
    pres = year % 4 == 0
    offices = "the U.S. President, the U.S. Senate and the U.S. House of Representatives" if pres \
        else "the U.S. Senate and the U.S. House of Representatives"
    return {
        "title": f"Federal Elections {year}: Election Results for {offices}",
        "publisher": "Federal Election Commission",
        "listed_at": f"https://www.fec.gov/introduction-campaign-finance/election-results-and-voting-information/federal-elections-{year}/",
        "url": f"https://www.fec.gov/documents/{doc_path}",
        "download": f"https://www.fec.gov/documents/{doc_path}",
        "sheet": sheet,
        "note": "Official certified results, compiled by the FEC from state election authorities.",
        "license": "Public domain (U.S. government work)",
    }


# --------------------------------------------------------------------------
# Races, in the order the primer plays them
# --------------------------------------------------------------------------
RACES = [
    dict(id="nc-2020", round=1, state="North Carolina", abbr="NC", cycle=2020, election_date="2020-11-03",
         dem="Cal Cunningham", rep="Thom Tillis",
         poll_source="538_polls_page", poll_names={"dem": "Cal Cunningham", "rep": "Thomas Roland Tillis"},
         fec=fec_source(2020, "4228/federalelections2020.xlsx", "12. US Senate Results by State"),
         fec_last={"dem": "Cunningham", "rep": "Tilllis"}),  # sic: FEC spells it "Tilllis"
    dict(id="fl-2018", round=2, state="Florida", abbr="FL", cycle=2018, election_date="2018-11-06",
         dem="Bill Nelson", rep="Rick Scott",
         poll_source="538_polls_page", poll_names={"dem": "Bill Nelson", "rep": "Rick Scott"},
         fec=fec_source(2018, "2706/federalelections2018.xlsx", "2018 US Senate Results by State"),
         fec_last={"dem": "Nelson", "rep": "Scott"}),
    dict(id="mi-2020", round=3, state="Michigan", abbr="MI", cycle=2020, election_date="2020-11-03",
         dem="Gary Peters", rep="John James",
         poll_source="538_polls_page", poll_names={"dem": "Gary C. Peters", "rep": "John James"},
         fec=fec_source(2020, "4228/federalelections2020.xlsx", "12. US Senate Results by State"),
         fec_last={"dem": "Peters", "rep": "James"}),
    dict(id="fl-2016", round=4, state="Florida", abbr="FL", cycle=2016, election_date="2016-11-08",
         dem="Patrick Murphy", rep="Marco Rubio",
         poll_source="538_raw_polls", poll_names={"dem": "Patrick Murphy", "rep": "Marco Rubio"},
         fec=fec_source(2016, "1890/federalelections2016.xlsx", "2016 US Senate Results by State"),
         fec_last={"dem": "Murphy", "rep": "Rubio"}),
    dict(id="ia-2014", round=5, state="Iowa", abbr="IA", cycle=2014, election_date="2014-11-04",
         dem="Bruce Braley", rep="Joni Ernst",
         poll_source="538_raw_polls", poll_names={"dem": "Bruce L. Braley", "rep": "Joni K. Ernst"},
         fec=fec_source(2014, "1700/federalelections2014.xls", "2014 US Senate Results by State"),
         fec_last={"dem": "Braley", "rep": "Ernst"}),
]


# --------------------------------------------------------------------------
def fetch(url: str, name: str) -> Path:
    CACHE.mkdir(exist_ok=True)
    path = CACHE / name
    if not path.exists():
        print(f"  downloading {url}")
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (poll-game data build)"})
        with urllib.request.urlopen(req, timeout=300) as r, open(path, "wb") as f:
            f.write(r.read())
    return path


def mdy(s: str) -> dt.date:
    return dt.datetime.strptime(s, "%m/%d/%y").date()


def iso(s: str) -> dt.date:
    return dt.date.fromisoformat(s)


def write_csv(path: Path, header: list[str], rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=header)
        w.writeheader()
        w.writerows(rows)


POP_RANK = {"lv": 0, "rv": 1, "v": 2, "a": 3}


def polls_from_polls_page(race: dict, rows: list[dict], header: list[str]) -> list[dict]:
    """One question per poll: prefer likely voters, then the full ballot."""
    rs = [r for r in rows
          if r["cycle"] == str(race["cycle"]) and r["state"] == race["state"]
          and r["office_type"] == "U.S. Senate"]
    write_csv(OUT / "polls" / f"{race['id']}.csv", header, rs)

    election = iso(race["election_date"])
    names = race["poll_names"]
    by_q = defaultdict(list)
    for r in rs:
        if r["stage"] == "general" and r["hypothetical"] == "false":
            by_q[r["question_id"]].append(r)

    candidates = defaultdict(list)  # poll_id -> list of (sort key, question rows)
    for qid, q in by_q.items():
        pct = {r["candidate_name"]: float(r["pct"]) for r in q}
        if names["dem"] not in pct or names["rep"] not in pct:
            continue
        start, end = mdy(q[0]["start_date"]), mdy(q[0]["end_date"])
        mid = start + (end - start) // 2
        days_out = (election - mid).days
        if not (0 <= days_out <= WINDOW_DAYS):
            continue
        key = (POP_RANK.get(q[0]["population"], 9), -len(q), int(qid))
        candidates[q[0]["poll_id"]].append((key, q, pct, start, end, mid, days_out))

    out = []
    for poll_id, opts in candidates.items():
        _, q, pct, start, end, mid, days_out = min(opts, key=lambda o: o[0])
        r = q[0]
        dem, rep = pct[names["dem"]], pct[names["rep"]]
        out.append({
            "poll_id": poll_id,
            "question_id": r["question_id"],
            "pollster": r["display_name"] or r["pollster"],
            "sponsors": r["sponsors"],
            "start_date": start.isoformat(),
            "end_date": end.isoformat(),
            "mid_date": mid.isoformat(),
            "days_out": days_out,
            "sample_size": int(r["sample_size"]) if r["sample_size"] else None,
            "population": r["population"].upper(),
            "methodology": r["methodology"],
            "partisan": r["partisan"],
            "internal": r["internal"] == "true",
            "tracking": r["tracking"] == "TRUE",
            "dem_pct": dem,
            "rep_pct": rep,
            "margin": round(rep - dem, 2),
            "url": r["url"],
            "source": race["poll_source"],
        })
    return sorted(out, key=lambda p: (p["mid_date"], p["pollster"]))


def polls_from_raw_polls(race: dict, rows: list[dict], header: list[str]) -> list[dict]:
    rs = [r for r in rows
          if r["cycle"] == str(race["cycle"]) and r["location"] == race["abbr"]
          and r["type_simple"] == "Sen-G"]
    write_csv(OUT / "polls" / f"{race['id']}.csv", header, rs)

    names = race["poll_names"]
    seen, out = set(), []
    for r in sorted(rs, key=lambda r: (r["poll_id"], int(r["question_id"]))):
        if r["poll_id"] in seen or int(r["time_to_election"]) > WINDOW_DAYS:
            continue
        assert r["cand1_name"] == names["dem"] and r["cand2_name"] == names["rep"], r
        seen.add(r["poll_id"])
        dem, rep = float(r["cand1_pct"]), float(r["cand2_pct"])
        out.append({
            "poll_id": r["poll_id"],
            "question_id": r["question_id"],
            "pollster": r["pollster"],
            "sponsors": "",
            "start_date": None,
            "end_date": None,
            "mid_date": r["polldate"],
            "days_out": int(r["time_to_election"]),
            "sample_size": int(float(r["samplesize"])) if r["samplesize"] not in ("", "NA") else None,
            "population": "",
            "methodology": r["methodology"] if r["methodology"] != "NA" else "",
            "partisan": {"D": "DEM", "R": "REP"}.get(r["partisan"], "") if r["partisan"] != "NA" else "",
            "internal": False,
            "tracking": False,
            "dem_pct": dem,
            "rep_pct": rep,
            "margin": round(rep - dem, 2),
            "url": "",
            "source": race["poll_source"],
        })
    return sorted(out, key=lambda p: (p["mid_date"], p["pollster"]))


def fec_rows(path: Path, sheet: str) -> list[list]:
    if path.suffix == ".xls":
        s = xlrd.open_workbook(path).sheet_by_name(sheet)
        return [s.row_values(i) for i in range(s.nrows)]
    ws = openpyxl.load_workbook(path, read_only=True, data_only=True)[sheet]
    return [list(r) for r in ws.iter_rows(values_only=True)]


def fec_result(race: dict) -> dict:
    src = race["fec"]
    path = fetch(src["download"], Path(src["download"]).name)
    rows = fec_rows(path, src["sheet"])
    hdr = next(r for r in rows if any(isinstance(c, str) and "STATE ABBREVIATION" in c.upper() for c in r))
    col = {(c or "").strip().upper(): i for i, c in enumerate(hdr) if isinstance(c, str)}
    i_st, i_last, i_ge = col["STATE ABBREVIATION"], col["CANDIDATE NAME (LAST)"], col["GENERAL VOTES"]
    i_pct, i_party = col["GENERAL %"], col["PARTY"]

    out = {}
    for r in rows:
        if r[i_st] != race["abbr"]:
            continue
        last = (r[i_last] or "").strip() if isinstance(r[i_last], str) else ""
        for side in ("dem", "rep"):
            if last == race["fec_last"][side] and isinstance(r[i_ge], (int, float)) and r[i_ge]:
                out[f"{side}_votes"] = int(r[i_ge])
                out[f"{side}_pct_fec"] = float(r[i_pct])
                out[f"{side}_party"] = r[i_party]
        if any(isinstance(c, str) and "Total State Votes" in c for c in r):
            nums = [c for c in r if isinstance(c, (int, float))]
            out["total_votes"] = int(nums[-1])  # last numeric cell = general-election total
    total = out["total_votes"]
    out["dem_pct"] = round(100 * out["dem_votes"] / total, 2)
    out["rep_pct"] = round(100 * out["rep_votes"] / total, 2)
    out["margin"] = round(100 * (out["rep_votes"] - out["dem_votes"]) / total, 2)
    return out


def main() -> None:
    OUT.mkdir(exist_ok=True)
    print("Polls…")
    pp_path = fetch(SOURCES["538_polls_page"]["download"], "senate_polls_historical.csv")
    with open(pp_path, newline="") as f:
        rd = csv.DictReader(f)
        pp_header, pp_rows = rd.fieldnames, list(rd)
    rp_path = fetch(SOURCES["538_raw_polls"]["download"], "raw_polls.csv")
    with open(rp_path, newline="") as f:
        rd = csv.DictReader(f)
        rp_header, rp_rows = rd.fieldnames, list(rd)

    races_out, results_rows = [], []
    for race in RACES:
        if race["poll_source"] == "538_polls_page":
            polls = polls_from_polls_page(race, pp_rows, pp_header)
        else:
            polls = polls_from_raw_polls(race, rp_rows, rp_header)
        res = fec_result(race)
        avg = round(sum(p["margin"] for p in polls) / len(polls), 2)
        print(f"  {race['id']}: {len(polls)} polls, average R{avg:+.1f}, result R{res['margin']:+.2f}")

        results_rows.append({
            "race": race["id"], "state": race["state"], "office": "U.S. Senate",
            "election_date": race["election_date"],
            "dem_candidate": race["dem"], "dem_votes": res["dem_votes"], "dem_pct": res["dem_pct"],
            "rep_candidate": race["rep"], "rep_votes": res["rep_votes"], "rep_pct": res["rep_pct"],
            "total_votes": res["total_votes"], "margin_rep_minus_dem": res["margin"],
            "source": race["fec"]["title"], "source_url": race["fec"]["url"],
            "source_sheet": race["fec"]["sheet"],
        })
        races_out.append({
            "id": race["id"], "round": race["round"], "state": race["state"],
            "cycle": race["cycle"], "election_date": race["election_date"],
            "dem": race["dem"], "rep": race["rep"],
            "result": {k: res[k] for k in ("dem_votes", "rep_votes", "total_votes", "dem_pct", "rep_pct", "margin")},
            "poll_average": avg,
            "polls": polls,
            "sources": {
                "polls": SOURCES[race["poll_source"]] | {"raw_extract": f"data/polls/{race['id']}.csv"},
                "results": race["fec"],
            },
        })

    write_csv(OUT / "results.csv", list(results_rows[0].keys()), results_rows)
    payload = {
        "generated": RETRIEVED,
        "window_days": WINDOW_DAYS,
        "margin_convention": "Republican % minus Democratic %; positive = right of center.",
        "races": races_out,
    }
    (OUT / "game-data.js").write_text(
        "// Generated by scripts/build_data.py — do not edit by hand.\n"
        "window.GAME_DATA = " + json.dumps(payload, indent=1) + ";\n")
    print("Wrote data/game-data.js, data/results.csv, data/polls/*.csv")


if __name__ == "__main__":
    sys.exit(main())
