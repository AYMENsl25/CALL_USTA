# Abdulrhman: your script

**Whole talk:** about 8:52 at a normal pace. The limit is 10 minutes, then 2 minutes of questions.

**Your slides:** 1, 2, 3, 4, 6, 10, 11, 12, 13, 14, 15

Say it in your own words. The sentences are short on purpose. **Bold = you speak.** Lines with > are Aymen's, so you know when to start.

---

## Slide 1: Cover

*Starts at about 0:00, takes 0:16*

**Hi everyone. I'm Abdulrhman, this is Aymen, and this is Usta Çağır. In Turkish it means "call a mechanic". The website is live, so you can open it on your phone now.**

## Slide 2: Introduction

*Starts at about 0:16, takes 0:47*

**Imagine you drive a truck and a tyre blows out on the motorway. You call around. Who is coming? What will it cost? You don't know. The usta, the mechanic, drives out without knowing what is broken. And if the truck belongs to a company, the manager often meets the price on the bill. We chose trucks because when one stops, everybody waits: the driver, the load and the company. And all of them miss the same thing: a price they agreed on. Our idea is simple. Agree the price twice: a range before the usta drives out, and a final price before the work starts.**

## Slide 3: Goals

*Starts at about 1:03, takes 0:32*

**Here is what we wanted, and where we are today. The full job works, from the request to the rating. The price is approved twice. The website is live with real login. The AI works, but we tested it with only a few examples. And two goals are still open: nobody has used the phone app on a real phone yet, and we have not run a pilot with real drivers.**

## Slide 4: Demo video

*Starts at about 1:35, takes 1:51*

The video starts by itself and has no sound. Speak over it. The time on the left is the time in the video.

| Video | Who | Say |
|---|---|---|
| 0:00 | **You** | **This is one full job on two phones. I am the driver.** |
| 0:08 | **You** | **I sign up and give my vehicle, so the mechanic knows what to bring.** |
| 0:23 | **You** | **Now I tell the assistant what happened, in my own words. It asks one question, and then it fills in the form for me. In this video the AI's answers are scripted.** |
| 0:38 | **You** | **I check the form, add a photo of the tyre, and ask for help.** |
| 0:49 | Aymen | And I am the usta. The job arrives in Turkish. I see the truck, the warning and the photo. |
| 0:59 | Aymen | I send a price range before I drive. |
| 1:07 | **You** | **I accept, and only now the usta sees my plate.** |
| 1:13 | Aymen | I check the truck and send the final price. |
| 1:18 | **You** | **I accept, so the work can start.** |
| 1:22 | Aymen | I do the repair and finish the job. |
| 1:28 | **You** | **I pay in cash and give five stars.** |
| 1:39 | Aymen | And both of us keep the record. |

If you are late, skip a line. Do not try to catch up.

### Slide 5: Demo: the website

*Aymen speaks (0:33).* Last words: "…This is sample data, and the live map only works with sample data for now."

## Slide 6: System overview

*Starts at about 3:59, takes 0:28*

**This is the whole system. There are two apps: the phone app and the website. Both talk to one database, and the database is the important part. It decides who can see a job, who can change a price, and when work can start. The AI sits on our own server, so the phone never talks to the AI model directly.**

### Slide 7: Technologies

*Aymen speaks (0:27).* Last words: "…The AI model can be Groq or OpenAI, and we can switch without changing the code."

### Slide 8: Agentic folder structure

*Aymen speaks (0:36).* Last words: "…Every hand-off goes through the orchestrator, and a failed test goes back to the coder, two times at most."

### Slide 9: Specs-driven development

*Aymen speaks (0:31).* Last words: "…It is in the code."

## Slide 10: Code review

*Starts at about 6:01, takes 0:30*

**Our process has three steps. A reviewer agent reads the change, five automatic checks run, and then one of us merges it. The review found real problems, like these three. But we want to be honest. No person reviewed the other person's pull request. We planned GitHub Copilot as a second reviewer, and its quota ran out. That is the first thing we would change.**

## Slide 11: Testing

*Starts at about 6:31, takes 0:28*

**We started with 113 checks on the database rules. Now there are 217. The other number I like is 13. Each one is a full job: the real app, the real website and the real rules, with several people in separate browsers. One of them is a cheater with a modified app. It tries six tricks, and all six are refused.**

## Slide 12: Security in the age of AI

*Starts at about 6:59, takes 0:41*

**I attacked our own app. I changed a price of six thousand seven hundred and fifty lira to one lira, and I could accept it. Now the database refuses that, because a price cannot change after it is sent.**

> Aymen: The AI side has its own risks. What a driver writes is treated as data, never as an order, and we test it with twelve attack messages. Phone numbers and plates are hidden before the AI sees them. And there is a daily spending limit, so nobody can run up our bill.

## Slide 13: Biggest challenges

*Starts at about 7:40, takes 0:39*

**In the product, the hard lesson was this: a rule in the app is only a suggestion. And our demo data looked perfect, so it hid bugs. The mechanic never saw the driver's photo, and we only noticed with real accounts.**

> Aymen: In the process, our two branches grew apart and both changed the database. We had to rebuild the live database on a laptop to find a safe way to join them. And once, an update we had not checked stopped the whole website from building.

## Slide 14: Reflection

*Starts at about 8:18, takes 0:25*

**I enjoyed the moment when two phones finished one job together. I will keep testing every attack, and I will stop merging before the checks are green.**

> Aymen: I did not enjoy joining two branches that both changed the database. What we start now: reviewing each other's work, and talking to real drivers and ustas.

⚠️ The "enjoyed" and "did not enjoy" parts are a draft. Change them to what is true for you, here and on the slide.

## Slide 15: Questions

*Starts at about 8:43, takes 0:09*

**Thank you. The website is live at this address. We are happy to take your questions.**

---

## Questions you may get

**Can we download the phone app?**
Not yet. It runs in our tests in a browser. The next step is an Android build on a real phone.

**Is everything you showed live?**
The website is live. The newest job rules are finished in our code, but not on the live database yet. We are joining our two branches first.

**Did you talk to real drivers?**
No, not yet. That is our biggest open question, and it is the next thing we do.

**What if the driver says no to the final price?**
Then no work starts. Who pays for the trip in that case is a rule we still have to decide.

**How will you earn money?**
The plan is a monthly subscription for fleets. We have not tested that with customers.

**How much did the AI write?**
Most of the code was written with AI agents. Our work was the specs, the rules, the tests, and deciding what was right.

If you do not know: "We have not tested that yet." That is a good answer.

## If something goes wrong

- **The video does not play:** type **16** and press Enter. Slides 16 and 17 tell the same story in pictures. To come back, type **5** and press Enter.
- **You are over 8 minutes at slide 12:** read only the titles of slides 13 and 14, then go to questions.
- **The website is slow:** do not open it on stage. Everything you need is on the slides.

## Before the talk

- Open the file in **PowerPoint** on the computer you will use, and check that slide 4 plays. Google Slides will not play the video.
- Use Presenter View. These words are in the notes under each slide.
- Practise once together with a timer, especially slide 4.
