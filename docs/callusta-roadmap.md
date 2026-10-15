# Development Roadmap

*September 2026*

---

## Where We Are

The full driver/mechanic app is built and working, running on a real, permanently saved system now — not practice data. For a driver requesting help and a mechanic responding to it:

- **One-tap repair request**, with location filled in automatically
- **A live map** showing nearby mechanics and how far away they are
- **An upfront price**, which the driver reviews and approves before any work starts
- **In-app chat** with the mechanic
- **Secure payment**
- **A digital receipt**
- **A rating**, left for the mechanic once the job is done

On top of that, three things that weren't there before are now real and running:

### The real system underneath

Real accounts, real saved data, and a setup built to handle growth as more drivers, mechanics, and companies come on board — without needing to be rebuilt later. It's also built to stay cost-efficient, with no ongoing spend until the business itself is generating revenue.

### Fleet Tools — for trucking companies

A dashboard for a trucking company's manager to see what their drivers are spending, and to **approve or decline a repair before it happens** — not after seeing the bill. Every request from a company driver, no matter the size, waits for that approval before a mechanic is dispatched. This is what makes it possible to bring on companies as customers, not just individual drivers, and it also handles billing on the company's own terms instead of a driver paying by card on the spot.

### Support & Operations Tools — for running the business

A dashboard for the team running things day to day: a queue of open issues to work through, and the ability to look up any driver, mechanic, or job when something needs checking.

### Towing — its own real service

Not every breakdown is something a mechanic can fix on the spot — sometimes the truck needs to be towed first. That couldn't be left as something a mechanic quietly arranges on the side, since it's its own service, priced on its own, and sometimes needed with no repair at all. So towing companies can now sign up on their own and take tow jobs directly, and if a truck needs both a tow and a repair, the system tries a mechanic who does both first (one dispatch instead of two), and calls in a dedicated towing company if none are free.

---

## This Week: Making Towing Reliable

Once towing was actually running, a real gap showed up: nothing in the system said *where* a tow should actually go. This week closes that gap, with three pieces:

**A real destination, every time.** If a driver just needs a tow, they now say where to. If a mechanic ends up assigned to a tow-and-repair job, the destination is their own shop, automatically. Whoever's about to quote a tow price sees the pickup and drop-off, and roughly how far apart they are, before naming a number.

**A real backup plan.** If no towing company is free, the system now tries a mechanic who also tows before giving up. If truly nobody is available, the driver is told plainly, with a suggestion to try a mobile mechanic instead — since that might get the truck moving without a tow at all.

**A way to hand off what you can't finish.** A mechanic might drive out expecting to fix something on the spot, then find on arrival that it actually needs a real shop — one they don't have themselves. Instead of that job getting stuck, they can now hand off what they found to a shop-based mechanic who can take it from there, and still get paid for the trip and the correct diagnosis, even though someone else finishes the repair.

This is built and just finished — the next step is testing it thoroughly before it's relied on for real jobs, the same care that went into everything built before it.

---

## What Comes Next: Going Live

Three things stand between what's built and a real, public launch:

**Getting the app onto phones for real.** Right now it runs as a demo build. Publishing it to the App Store and Google Play needs a developer account set up first — usually under the business's own name — which hasn't been done yet. Happy to walk through that whenever it's useful.

**Real payment processing.** The payment step in the app is currently a stand-in, built so the rest of the flow could be tested end to end. Connecting it to a real payment processor — so money actually moves, mechanics get paid out, and the platform takes its cut — is real, scoped work, done once the operational pieces above it are settled.

**Verifying who's actually behind a driver or mechanic account.** Before someone's license or certification is trusted for a real job, it needs to be checked against an official record — not just uploaded and reviewed by eye. That means connecting to a real verification service first, rather than building a manual review process now and having to redo it once that's sorted out.

---

## In Short

The core app, the real system underneath it, fleet tools, operations tools, and towing as its own service are all built and running. This week added the piece towing was missing — a real destination and a real backup plan. What's left is what it takes to go fully live: distribution, real payments, and real credential checks.
