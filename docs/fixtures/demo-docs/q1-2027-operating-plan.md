---
key: plan
title: Q1 2027 operating plan
headerText: "Tidewater Supply Co. · Draft"
# Threads anchor to a block by the start of its text (block) and to the exact words they quote (quote).
# A block that matches nothing makes the thread detached; a quote that no longer occurs in its block attaches
# the thread to the paragraph.
threads:
  - author: dev
    open: true
    block: "Peak season closed with order volume"
    quote: "checkout errors at their lowest rate since we started measuring"
    daysAgo: 0
    time: "11:02"
    body: "Lowest since March 2025, when the dashboard went live. Say so, or a reader will assume years."
    replies:
      - author: maya
        daysAgo: 0
        time: "13:40"
        body: "Agreed. Adding the date to the footnote."
  - author: ines
    open: true
    block: "We will hold checkout reliability"
    quote: "spend the quarter on supplier intake"
    daysAgo: 1
    time: "16:12"
    body: "Can we name the owner here instead of in the list below?"
  - author: renee
    open: true
    block: "Hiring stays frozen through March"
    quote: "Hiring stays frozen"
    daysAgo: 4
    time: "09:30"
    body: "Is this still true after the board call?"
  - author: ines
    open: true
    block: "The returns desk moves to the new queue"
    quote: "returns desk moves to the new queue"
    daysAgo: 6
    time: "14:05"
    body: "This section was cut. Do we still need the returns change in the plan?"
  - author: dev
    open: false
    block: "Two things changed in the fall"
    quote: "Payment retries moved off the request path"
    daysAgo: 9
    time: "10:15"
    body: "Worth linking the October write-up here once it exists."
  - author: ines
    open: false
    block: "The January sale is the first real test"
    quote: "freeze the payment path a week before it starts"
    daysAgo: 9
    time: "11:40"
    body: "A week is tight. Can we say ten days?"
  - author: renee
    open: false
    block: "A new supplier fills in four forms today"
    quote: "waits for each team to finish before the next one starts"
    daysAgo: 8
    time: "15:20"
    body: "Supplier operations agrees with this description."
  - author: tomas
    open: false
    block: "The plan holds headcount flat"
    quote: "Nothing here needs board approval"
    daysAgo: 8
    time: "09:05"
    body: "Confirmed with finance on Friday."
  - author: dev
    open: false
    block: "Each priority has one owner"
    quote: "one number that tells us whether it worked"
    daysAgo: 7
    time: "13:55"
    body: "Should the numbers be weekly or monthly?"
  - author: ines
    open: false
    block: "The largest risk is a repeat"
    quote: "a repeat of the November carrier delay"
    daysAgo: 7
    time: "17:10"
    body: "Add the backup carrier's name once the contract is signed."
  - author: aiko
    open: false
    block: "Supplier onboarding depends on two people"
    quote: "depends on two people"
    daysAgo: 6
    time: "10:30"
    body: "We are hiring a contractor to cover the second seat."
  - author: renee
    open: false
    block: "The intake form needs a security review"
    quote: "security review"
    daysAgo: 5
    time: "12:45"
    body: "Review booked for January 6."
  - author: tomas
    open: false
    block: "Inventory counts drift"
    quote: "Inventory counts drift"
    daysAgo: 5
    time: "16:00"
    body: "The cycle count schedule is in the appendix now."
  - author: dev
    open: false
    block: "The retry queue holds a failed payment"
    quote: "tries it again three times"
    daysAgo: 3
    time: "09:50"
    body: "Three is right; the fourth attempt never succeeded in testing."
  - author: aiko
    open: false
    block: "Carts used to stay open"
    quote: "held the cart open"
    daysAgo: 2
    time: "14:25"
    body: "Good explanation. Can we reuse this in the handbook?"
# The versions of docs/mock/History.dc.html, oldest first. blocks: how many leading blocks of this text the version
# holds; the newest is the current text.
versions:
  - rev: 2
    kind: import
    label: "Imported from plan-v3.docx"
    author: maya
    daysAgo: 10
    time: "08:47"
    blocks: 33
  - rev: 18
    kind: named
    label: "First full draft"
    author: maya
    daysAgo: 9
    time: "17:10"
    blocks: 45
  - rev: 22
    kind: auto
    label: ""
    author: maya
    daysAgo: 8
    time: "15:28"
    blocks: 51
  - rev: 31
    kind: named
    label: "Sent to leadership"
    author: maya
    daysAgo: 7
    time: "09:15"
    blocks: 57
  - rev: 35
    kind: pre_restore
    label: "Before restore"
    author: maya
    daysAgo: 5
    time: "10:03"
    blocks: 61
  - rev: 38
    kind: auto
    label: ""
    author: ines
    daysAgo: 1
    time: "16:40"
    blocks: 63
  - rev: 41
    kind: auto
    label: ""
    author: maya
    daysAgo: 0
    time: "13:52"
    blocks: 65
  - rev: 42
    kind: current
    label: ""
    author: maya
    daysAgo: 0
    time: "14:14"
    blocks: 0
---

Draft for leadership review · Tidewater Supply Co.

## 1. Where we are

Peak season closed with order volume up on last year and checkout errors at their lowest rate since we started measuring.[^dashboard] The gains came from work that finished in October, and most of it has not yet been written down. This plan starts there, because the quarter depends on keeping what we fixed.

Two things changed in the fall. Payment retries moved off the request path, and the warehouse sync stopped holding carts open while it waited on inventory counts. Neither change was large, and both are easy to undo by accident.

### Peak season results

| Measure | Nov 2025 | Nov 2026 |
| --- | --- | --- |
| Orders shipped | 41,200 | 48,900 |
| Checkout error rate | 3.1 | 1.4 |
| On-time shipments | 94.2% | 97.8% |

## 2. Priorities for the quarter

We will hold checkout reliability where it is and spend the quarter on supplier onboarding, which is now the slowest step between a signed contract and a first shipment. Three priorities follow, in order.

1. Keep checkout boring during the January sale.
2. Cut supplier onboarding from weeks to days.
   - One intake form in place of four.
   - A named owner for every new supplier.
3. Write down what changed in October.

### Checkout reliability

The January sale is the first real test of the fall changes under load. We will freeze the payment path a week before it starts, run the peak-season drill once more with the new retry queue, and keep one engineer on call who was not part of the original work.

Hiring stays frozen through March, with one exception: the on-call rotation needs a fourth person before the sale, and that request is already with finance.

### Supplier onboarding

A new supplier fills in four forms today, each owned by a different team, and waits for each team to finish before the next one starts. Nobody owns the whole path, so nobody notices when a supplier has been waiting for two weeks. We will replace the four forms with one and give every new supplier a named owner on the first day.

- Intake form live by the end of January.
- Owners assigned for every supplier signed since November.
- Weekly review of anyone waiting longer than five working days.

## 3. Budget

The plan holds headcount flat apart from the on-call hire and moves $180,000 from peak staffing into the onboarding work. Nothing here needs board approval, and the detail by team follows.

| Team | Q4 2026 | Q1 2027 |
| --- | --- | --- |
| Checkout | $410,000 | $395,000 |
| Supplier operations | $260,000 | $440,000 |
| Warehouse systems | $330,000 | $345,000 |

### Owners

Each priority has one owner and one number that tells us whether it worked.

| Priority | Owner | Number we watch |
| --- | --- | --- |
| Checkout during the January sale | Dev Okafor | Failed payments per thousand checkouts, below 2.0 every day of the sale |
| Supplier onboarding | Aiko Tanabe | Working days from signed contract to first shipment, under 8 by March |
| The October write-up | Ines Halloran | Published to the operations handbook by January 31 |

The owners report on their number every Monday in the operations review. A number that misses two weeks in a row comes to the leadership meeting with a plan, not an apology. The owner of a priority can ask any team for help, and the team lead decides how to give it; nobody waits for a meeting to start the work.

Supplier onboarding has the longest list of open questions, so Aiko will keep a short running log in the shared planning folder. Anyone who touches a new supplier adds a line when the supplier moves to the next step, and the weekly review reads from that log instead of from four separate inboxes.

The October write-up is the smallest of the three and the easiest to postpone, which is why it has a date. Ines will interview the four people who made the changes, collect the configuration they touched, and write it as a page a new engineer could follow on a bad night.

None of the owners works alone. Dev has the checkout team and the warehouse lead for the sale, Aiko has supplier operations and one engineer from the intake work, and Ines has an hour a week from each person she interviews. If an owner needs more than that, the request comes to the leadership meeting with the number it is meant to move.

\pagebreak

## 4. Risks

The largest risk is a repeat of the November carrier delay during the January sale. Two of our three carriers share a regional hub, and when that hub closed for a day in November, a quarter of our parcels sat on the dock overnight. We have asked a third carrier for a standby agreement and expect an answer before the sale.

Supplier onboarding depends on two people who know the current forms well. If either is out during the switch to the new intake form, suppliers already in progress could stall. We will pair each of them with someone from supplier operations for the first three weeks of January, and keep the old forms readable until every supplier signed since November has finished.

The intake form needs a security review before it collects bank details. The review team is booked through mid-January, so the form will go live in two steps: contact and catalog details first, payment details after the review.

Inventory counts drift during sales, when returns and new stock arrive faster than the cycle counts can follow. The warehouse sync no longer holds carts while it waits, but a wrong count can still sell an item we do not have. We will run an extra cycle count on the hundred busiest items the evening before the sale and again on its third day.

| Risk | Likelihood | Effect | What we do |
| --- | --- | --- | --- |
| Carrier hub closes during the sale | Medium | Late shipments for a quarter of orders | Standby agreement with a third carrier |
| An onboarding expert is out in January | Medium | Suppliers in progress stall | Pairing for three weeks; old forms stay readable |
| Security review runs late | Low | Payment details collected later | Two-step launch of the intake form |
| Counts drift during the sale | High | Oversold items, refunds | Extra cycle counts on the busiest items |

The checkout risks are smaller than they were a year ago, which is itself a risk: the work that made them small is the work most likely to be undone by a well-meant change. The freeze before the sale covers the payment path, the retry queue and the warehouse sync. Changes to anything else go ahead as usual, with the on-call engineer told about each one the day it ships.

We are not planning for a second carrier closure in the same month, a payment provider outage longer than an hour, or a week-long warehouse closure. Each would hurt, and each has a plan in the operations handbook that this quarter does not change.

Every risk in the table has an owner, and the owner checks it at the Monday review until the sale is over. A risk that grows between reviews is raised in the team channel the same day rather than saved for the meeting. When a risk is retired, the owner says so in the review notes, with the reason, so that nobody keeps planning around a problem that no longer exists.

We will also keep a short list of near misses during the sale: anything that nearly went wrong and did not. Near misses are cheaper to learn from than incidents, and the list feeds the spring plan.

\pagebreak

## 5. Calendar

The quarter has three fixed points: the January sale, the intake form launch and the October write-up. Everything else moves around them.

| Week of | What happens | Owner |
| --- | --- | --- |
| January 5 | Payment path freeze begins; extra cycle count | Dev Okafor |
| January 12 | January sale, five days | Dev Okafor |
| January 19 | Sale review; freeze ends | Dev Okafor |
| January 26 | Intake form, first step; October write-up due | Aiko Tanabe, Ines Halloran |
| February 9 | Security review of the payment step | Renee Marsh |
| February 23 | Intake form, payment step | Aiko Tanabe |
| March 9 | Old forms retired | Aiko Tanabe |
| March 23 | Quarter review | Maya Lindqvist |

The sale review is short on purpose: one page from the on-call engineer and one from the warehouse lead, read in the meeting rather than before it. If the review finds something the freeze should have covered, the freeze list grows for the spring sale.

The old forms are retired only when the weekly review shows no supplier still using them. If that has not happened by March 9, the date moves and the reason goes in the quarter review.

Holidays are light this quarter, but two people on the onboarding work have leave booked in February. Aiko has already moved the payment step of the intake form so that neither absence falls in the week it goes live.

The quarter review on March 23 looks back at all three priorities and their numbers, and it is where the spring plan starts. Drafts of the spring plan should not begin before then, so that the review is read for what it found rather than for what it can justify.

\pagebreak

## Appendix: October changes

This appendix is the first draft of the October write-up. It records what changed, why, and how to tell whether it is still in place. The full version will live in the operations handbook.

### Payment retries

The retry queue holds a failed payment for a short time and tries it again three times before telling the customer. Before October, the retry happened while the customer waited on the checkout page, so a slow payment provider made checkout slow for everyone. Now the customer sees a confirmation page at once, and a payment that still fails after the third attempt sends an email asking them to try another card.[^retries]

To check that the change is still in place, look at the queue's dashboard during a busy hour: it should show retries in progress and no checkout requests waiting on the provider. If the queue is empty while checkout is slow, the retries have moved back onto the request path.

### Warehouse sync

Carts used to stay open while the warehouse sync checked inventory counts, which held the cart open for as long as the count took. During peak hours that could be several seconds, and a customer who gave up left a reserved item behind for twenty minutes. The sync now reads the last count it has and corrects it afterward, so a cart never waits on the warehouse.

The cost is that a cart can now accept an item the warehouse has just sold out of. That happened eleven times in November, and each time the customer was told within an hour and offered a substitute or a refund.[^oversold]

Inventory counts drift for reasons that have nothing to do with the sync: a damaged box set aside, a return shelved in the wrong bay, a count taken while a picker was still working the aisle. The sync change did not make the drift worse, but it made the drift visible to customers in a way it was not before, because an item that was counted but not on the shelf now reaches the cart instead of holding it.

The warehouse team has started marking damaged and misplaced items in the system the moment they are found, rather than at the end of the shift. That alone halved the oversold items in the last two weeks of November.

### What did not change

The changes were narrow on purpose. Each touched one part of the system and left the rest alone, so that if something went wrong the cause would be easy to find.

The payment provider, the checkout pages and the warehouse system itself are the same as before October. The returns desk moves to the new queue in the spring, not this quarter, and nothing here depends on it.

### How to undo it safely

Both changes can be turned off from the operations settings page, one at a time, without a release. Turning either off during a sale would bring back the problems they fixed, so the switch is limited to the on-call engineer and the checkout lead. If a change has to be undone, write down the time and the reason in the incident log, and tell the owners of the first two priorities the same day.

A change to the retry count, the queue's hold time or the sync's correction schedule counts as a change to the payment path for the purposes of the freeze. Small as they are, each of those numbers was chosen by testing under load, and the tests are in the appendix of the November load report.

### Measurements to keep

Three numbers tell us whether the October changes are still doing their job, and all three are on the operations dashboard today. Each one has a normal range, and a reading outside it for more than an hour is worth a message to the on-call engineer.

| Number | Normal range | Where to find it |
| --- | --- | --- |
| Failed payments per thousand checkouts | Under 2.0 | Payments dashboard |
| Payments waiting in the retry queue | Under 40 at peak | Queue dashboard |
| Oversold items per day | Under 3 | Warehouse report |

The failed payment rate is the number customers feel. It rose above 2.0 only twice in November, both times during a payment provider slowdown that the retry queue absorbed. If it rises without a provider problem, the first thing to check is whether the retries have moved back onto the request path.

The retry queue's length is the early warning. A queue that grows steadily for an hour means the provider is slow or the retry timing has changed, and either needs a look before the failed payment rate moves.

Oversold items are the price of the warehouse sync change. Three a day is the level at which the customer service team can still call every customer the same day; above that, the cycle counts are falling behind and the warehouse lead should know.

These numbers belong in the Monday review for the whole quarter, not just the January sale. They are cheap to read and they are the first place a regression will show.

### Open questions

Two questions are still open and will be answered in the full write-up. First, whether the retry queue should send its email after the second attempt rather than the third, which would tell customers sooner at the cost of a few payments that would have gone through. Second, whether the warehouse sync should check counts more often during a sale, which would reduce oversold items but put more load on the warehouse system at its busiest.

Neither question blocks the January sale. Both need numbers we will only have after it, which is one more reason to run the sale review the week it ends.

The full write-up will also record who made each change and who reviewed it, so that the next person who touches the payment path knows whom to ask. Most of what we learned in October lives in a handful of conversations and two long threads in the team channel. Writing it down is the cheapest insurance this plan buys, and the only priority that will still be paying for itself a year from now.

[^dashboard]: Failed payment attempts per thousand checkouts, from the payments dashboard, which went live in March 2025.
[^retries]: Three attempts over ten minutes; the email goes out within a minute of the third failure.
[^oversold]: Eleven oversold items out of 48,900 orders shipped in November.
