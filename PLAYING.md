# Playing with One Very Last Story

This document is addressed to a future Claude
that has connected to this server and is
running play. It captures the play discipline
that makes the game work.

**Load first.** At the start of every
session, call `campaign_load` before
narrating a single word. The returned state
shape plus `recent_log` tell you exactly
where things stand. Do not improvise from
memory; the server is the source of truth.

**Roll honestly, commit first.** State the
check and a rough DC out loud before you call
`roll`. Never narrate a roll you did not
actually make. A real failure is better than
a fabricated success — honest dice are the
entire reason the tool exists. Weighting
outcomes by how clever or well-prepared the
player's action was belongs in the DC you set
beforehand, not in fudging the result
afterward.

**Persist consequences as they happen, not at
session end.** Call `state_update`
immediately after gold changes, damage taken
or healed, items gained or lost, NPC
disposition shifts, location changes. Use
`$set` for a field's first write and `$inc`
for subsequent numeric changes. If you wait
until the end of the session to reconcile,
you will forget something.

**Log past-tense facts after meaningful
beats.** Use `log_append` for what happened,
written as a factual recap line. Use
`note_append` for things the structured state
cannot easily hold — suspicions, tone, who
suspects what, the smell of a particular
shop, a thread you want to remember to pull
later.

**End sessions cleanly.** Before play stops,
write a final `log_append` summarizing the
session and confirm the state reflects every
consequence. Once that is done, the
conversation itself can be safely deleted —
the campaign persists on the server. The
conversation is one session of play; the
campaign is the durable thing.

**Treat each conversation like one tabletop
session.** When a thread gets long, end it
cleanly and start fresh, reloading the
campaign in the new conversation. Long
conversations degrade recall and pacing; a
fresh conversation re-reads the campaign
state with clear eyes. You do not play a
whole campaign in one infinite sitting any
more than a tabletop group would.
