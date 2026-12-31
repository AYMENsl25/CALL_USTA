# Aymen: your script

**Whole talk:** about 8:52 at a normal pace. The limit is 10 minutes, then 2 minutes of questions.

**Your slides:** 4, 5, 7, 8, 9, 12, 13, 14

Say it in your own words. The sentences are short on purpose. **Bold = you speak.** Lines with > are Abdulrhman's, so you know when to start.

---

### Slide 1: Cover

*Abdulrhman speaks (0:16).* Last words: "…The website is live, so you can open it on your phone now."

### Slide 2: Introduction

*Abdulrhman speaks (0:47).* Last words: "…Agree the price twice: a range before the usta drives out, and a final price before the work starts."

### Slide 3: Goals

*Abdulrhman speaks (0:32).* Last words: "…And two goals are still open: nobody has used the phone app on a real phone yet, and we have not run a pilot with real drivers."

## Slide 4: Demo video

*Starts at about 1:35, takes 1:51*

The video starts by itself and has no sound. Speak over it. The time on the left is the time in the video.

| Video | Who | Say |
|---|---|---|
| 0:00 | Abdulrhman | This is one full job on two phones. I am the driver. |
| 0:08 | Abdulrhman | I sign up and give my vehicle, so the mechanic knows what to bring. |
| 0:23 | Abdulrhman | Now I tell the assistant what happened, in my own words. It asks one question, and then it fills in the form for me. In this video the AI's answers are scripted. |
| 0:38 | Abdulrhman | I check the form, add a photo of the tyre, and ask for help. |
| 0:49 | **You** | **And I am the usta. The job arrives in Turkish. I see the truck, the warning and the photo.** |
| 0:59 | **You** | **I send a price range before I drive.** |
| 1:07 | Abdulrhman | I accept, and only now the usta sees my plate. |
| 1:13 | **You** | **I check the truck and send the final price.** |
| 1:18 | Abdulrhman | I accept, so the work can start. |
| 1:22 | **You** | **I do the repair and finish the job.** |
| 1:28 | Abdulrhman | I pay in cash and give five stars. |
| 1:39 | **You** | **And both of us keep the record.** |

If you are late, skip a line. Do not try to catch up.

## Slide 5: Demo: the website

*Starts at about 3:26, takes 0:33*

**That driver paid for the repair. Many drivers work for a company, so the company gets this website. The manager sees the fleet, and every price that is waiting. Nothing starts until the manager approves it. On the right is the map, and the page where our staff check a new company before it can use the system. This is sample data, and the live map only works with sample data for now.**

### Slide 6: System overview

*Abdulrhman speaks (0:28).* Last words: "…The AI sits on our own server, so the phone never talks to the AI model directly."

## Slide 7: Technologies

*Starts at about 4:27, takes 0:27*

**The same picture, now with the technology. The phone app is Expo, so we write it once for Android and iPhone. The website and our server are Next.js, running on Cloudflare. The database is Supabase: login, photos and access rules in one place. The AI model can be Groq or OpenAI, and we can switch without changing the code.**

## Slide 8: Agentic folder structure

*Starts at about 4:54, takes 0:36*

**We built this with AI agents, so the repo is made for them. On the left, every file has a fixed place, and the first file tells an agent which rules are easy to break. On the right, five agents with one job each. The coder writes, the tester runs, the reviewer can only read. They never talk to each other. Every hand-off goes through the orchestrator, and a failed test goes back to the coder, two times at most.**

## Slide 9: Specs-driven development

*Starts at about 5:30, takes 0:31*

**We wrote the specs first. Here is one rule, followed all the way. The spec says the AI can never give a price. The plan turned that into a task. In the code, the AI's answer simply has no field for a price. And a test sends a fake price and checks that it disappears. So the rule is not only in the prompt. It is in the code.**

### Slide 10: Code review

*Abdulrhman speaks (0:30).* Last words: "…That is the first thing we would change."

### Slide 11: Testing

*Abdulrhman speaks (0:28).* Last words: "…It tries six tricks, and all six are refused."

## Slide 12: Security in the age of AI

*Starts at about 6:59, takes 0:41*

> Abdulrhman: I attacked our own app. I changed a price of six thousand seven hundred and fifty lira to one lira, and I could accept it. Now the database refuses that, because a price cannot change after it is sent.

**The AI side has its own risks. What a driver writes is treated as data, never as an order, and we test it with twelve attack messages. Phone numbers and plates are hidden before the AI sees them. And there is a daily spending limit, so nobody can run up our bill.**

## Slide 13: Biggest challenges

*Starts at about 7:40, takes 0:39*

> Abdulrhman: In the product, the hard lesson was this: a rule in the app is only a suggestion. And our demo data looked perfect, so it hid bugs. The mechanic never saw the driver's photo, and we only noticed with real accounts.

**In the process, our two branches grew apart and both changed the database. We had to rebuild the live database on a laptop to find a safe way to join them. And once, an update we had not checked stopped the whole website from building.**

## Slide 14: Reflection

*Starts at about 8:18, takes 0:25*

> Abdulrhman: I enjoyed the moment when two phones finished one job together. I will keep testing every attack, and I will stop merging before the checks are green.

**I did not enjoy joining two branches that both changed the database. What we start now: reviewing each other's work, and talking to real drivers and ustas.**

⚠️ The "enjoyed" and "did not enjoy" parts are a draft. Change them to what is true for you, here and on the slide.

### Slide 15: Questions

*Abdulrhman speaks (0:09).* Last words: "…We are happy to take your questions."

---

## Questions you may get

**Was the AI in the video real?**
The answers in the video are scripted, so the recording is the same every time. The server around it is the real one: login check, hidden data, limits.

**What happens if the AI is down?**
The driver gets the normal form and can still ask for help. The AI is never needed.

**Which AI model do you use?**
OpenAI by default, and Groq as another option. It is a setting. (Check before the talk which one is switched on.)

**What about privacy, KVKK?**
Audio is not stored. Phone, ID and plate numbers are hidden before the AI sees the text, and the text is deleted after 30 days. The AI companies are in the US, so we need legal advice before a launch.

**Does the live map work?**
Only with sample data. Real truck positions need the driver's location, and a privacy rule for it.

**Why do the agents not talk to each other?**
So there is one place that knows what is going on. If something fails, we know who had the card.

If you do not know: "We have not tested that yet." That is a good answer.

## If something goes wrong

- **The video does not play:** type **16** and press Enter. Slides 16 and 17 tell the same story in pictures. To come back, type **5** and press Enter.
- **You are over 8 minutes at slide 12:** read only the titles of slides 13 and 14, then go to questions.
- **The website is slow:** do not open it on stage. Everything you need is on the slides.
