---
key: checkout-review
title: "Checkout incident review, Nov 30"
headerText: "Tidewater Supply Co. · Incident review"
threads:
  - {author: maya, open: true, block: "On November 30 the warehouse sync", quote: "a little over an hour", daysAgo: 4, time: "10:12", body: "Can we give the exact minutes here?"}
  - {author: maya, open: true, block: "This review covers what happened", quote: "what remains open", daysAgo: 4, time: "10:15", body: "Link the open items to their owners."}
  - {author: dev, open: true, block: "At 19:42 the order rate", quote: "the order rate passed", daysAgo: 4, time: "11:02", body: "Check this against the payments log, not just the dashboard."}
  - {author: maya, open: true, block: "At 19:42 the order rate", quote: "carts began to wait", daysAgo: 4, time: "11:20", body: "How many customers saw a slow page?"}
  - {author: dev, open: true, block: "At 20:05 the on-call engineer", quote: "turned off the hold", daysAgo: 3, time: "09:30", body: "Note who approved this at the time."}
  - {author: maya, open: true, block: "At 20:51 checkout times", quote: "back to normal", daysAgo: 3, time: "14:40", body: "Normal by which measure?"}
  - {author: maya, open: true, block: "The sync waited on inventory counts", quote: "nobody had tested it at peak load", daysAgo: 3, time: "15:05", body: "Is this a blame-free way to say it?"}
  - {author: dev, open: true, block: "Run a load test of the sync", quote: "before the January sale", daysAgo: 2, time: "10:45", body: "Booked for January 6, pending the test data."}
  - {author: maya, open: true, block: "Add an alert when checkout", quote: "two seconds", daysAgo: 2, time: "16:20", body: "Two seconds at which percentile?"}
versions: []
---

On November 30 the warehouse sync held carts open while it waited on inventory counts, and checkout slowed for a little over an hour.

This review covers what happened, what we changed that night, and what remains open.

## What happened

At 19:42 the order rate passed its peak-season high, and carts began to wait on the warehouse sync. Each cart held its items until the sync confirmed the count, and the counts were slow because the warehouse system was busy with returns.

At 20:05 the on-call engineer turned off the hold, so carts read the last known count instead of waiting for a new one. Checkout times began to fall within two minutes.

At 20:51 checkout times were back to normal, and the incident was closed at 21:10 after twenty minutes without a slow request.

## Why it happened

The sync waited on inventory counts by design, because an oversold item costs a refund and an apology. The design was sound for normal days, but nobody had tested it at peak load, and the warehouse system slows down when returns arrive in bulk.

## What we changed that night

- The hold was turned off and has stayed off.
- Oversold items are now caught after the order and the customer is told within an hour.

## What remains open

- Run a load test of the sync before the January sale.
- Add an alert when checkout takes longer than two seconds for five minutes.
- Write the change into the operations handbook.

| Time | Event |
| --- | --- |
| 19:42 | Order rate passes the peak-season high |
| 20:05 | Hold turned off |
| 20:51 | Checkout times back to normal |
| 21:10 | Incident closed |
