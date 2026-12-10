// Narrative content adapted from "Polling Data: A primer for a midterm election year"
// (Prof. Dhrumil Mehta, Columbia University). Data lives in data/game-data.js.

const LINKS = {
  probability: {
    text: "The Media Has A Probability Problem — Nate Silver, FiveThirtyEight (Sep. 21, 2017)",
    url: "https://web.archive.org/web/20260428014908/https://fivethirtyeight.com/features/the-media-has-a-probability-problem/",
  },
  herding: {
    text: "Here’s Proof Some Pollsters Are Putting A Thumb On The Scale — Nate Silver, FiveThirtyEight (2014)",
    url: "https://web.archive.org/web/20260409211656/https://fivethirtyeight.com/features/heres-proof-some-pollsters-are-putting-a-thumb-on-the-scale/",
  },
  ratings: {
    text: "FiveThirtyEight’s Pollster Ratings",
    url: "https://web.archive.org/web/20251204144455/https://projects.fivethirtyeight.com/pollster-ratings/",
  },
  ratingsData: {
    text: "Pollster ratings data (fivethirtyeight/data on GitHub)",
    url: "https://github.com/fivethirtyeight/data/tree/master/pollster-ratings",
  },
  pew: {
    text: "Methods 101: Random Sampling — Pew Research Center",
    url: "https://www.pewresearch.org/methods/2017/05/12/methods-101-video-random-sampling/",
  },
  aapor: {
    text: "Margin of Sampling Error / Credibility Interval — AAPOR",
    url: "https://web.archive.org/web/20221202121948/https://www.aapor.org/Education-Resources/Election-Polling-Resources/Margin-of-Sampling-Error-Credibility-Interval.aspx",
  },
  deathOfPolling: {
    text: "The Death Of Polling Is Greatly Exaggerated — FiveThirtyEight (2021)",
    url: "https://web.archive.org/web/20260221193236/https://fivethirtyeight.com/features/the-death-of-polling-is-greatly-exaggerated/",
  },
  think7: {
    text: "When You Hear the Margin of Error Is Plus or Minus 3 Percent, Think 7 Instead — David Rothschild & Sharad Goel, New York Times (Oct. 5, 2016)",
    url: "https://www.nytimes.com/2016/10/06/upshot/when-you-hear-the-margin-of-error-is-plus-or-minus-3-percent-think-7-instead.html",
  },
  fourPollsters: {
    text: "We Gave Four Good Pollsters the Same Raw Data. They Had Four Different Results. — Nate Cohn, New York Times (Sept. 20, 2016)",
    url: "https://www.nytimes.com/interactive/2016/09/20/upshot/the-error-the-polling-world-rarely-talks-about.html",
  },
  morris: {
    text: "G. Elliott Morris, Strength in Numbers: How Polls Work and Why We Need Them (W. W. Norton, 2022)",
    url: null,
  },
};

const ROUNDS = {
  "nc-2020": {
    headline: false,
    unmaskTitle: "But I tricked you! There are no archers!",
    unmaskLede: "These are public opinion polls in the final 21 days before the 2020 Senate election in North Carolina. Each arrow is one poll. Its distance from center is how far ahead a candidate was.",
    outcome: "Republican Thom Tillis won, even though most polls showed Democrat Cal Cunningham ahead.",
    headlines: [
      "Despite A Sexting Scandal, Democrat Cal Cunningham Is Favored In North Carolina’s Senate Race | FiveThirtyEight",
      "Biden, Cunningham hold narrow leads in North Carolina: poll | The Hill",
      "North Carolina Democrat Cunningham leads Tillis by 10 points in new poll | The Hill",
      "New poll: Tillis remains ‘endangered’ incumbent, approval rating trails Trump’s | The Pulse",
    ],
    afterword: "Now we donate our winnings to a good cause and start over. Every round starts with $100.",
  },
  "fl-2018": {
    headline: false,
    unmaskTitle: "Florida Senate election, 2018",
    unmaskLede: "Polls in the final 21 days of Bill Nelson (D) vs. Rick Scott (R).",
    outcome: "Rick Scott won the 2018 Senate race in Florida against Bill Nelson… barely.",
    headlines: [
      "Polls show Sen. Bill Nelson building lead over Gov. Rick Scott in Florida Senate race",
      "Democrats have slight edge in close Florida Senate, governor races",
      "Tight contests mark critical Senate races — CBS News Battleground Tracker poll",
      "‘These numbers should sound the alarm for Bill Nelson’ | POLITICO",
      "Florida race for senator neck and neck between Scott & Nelson | WEAR",
      "Bill Nelson has 4-point lead over Rick Scott in Florida Senate race: Poll | Washington Examiner",
    ],
    lesson: {
      title: "Did you abstain?",
      body: "Standing is the best strategy when you think the target is close to the center. The polls can’t tell you who will win a race this close. They can tell you that it’s close.",
      links: [],
    },
  },
  "mi-2020": {
    headline: true,
    unmaskTitle: "Michigan Senate election, 2020",
    unmaskLede: "Polls in the final 21 days of Gary Peters (D) vs. John James (R).",
    outcome: "Gary Peters won this race, but not by much.",
    headlines: [
      "Democrat Gary Peters maintains lead in Michigan U.S. Senate race: Reuters/Ipsos poll",
      "US Senate race tightens between Gary Peters, John James",
      "Poll: Gary Peters opens nearly 10-point lead on John James in Michigan US Senate race",
      "UPDATED POLL: Senator Gary Peters still leads Senate race against republican opponent John James | WLNS 6 News",
      "Poll: Peters leading James as election quickly approaches | WOODTV.com",
      "Sen. Gary Peters leads John James by 6 points in Senate race, Free Press poll says",
    ],
    lesson: {
      title: "Inaccurate headlines cost trust",
      body: "Inaccurate headlines can contribute to loss of trust in news. Headlines should convey as much meaningful information about the state of the race as possible without being inaccurate. That may require diving deeper into the data (are some of these polls more reliable than others? Are some more recent than others?), doing additional reporting (is there breaking news that should change how you read the polls?), or considering other factors about the race that the polls may be slow to capture.",
      links: [],
    },
  },
  "fl-2016": {
    headline: true,
    unmaskTitle: "Florida Senate election, 2016",
    unmaskLede: "Polls in the final 21 days of Patrick Murphy (D) vs. Marco Rubio (R).",
    outcome: "Marco Rubio won re-election by a wider margin than the polls suggested.",
    headlines: [
      "Poll: US Senate race between Murphy, Rubio is ‘too close to call’ | Orlando Area News",
      "Exclusive Florida Decides Poll: Rubio barely leads Murphy by 4 points",
      "Florida Poll: Rubio Maintains Six Point Lead | Washington Examiner",
      "Poll Shows Clinton, Rubio with Narrow Leads",
    ],
    lesson: {
      title: "Snapshot, not crystal ball",
      body: "Polls are a snapshot in time. Almost every poll here had the eventual winner ahead or tied, but the size of the lead varied a lot, and so did the headlines written about it, from “too close to call” to “maintains six point lead.”",
      links: [],
    },
  },
  "ia-2014": {
    headline: true,
    unmaskTitle: "Iowa Senate election, 2014",
    unmaskLede: "Polls in the final 21 days of Bruce Braley (D) vs. Joni Ernst (R).",
    outcome: "Joni Ernst won by more than 8 points, a much wider margin than almost any poll showed.",
    headlines: [
      "Braley, Ernst tied in Iowa Senate race | Public Policy Polling",
      "Poll: Tight Iowa Senate Race | Roll Call",
      "Poll suggests statistical dead heat in Braley-Ernst contest | siouxcityjournal.com",
      "Ernst, Braley tied in new poll on Iowa Senate race | Washington Times",
      "Poll: Ernst, Braley tied in Iowa race | POLITICO",
      "For Senate candidate Bruce Braley, Iowa poll stings in homestretch | The Washington Post",
      "Iowa Poll: Ernst takes 7-point lead | Des Moines Register",
      "Iowa poll: Joni Ernst beating Braley by 7 points | CNN Politics",
    ],
    lesson: {
      title: "Herding, and why not all polls are created equal",
      quotes: [
        { text: "It’s time to stop worrying about outliers and start worrying about inliers. … pollster “herding” — the tendency of polling firms to produce results that closely match one another, especially toward the end of a campaign. What’s wrong with the polls agreeing with one another? The problem is that it’s sometimes a case of the blind leading the blind.", cite: "Nate Silver, FiveThirtyEight" },
      ],
      body: "The Des Moines Register’s Iowa Poll (Selzer & Co.), one of the most highly rated pollsters, showed Ernst up 7, an apparent outlier. It was the closest to the result.",
      links: ["herding", "ratings"],
    },
  },
};

const ANALOGY = [
  ["Fired off an arrow too soon and the target moved.", "Polls are a “snapshot in time.” The electorate may change its collective mind."],
  ["Is a terrible archer.", "A pollster’s methods don’t produce good results."],
  ["The wind blew.", "Polling errors are correlated."],
  ["There is some amount of randomness involved in archery.", "Margin of sampling error."],
  ["The archer is using a misshapen bow.", "The survey instrument is ineffective (leading, misleading or hard-to-understand questions)."],
];

const HEADLINE_GRADES = [
  { id: "accurate", label: "Accurate", penalty: 0 },
  { id: "inaccurate", label: "Inaccurate", penalty: 100 },
  { id: "misleading", label: "Technically correct… but misleading", penalty: 0 },
  { id: "uninformative", label: "Technically correct… but not very informative", penalty: 0 },
];

const READINGS = ["probability", "think7", "fourPollsters", "deathOfPolling", "ratings", "pew", "aapor"];
