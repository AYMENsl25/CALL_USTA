# Call Usta: team script (Bidu + Aymen)

Deck: **Usta-Cagir-Presentation-v2.pptx** (new slide 12 added). Aim for about 10 minutes, then questions.
**BIDU** and **AYMEN** show who speaks. The words are short on purpose, so say them your own way.

| Slides | Who | Topic | About |
|---|---|---|---|
| 1–3 | Bidu | Cover, our story, goals | 2:00 |
| 4–5 | Aymen | Website screenshots, demo video | 2:30 |
| 6–7 | Bidu | System overview, technologies | 1:15 |
| 8–12 | Aymen | Agents, specs, code review, testing, AI testers | 2:45 |
| 13–14 | Bidu (+ Aymen) | Security, biggest challenges | 1:20 |
| 15–16 | Both | Reflection, questions | 0:30 |

---

## Slide 1: Cover. BIDU

Hi everyone. I'm Bidu, this is Aymen, and this is **Call Usta**, which means "call a mechanic" in Turkish. The website is live, so you can open it while we talk.

## Slide 2: Introduction (our story). BIDU

Before this, I worked on a project that helped fleet companies manage their trucks: where they are, who drives them, and what they cost.

Then something happened to a friend of ours. He was new in Istanbul, and his car broke down on the highway. He didn't know anyone or who to call. He waited **three to four hours**, waving at cars and asking strangers for help.

So we asked ourselves: why is there no button for this?

That is Call Usta. It connects **drivers**, **mechanics** (ustas) and **towing companies** in one app. It works a bit like Uber: you press one button, and your request goes to the nearest mechanic. On the web, the **fleet company manager** sees every truck and approves every price.

And there is one thing that everybody in this story is missing: a price they agreed on. So we agree the price twice. First a range before the usta drives out, then a final price before the work starts.

## Slide 3: Goals. BIDU

What we wanted: one full job, from the request to the rating. A price that is approved twice. A live website with real login. And an AI assistant that fills in the form for the driver.

All of that works today.

**Why is it not on the App Store or Google Play yet?** Three reasons. First, the store needs a developer account, a review, and a privacy policy that covers location and personal data, and that takes time. Second, we wanted the rules to be right before strangers use it, because a wrong price rule in the hands of real users is worse than no app. Third, we haven't tested it with real drivers yet. So for now it runs as a test build, and the website is live. The next step is an Android build on real phones.

> Hand-off: "Aymen will show you what it looks like."

## Slide 4: The website (back office). AYMEN

This is the website for fleet companies. *(Point at each screenshot.)*

- **Fleet overview:** all the company's trucks and open jobs on one page.
- **Prices waiting:** every price a mechanic sends waits here. Nothing starts until the manager approves it.
- **Map:** where the trucks are. For now this uses sample data only.
- **Fleet check:** our staff check each new company before it can use the system.

*(Optional, 20 seconds: open call-usta-backoffice.callusta.workers.dev. If the Wi-Fi is slow, skip it. The slides already show everything.)*

## Slide 5: Demo video. AYMEN

The video has no sound, so I'll talk over it. Here's the scenario: a truck driver gets a flat tyre on the highway, just like our friend.

- He signs up and adds his vehicle, so the mechanic knows what to bring.
- He tells the AI assistant what happened in his own words, and it fills in the form. *(In the video the AI's answers are scripted.)*
- He adds a photo of the tyre and asks for help.
- The usta gets the job in Turkish, with the truck, the warning and the photo.
- The usta sends a **price range**, and the driver accepts. Only now can the usta see the plate.
- On site, the usta sends a **final price**, and the driver accepts again.
- The usta does the repair, the driver pays in cash and gives five stars, and both of them keep the record.

> Hand-off: "Bidu will show you how this works inside."

## Slide 6: System overview. BIDU

Here is the whole system. There are two apps. The **phone app** is for drivers, ustas and towing companies. The **website** is for fleet managers and our staff.

Both talk to **one database**, and the database makes the rules: who can see a job, who can change a price, and when work can start.

Between them sits **our server**. It checks the login, hides personal data like phone numbers and plates, and sets the limits. The AI is behind our server too, so the phone never talks to the AI directly.

## Slide 7: Technologies. BIDU

- **Expo / React Native:** one code base for Android and iPhone, with maps from MapLibre.
- **Next.js on Cloudflare:** the website and our server in one project.
- **Supabase (Postgres):** login, photos and access rules in one place.
- **AI:** OpenAI or Groq. Switching between them is a setting, not a code change.

**What we did:** the full job flow, two price approvals, the live website, and the AI intake.
**What we didn't do yet:** store release, real GPS on the live map, online payment (cash only for now), and a pilot with real drivers.

> Hand-off: "Aymen will explain how we built it."

## Slide 8: Agentic folder structure. AYMEN

We built most of this with AI agents, mainly Claude Code, so we organised the repo for agents.

**How the work flows:**

```
            Orchestrator (main Claude session)
     gives out one task card at a time, owns the plan
        |          |          |          |          |
   Researcher    Coder      Tester    Reviewer   Integrator
   checks facts  builds     runs      reads      merges and
   that may be   exactly    tests;    only,      runs the
   out of date   one card   a failure ranks      whole CI
                            goes back problems
                            (2x max)  P0 to P2
```

- The agents **never talk to each other**. Every hand-off goes through the orchestrator, so one place always knows what is going on.
- **Swarming:** independent cards run in parallel, each in its own **git worktree**, so the agents don't step on each other's files.

**The folders, quickly:**

- `.claude/agents/`: one file per agent: its job, and which tools it can use. For example, the reviewer can only read.
- `AGENTS.md` (one per app): the first file an agent reads. It lists the rules that are easy to break.
- `docs/specs/`: *what* we build and why.
- `docs/plans/`: *how* we build it, as small task cards.
- `brain/`: a memory vault, so lessons from one session carry over to the next.

**Skills:** reusable instructions we load when needed. *Spec Kit* gives us specify, plan, tasks and implement. *Superpowers* gives us brainstorming, test-driven development and code review. We also used the Supabase and Postgres best-practice skills.
**Hooks:** scripts that run by themselves. For example, when a session starts, a hook loads the brain index, so every agent starts with our lessons.

## Slide 9: Spec-driven development. AYMEN

We write the spec first and the code last. Here is one rule followed all the way:

1. **Spec:** "The AI can never give a price."
2. **Plan:** this becomes a task card, and the failing test comes first.
3. **Code:** the AI's answer has no field for a price.
4. **Test:** we send a fake price and check that it disappears.

So the rule isn't only written in the prompt. It's built into the code.

## Slide 10: Code review. AYMEN

Every change goes through three steps: the **reviewer agent** reads it, **five CI checks** run, and then one of us merges it.

We also used **another code agent, GitHub Copilot**, as a second reviewer on pull requests. A different model catches different mistakes. *(If true for you: "Its quota ran out near the end, so not every pull request got a second review.")*

Some real problems the review found: taking a job and saving its price were two separate steps, so one could fail alone; and nothing limited how much the AI could spend.

## Slide 11: Testing. AYMEN

217 database checks and 13 full jobs run in every CI run. Each full job uses the real app, the real website and the real rules, with each person in their own browser. One of them is a **cheater** with a modified app. He tries six tricks, and all six are refused.

## Slide 12 (NEW): AI testers that act like real people. AYMEN

Our tests follow a script, and real people don't. So the next step is **AI testers**.

- **Playwright Test Agents:** a planner, a generator and a healer. You describe a test in plain English, they write it, and they repair it when the screen changes.
- **Browser Use:** an AI agent opens a real browser and clicks around like a person.

We give each agent a **persona**: a panicked new driver in Istanbul, an usta who only reads Turkish, a busy fleet manager, and a cheater.

**We haven't run this yet.** These are our estimates: about **85%** of AI users finish a request without getting stuck, we expect **6 to 10 UX problems** per round, and about **twice the edge cases** our scripted tests find.

> Hand-off: "Bidu, tell them how we attacked our own app."

## Slide 13: Security in the age of AI. BIDU

I attacked our own app. With a modified app, I changed a **₺6,750 repair to ₺1** and accepted it. Now the database refuses that, because a price can't change after it's sent.

The AI has its own risks too:

- **Prompt injection:** what a driver writes is treated as data, never as a command. We test this with 12 attack messages.
- **An invented price:** the AI's answer has no field for one.
- **Privacy:** phone numbers and plates are hidden before the AI sees the text.
- **Cost:** a daily spending limit, so nobody can run up our bill.

## Slide 14: Biggest challenges. BIDU, then AYMEN

**BIDU:** In the product, the big lesson was that a rule in the app is only a suggestion, so we moved the rules into the database. Also, our demo data looked perfect, and that hid bugs. Ustas never saw the driver's photo, and we only found that with real accounts.

**AYMEN:** In the process, our two branches grew apart and both changed the database. We rebuilt the live database on a laptop to find a safe way to join them. And once, an update we hadn't checked broke the whole website build.

## Slide 15: Reflection. BOTH (short)

**BIDU:** Keep: rules in the database, and a test for every attack.
**AYMEN:** Start: reviewing each other's work, and talking to real drivers and ustas.

## Slide 16: Questions. BIDU

Thank you! The website is live at this address. We're happy to take your questions.

---

## Quick answers to likely questions

- **Can I download the app?** Not yet. The next step is an Android build on real phones.
- **Did you talk to real drivers?** Not yet. That's our biggest open question.
- **Are the AI tester numbers real?** No, they're estimates. We haven't run it yet.
- **How much did AI write?** Most of the code. We wrote the specs, the rules and the tests, and decided what was right.
- **What if the driver says no to the final price?** Then no work starts.
- If you don't know: "We haven't tested that yet."

## Backup

- **The video doesn't play:** type **17** and press Enter (the demo in pictures). Type **6** to come back.
- **Running late at slide 13:** read only the titles of slides 14 and 15.
