// Three people and what they have open. Used by the sample panel and the website. Everything here is made up.
// A tab is [title, address, ...facts]. Facts go with the group's labels, in the same order. null means the page doesn't say.
export const PEOPLE = {
  trip: {
    name: "Planning a holiday",
    page: ["Casa do Limoeiro", "limoeiro", "A small house in the old town of Lisbon. All rooms face a quiet courtyard with a lemon tree.", "Rooms from 168 francs a night. Cancel for free until 2 days before."],
    count: 43, rest: { go: 13, ask: 3, own: 5 },
    // The tabs themselves are in demo.js. The website only needs the short form.
    groups: [
      { title: "Choose a hotel for Lisbon", n: 9, state: "Comparison ready", got: "Casa do Limoeiro, 168 francs", art: "limoeiro", stays: "Casa do Limoeiro" },
      { title: "Answer the landlord", n: 2, state: "Reply written", got: "“Before I accept the 412 francs…”", art: "heating" },
      { title: "Pick a caterer", n: 3, state: "Comparison ready", got: "Grün & Gut, staff included", art: "gruen" },
      { title: "Read up on AI in support", n: 6, state: "Read for you", got: "Start small, keep people for the rest", art: "team" },
      { title: "Register for the half marathon", n: 2, state: "Steps ready", got: "Three steps, first by 31 January", art: "runner" },
    ],
  },

  student: {
    name: "Studying",
    page: ["Student house Irchel", "graca", "Room 212, furnished, with a desk at the window. You share the kitchen with five others.", "690 francs a month. 6 minutes on foot to the university. Free from 1 March."],
    groups: [
      {
        title: "Choose a room near the university", kind: "choose", topic: "Home", state: "Comparison ready", got: "Student house Irchel, 690 francs", art: "graca", stays: "Student house Irchel",
        labels: ["Rent a month", "To the university", "Free from"], question: "What matters most to you?",
        tabs: [
          ["Room in a shared flat, Wiedikon", "rooms.example/wiedikon", "780 francs", "14 min by tram", "1 February"],
          ["Student house Irchel, room 212", "studenthouse.example/irchel-212", "690 francs", "6 min on foot", "1 March"],
          ["Attic room, Oerlikon", "rooms.example/oerlikon", "620 francs", "18 min by train", "1 February"],
          ["Room with a balcony, Altstetten", "flatshare.example/altstetten", "850 francs", "21 min by tram", "15 January"],
          ["Shared flat by the lake", "flatshare.example/lake", "940 francs", "12 min by bus", "1 February"],
        ],
        pick: {
          "": [1, "The shortest way, and 90 francs cheaper than Wiedikon. You can move in on 1 March."],
          "Lowest rent": [2, "It costs 70 francs less than the student house. You take the train for 18 minutes."],
          "Moving in soon": [3, "The only one that is free in January. It costs 160 francs more than the student house."],
          "A short way": [1, "Only 6 minutes on foot. The next best one is 12 minutes by bus."],
        },
      },
      {
        title: "Read for the essay on city trams", kind: "read", topic: "Learning", state: "Read for you", got: "Trams fill up when they come often", art: "rail",
        tabs: [
          ["Why cities bring back the tram", "citypaper.example/tram"], ["Tram or bus: 30 cities compared", "transport.example/tram-or-bus"], ["What a new line does to a street", "streets.example/new-line"], ["How often is often enough?", "transport.example/how-often"],
          ["Rents along new tram lines", "housing.example/rents"], ["Zurich's vote against the underground", "history.example/zurich-vote"], ["Counting passengers the right way", "transport.example/counting"],
        ],
        gist: "Trams fill up when they come often. New lines alone change little.",
        points: [[3, "From one tram every six minutes on, people stop looking at the timetable."], [1, "In 21 of 30 cities, passenger numbers grew after more frequent service, not after new lines."], [4, "Rents near new lines rose in most cities, so some of the people the line was built for moved away."], [5, "Zurich voted against an underground twice and put the money into trams."]],
        next: ["Use the six-minute finding as your main argument.", "Look for one city where it did not work."],
      },
      {
        title: "Apply for the exchange term", kind: "do", topic: "Learning", state: "Steps ready", got: "Three steps, send by 15 February", art: "doc",
        tabs: [["Exchange term: how to apply", "exchange.example/apply"], ["Partner universities 2027", "exchange.example/partners"], ["Letter of motivation: what we look for", "exchange.example/letter"]],
        gist: "You have not applied yet. Three steps are left.",
        points: [[2, "Write a letter of motivation, two pages at most."], [0, "Export your grades as a PDF."], [0, "Send everything by 15 February."]],
      },
      {
        title: "Answer the group about Thursday", kind: "reply", topic: "Learning", state: "Reply written", got: "“Thursday at four works for me…”", art: "talk",
        tabs: [["Group work: can everyone do Thursday at 4?", "campus.example/group-7"], ["Shared slides: trams and rents", "slides.example/group-7"]],
        reply: { to: "your group", theyWant: "They ask if Thursday at four works, and who writes the part about rents.", draft: "Hi all\n\nThursday at four works for me. I can write the part about rents, I have already read about it.\n\nCould somebody else check the numbers on slide [number]?\n\nSee you on Thursday\n[your name]", fillIn: ["Do you want to write the part about rents?", "Which slide needs checking?"] },
      },
      {
        title: "Pick a used laptop", kind: "choose", topic: "Shopping", state: "Comparison ready", got: "Slate 13, 540 francs", art: "shop",
        labels: ["Price", "Battery", "Warranty"], question: "What matters more here?",
        tabs: [["Slate 13, used", "secondhand.example/slate-13", "540 francs", "9 hours", "12 months"], ["Slate 14, used", "secondhand.example/slate-14", "460 francs", "7 hours", "6 months"], ["Norda Air, used", "refurbished.example/norda-air", "610 francs", "12 hours", "12 months"], ["Norda 15, used", "classifieds.example/norda-15", "390 francs", "5 hours", "None"]],
        pick: {
          "": [0, "A year of warranty, and 70 francs less than the Norda Air. The battery lasts 9 hours."],
          "Lowest price": [3, "It costs 150 francs less than the Slate 13. There is no warranty, and the battery lasts 5 hours."],
          "Long battery": [2, "It lasts 12 hours, 3 more than the Slate 13. It costs 70 francs more."],
        },
      },
    ],
    go: [["room zurich student cheap, search", "search.example/?q=room", "Search results"], ["tram vs bus study, search", "search.example/?q=tram", "Search results"], ["used laptop good battery, search", "search.example/?q=laptop", "Search results"], ["Lecture plan, last term", "campus.example/plan-autumn", "In the past"], ["Canteen menu, Monday", "canteen.example/monday", "In the past"], ["Book returned, thank you", "library.example/returned", "Already done"], ["News front page", "dailynews.example", "Home page"], ["What does induced demand mean?", "dictionary.example/induced-demand", "Looked up already"]],
    unsure: [["Pasta with lemon and peas", "kitchen.example/lemon-pasta"], ["Untitled document", "docs.example/untitled"]],
    own: [["Inbox", "mail.example"], ["E-banking", "ebanking.example"], ["Sign in", "login.example"], ["Account overview", "account.example"]],
  },

  curious: {
    name: "AI and events",
    page: ["Agents Day Zurich", "talk", "One day for people who build with AI agents. Talks in the morning, building together in the afternoon.", "18 March. 90 francs, lunch included."],
    groups: [
      {
        title: "Pick which AI events to go to", kind: "choose", topic: "Work", state: "Comparison ready", got: "Agents Day Zurich, 18 March", art: "talk", stays: "Agents Day Zurich",
        labels: ["Date", "Ticket", "Made for"], question: "What do you want from it?",
        tabs: [
          ["Agents Day Zurich", "agentsday.example/zurich", "18 March", "90 francs", "Builders"], ["Small Models Meetup", "meetups.example/small-models", "4 February", "Free", "Engineers"], ["AI in Business Forum", "businessforum.example/ai", "22 April", "690 francs", "Managers"],
          ["Voice Agents Evening", "meetups.example/voice-agents", "11 February", "25 francs", "Builders"], ["Two Days of Open Models, Berlin", "openmodels.example/berlin", "6 and 7 May", "340 francs", "Researchers"], ["Founders and AI Breakfast", "breakfast.example/founders", "26 February", "40 francs", "Founders"],
        ],
        pick: {
          "": [0, "A full day made for builders, for 90 francs. The forum costs 690 and is made for managers."],
          "Meet founders": [5, "The only one made for founders. It is on 26 February and costs 40 francs."],
          "Spend nothing": [1, "The only free one. It is on 4 February and made for engineers."],
          "Go deep": [4, "Two full days, made for researchers. It costs 340 francs, and you have to get to Berlin."],
        },
      },
      {
        title: "Read up on AI agents", kind: "read", topic: "Learning", state: "Read for you", got: "One clear job, one way to check it", art: "team",
        tabs: [
          ["What we learned from 100 agents in daily use", "agentnotes.example/100-agents"], ["Why most agents need fewer tools", "agentnotes.example/fewer-tools"], ["How to test an agent before you trust it", "testing.example/agents"], ["Memory for agents, explained", "explained.example/memory"], ["When one agent is enough", "agentnotes.example/one-agent"],
          ["What agents cost per task", "numbers.example/cost"], ["Agents that ask before they act", "safely.example/ask-first"], ["Small models for simple steps", "numbers.example/small-models"], ["A week with an agent in my inbox", "weekly.example/agent-week"],
        ],
        gist: "Give an agent one clear job and a way to check itself. More tools don't make it better.",
        points: [[1, "Agents with five tools finished more tasks than the same agents with thirty."], [2, "Write down ten tasks with the right answer first, and test every change on them."], [4, "A second agent helps when it checks the first one, and rarely otherwise."], [7, "Simple steps can go to a small model, which cut the cost by more than half."]],
        next: ["Write down ten test tasks for the agent you use most.", "Take away the tools it never uses."],
      },
      {
        title: "Choose a voice tool", kind: "choose", topic: "Work", state: "Comparison ready", got: "Zeisig, 24 francs a month", art: "measure",
        labels: ["Price a month", "Languages", "Free trial"], question: "What matters more here?",
        tabs: [["Amsel, voice for your product", "amsel.example/pricing", "29 francs", "31", "14 days"], ["Dohle, talking assistants", "dohle.example/pricing", "19 francs", "12", "7 days"], ["Kauz, natural voices", "kauz.example/pricing", "49 francs", "54", "None"], ["Zeisig, speech in and out", "zeisig.example/pricing", "24 francs", "28", "30 days"]],
        pick: {
          "": [3, "You can try it free for 30 days. It costs 5 francs less than Amsel and speaks 3 languages fewer."],
          "Lowest price": [1, "It costs 5 francs less than Zeisig. It speaks 12 languages, Zeisig speaks 28."],
          "Most languages": [2, "It speaks 54 languages. It is the most expensive one and has no free trial."],
        },
      },
      {
        title: "Answer the panel invitation", kind: "reply", topic: "Work", state: "Reply written", got: "“Thank you, I'd be glad to join…”", art: "train",
        tabs: [["Invitation: panel on AI at work, 9 April", "workforum.example/panel"], ["Who else is on the panel", "workforum.example/speakers"]],
        reply: { to: "the organisers", theyWant: "They want to know by Monday if you join the panel on 9 April.", draft: "Hello\n\nThank you for the invitation, I'd be glad to join the panel on 9 April.\n\nCould you tell me how long it takes and who is in the audience? One topic I would like to bring is [your topic].\n\nKind regards\n[your name]", fillIn: ["Are you free on 9 April?", "Which topic do you want to bring?"] },
      },
      {
        title: "Send in your talk", kind: "do", topic: "Work", state: "Steps ready", got: "Title and 100 words by 31 January", art: "doc",
        tabs: [["Call for talks, Agents Day Zurich", "agentsday.example/talks"], ["Tips for a talk of 15 minutes", "speaking.example/15-minutes"]],
        gist: "Your talk is not sent in yet. Three steps are left.",
        points: [[1, "Choose one story and one thing people can try at home."], [0, "Send a title and 100 words by 31 January."], [0, "Add a link to one earlier talk."]],
      },
    ],
    go: [["ai events zurich 2027, search", "search.example/?q=events", "Search results"], ["best agent framework, search", "search.example/?q=framework", "Search results"], ["voice ai compare, search", "search.example/?q=voice", "Search results"], ["AI news front page", "ainews.example", "Home page"], ["News front page", "dailynews.example", "Home page"], ["Video: model launch, last week", "videos.example/launch", "In the past"], ["Livestream, ended", "videos.example/livestream", "In the past"], ["Meetup, 9 December", "meetups.example/december", "In the past"], ["You are registered, thank you", "meetups.example/thanks", "Already done"], ["Newsletter confirmed", "weekly.example/confirmed", "Already done"], ["What is a context window?", "explained.example/context", "Looked up already"], ["Token calculator", "numbers.example/tokens", "Looked up already"]],
    unsure: [["Untitled document", "docs.example/untitled"], ["A tool somebody mentioned", "tool.example"], ["Standing desk, oak", "furniture.example/desk"], ["Photos from the last meetup", "photos.example/meetup"]],
    own: [["Inbox", "mail.example"], ["E-banking", "ebanking.example"], ["Sign in", "login.example"], ["Account overview", "account.example"]],
  },
};
for (const p of Object.values(PEOPLE)) {
  for (const g of p.groups) g.n ??= g.tabs.length;
  p.rest ??= { go: p.go.length, ask: p.unsure.length, own: p.own.length };
  p.count ??= p.groups.reduce((sum, g) => sum + g.n, 0) + p.rest.go + p.rest.ask + p.rest.own;
}
