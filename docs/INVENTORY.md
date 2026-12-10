# Inventory and turn design

The inventory is a reason to play in the
app. The player should be able to tell
what changed, why it changed, and what is
left without reading the whole chat.

## Who owns what

- The narrator interprets intent, decides
  when checks matter, and tells the story.
  It can propose effects but can't write
  a save or supply a purported roll.
- The local game engine owns rolls and the
  inventory ledger. Use explicit actions
  such as spend gold, use an item or add
  loot. Reject negative balances, missing
  items, nonpositive quantities, and
  unsupported changes. Remove empty stacks.
  Apply the approved batch atomically.
- A fresh model call reviews inventory
  effects. Start with a separate call to
  the same supported model. A different
  model may catch different mistakes,
  but it isn't a launch dependency.
  The reviewer has no tools or write access.

Unit tests can prove that a bad action
doesn't corrupt the ledger. They can't
prove the narrator remembered an action.
The reviewer looks for omissions as well
as incorrect proposed effects.

## One player message, multiple rolls

1. Load the local save and send a bounded
   recap and relevant state to the narrator.
   Give each pending turn a stable ID and
   record its starting save revision.
2. The narrator requests a roll when it
   matters. The app rolls, records the
   expression and result, and returns it
   so the narrator can continue the turn
   and call another tool if needed. A new
   roll may depend on an earlier result.
   No pre-rolling a list or inventing
   a result in the story.
3. Validate and stage inventory proposals.
   Later tools in the turn can see the
   provisional balance; the committed
   inventory stays unchanged. The UI can
   show dice and provisional narration,
   but only saved receipts show a final
   inventory change.
4. Before finalizing, give the reviewer
   the player's intent, relevant starting
   inventory, recorded dice and approved
   action evidence, and the draft scene.
   Don't show the narrator's proposed
   inventory changes or its reasoning.
   Ask what was actually spent, used,
   gained or lost, with item and quantity,
   supporting evidence and any ambiguity.
   Include a no-change outcome. Repeated
   prose doesn't make a repeated spend.
5. Compare normalized effects against
   the proposals. On agreement, check
   the starting revision again and commit
   the approved ledger events and final
   story together. Draw receipts and new
   totals from that commit, not the prose.

For example: sneak behind a wall and
then try to shoot. If the guard stops you
before release, no arrow is spent. If you
release the arrow and the attack misses,
one arrow is spent. An attack roll alone
doesn't prove release; use the scene and
action evidence. The second roll shouldn't
happen at all if the first check ends the
attempt before the shot.

## When they disagree

Keep the recorded rolls and make one
bounded reconciliation attempt. Identify
the mismatched effect with evidence. A
clear correction can restage the inventory
proposal or revise provisional prose, but
it must not change a settled roll or invent
a new outcome to justify the proposal.
Compare the corrected version again before
committing. Don't let either model silently
overwrite the ledger.

If evidence is ambiguous, ask the player a
short question, such as "Did you release
the arrow or hold your shot?" Keep the turn
pending with its rolls and the last saved
inventory until they answer. If the reviewer
is unavailable or its output is invalid,
let the player retry the review or discard
the pending turn; don't imply it passed.
Discarding keeps prior saves intact and
marks already rolled dice as abandoned.
Recover the same roll on retry or app
restart; a new request ID alone must not
reroll the same recorded action.

Show an explicit receipt, for example
"Arrow used · 5 left", only after commit.
Compare inventory effects, not story style
or whether the reviewer would have made
a different ruling.

## What to test

- Local tests: overspending, zero/negative
  quantities, using the last item,
  nonexistent items, duplicate effects,
  whole-batch rollback, stale revision,
  and restart before and after commit.
- Scripted turns: stealth fails before
  shooting; stealth succeeds and the
  shot misses; prose implies a spend but
  no tool called; duplicate or wrong item;
  an ambiguous turn; reviewer failure.
  Verify a weak or wrong review cannot
  create a balance the game rules forbid.
- During playtesting run the reviewer on
  every turn, including turns with no
  tool calls. That is how we find misses.
  Replay a labeled, sanitized set of MCP
  turns plus intentionally clean cases.
  Compare no reviewer, same-model fresh
  review and a second model if available.
  Track missed changes, false alarms,
  player interruptions and extra wait
  (median and slow turns), plus usage.
  Keep live campaign text out of the repo.
  Change when review runs only if the data
  shows we still catch silent omissions.

The additional call consumes time and
provider usage. A narrow, read-only review
with a short rubric is the first bet, not
a group of agents debating every turn.
