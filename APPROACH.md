# Approach

## The friction

I wanted one deposit to touch all four vaults, so a person looking at the transaction cannot tell which one got the money. The short call, `deposit`, does not let me choose how. On a group it always goes through the router, as one call. The call that does let me choose, `prepareDeposit`, builds four confidential transfers and leaves the sending to me.

Those four have to leave together. If the wallet sends only some of them, the ones that are missing give the vault away. I send them with `sendCalls` and `forceAtomic`. If the wallet cannot keep them in one transaction, the deposit stops. I do not send them as four separate transactions.

## How I used AI

I used Cursor to read the SDK typings, implement the Next.js app, and check Sepolia receipts against what the screen showed. I kept the commits. The agent did not.

## One thing it got wrong

After a grouped deposit the chain emits a Joined event on all four batchers. The positions page listed four cards for one transaction. The agent read that as a deposit into a random vault. The amount had gone to the vault I clicked. The other three amounts are encrypted zeros. The chain does not say which leg is the real one, so the app has to remember the click in the browser. Showing, claiming, or quitting only the funded leg would reveal the choice.

## Where the time went

Most of the time went into a deposit that actually landed on Sepolia, then into hiding which vault received it without dropping the other three legs. After that, claim, quit, and withdraw had to move every leg of that deposit together. Decrypting a position is one permit, kept for the session. The layout pass came once that flow worked.

Still open: the recorded fixture, the step by step replay on `/demo`, the hosted app, and the video.
