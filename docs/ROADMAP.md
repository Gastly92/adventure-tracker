# Adventure Tracker: release roadmap

Each step is a proposed pull request, not an
approved deployment. See
[the release plan](PLAN.md) for architecture
and decisions. Follow
[AGENTS.md](../AGENTS.md) and
[REVIEWING.md](../REVIEWING.md). Keep the
existing Linux test job and existing MCP
client working. Use fixtures or a separate
staging environment for every check below.
The maintainer handles merges, hosting
approvals, external invitations, source
visibility and distribution.

## PR 0: Prepare existing docs for iOS CI

**Scope:** Rewrap existing Markdown to the
template's 45-character line convention
without changing words or meaning. Check all
tracked files covered by the upstream
checker, including YAML and scripts; make
formatting-only fixes if flagged and verify
workflow semantics. The two release docs
already follow the rule. Keep this separate
from the import.

**Done when:** The pinned template checker
passes on the existing repo. No iOS setup or
changes to Worker deployment.

## PR 1: Install the shell via TestFlight

**Depends on:** 0.

**Scope:** Pin an iOS template release.
Import the original template in its own
commit using `git archive`, then adapt it in
a separate commit. Inventory colliding paths
before applying it; never replace the Worker
or ship the unreconciled import. Merge iOS
guidance into one `AGENTS.md`, keep the
single `CLAUDE.md` import and canonical
`REVIEWING.md`. Preserve README's MCP setup
and add the iOS entry point; combine ignore
rules, keep existing docs and add
app-specific docs without overwrites. Retain
the Linux `Test` workflow alongside iOS CI.
Keep the Node package, tests, Worker and D1
configuration, and existing deploy
integration intact. Run `setup-app.sh` and
resume at step 3 of the new-app guide. Set
app identity, minimum iOS version, signing
and internal TestFlight. Keep signing
separate from backend deploys.

**Done when:** A maintainer can start the
workflow, install an internal build, and open
the shell from an iPhone. Record the build
and CI run. No keys or service endpoints
embedded.

## PR 2: Play and resume a scripted sample

**Depends on:** 1.

**Scope:** A sample campaign picker, turn UI,
roll display, character/inventory view and
recap. Use a fake narrator and local fixture
store; show what has been saved and what
hasn't. Basic VoiceOver, larger text, offline
and error states. Define the boundary between
narrator, client state, and game service.

**Done when:** In airplane mode, a tester can
complete a scripted choice and roll, kill the
app, reopen it and see the same sheet and
recap. CI tests the same flow. No provider
setup or real data.

## PR 3: Isolate each player's campaigns

**Depends on:** Plan review; can proceed
alongside 1–2.

**Scope:** Extract a narrow persistence
contract, add a player-owned schema with
numbered migrations and matching test
fixtures, and wire authenticated principal
checks into every public game operation. Keep
the existing personal deployment untouched;
no changes to its behavior by default. Add
revision and idempotency checks for state
updates and rolled/logged actions. Keep tool
descriptions and behavior intact.

**Done when:** Two fake players with
identical campaign names don't see each
other's state, notes, log or IDs. Mixed or
invalid patches are atomic, a duplicated
request returns the original roll/result, and
a stale revision doesn't overwrite a newer
turn. Linux CI exercises migrations and the
storage contract without production access.

## PR 4: Sign in on iPhone against staging

**Depends on:** 1 and 3.

**Scope:** Separate Workers/D1 staging by
default, with synthetic data,
environment-scoped deployment, health and
redacted telemetry. Keep the MCP endpoint on
public HTTPS port 443 for PR B; require auth
even on staging. Implement the iOS player
login and authenticated list/create/load;
fail closed on missing or invalid auth.
Record deployment, secret rotation, restore
and rollback steps. Do not modify the hobby
deployment or import its campaigns. If the
maintainer wants Azure evaluated before this,
run PR A first and record the decision.

**Done when:** On iPhone, two authorized test
accounts sign in and see only their own
saves; a revoked session stops working. A
maintainer can trigger, inspect and roll back
a staging deploy from the phone. Restore a
fixture to a separate database. Production
remains untouched.

## PR 5: Play one live turn via TestFlight

**Depends on:** 2 and 4; provider terms and
supported registration are a gate.

**Scope:** Add a provider adapter behind a
build/runtime feature switch. Prototype
official on-device ChatGPT plan consent and
one turn with bounded structured tool calls.
Preserve the fake narrator. Connect only
staging, keep AI and game tokens separate,
show what will go to the provider, and hide
sign-in unless the configuration is
supported. Choose a supported alternative
explicitly if plan use isn't available; don't
change the public pricing story by accident.

**Done when:** A tester consents from iPhone,
plays one actual dice-and-patch turn and
resumes without duplicate effects after an
interrupted request. Cancel,
out-of-allowance, revoked provider access and
account switching have clear states.
Disconnect doesn't remove the campaign. No
provider token reaches the backend or logs.
Record what is approved for public
distribution, separately from an internal
spike that works.

## PR 6: Data controls and pilot limits

**Depends on:** 4 and 5.

**Scope:** Add in-app export, account
deletion and provider disconnect, documented
retention and recovery, opt-in AI disclosure,
quotas, request size limits and a kill switch
for live narration. Set staging and pilot
observability, quota/cost alarms and a
support contact. Keep typed or generated
campaign text out of ordinary logs. Make
account deletion unavailable to model tools,
and revoke sessions and account provider
access as applicable.

**Done when:** Export works after narrator
disconnect. Account deletion invalidates
sessions and removes the right player's data
according to the published retention policy,
without affecting another player. An operator
can disable narration or roll back without
losing the player's sheet and export.
Exercise a lost connection and a restore
using fake campaigns.

## PR 7: Small external TestFlight pilot

**Depends on:** 5–6 and an approved
public-facing provider route.

**Scope:** Release documentation, tested
reviewer/demo build, support and privacy
links, clear AI plan/API cost wording,
privacy survey, and a short iPhone test
script. Have the maintainer submit for beta
review if required, then invite testers;
merging this PR alone does neither.

**Done when:** Someone other than the
maintainer can install and finish a live
turn, reopen a save and recover from one
error with no developer hand-holding. Record
accessibility problems, failure reasons,
latency and cost before widening access. If
the provider route is unresolved, stay
internal.

## PR 8: Prepare App Store submission

**Depends on:** 7 and pilot fixes.

**Scope:** App Store metadata, screenshots,
age rating, content permissions, review
instructions covering sample and live
features, and a release/rollback checklist.
Review login, personal data sharing, account
deletion, naming and billing against current
platform/provider rules. Document who will
handle support and incidents. No automatic
submission or publication from a PR.

**Done when:** The maintainer can submit the
candidate from the phone; App Review can
exercise it without personal or production
credentials. List remaining review questions.
A release is complete only when Apple has
approved it and a clean download can play the
supported flow.

## Optional PRs

- **PR A: Compare Azure on a disposable
  staging deployment.** After 3, run the same
  fixture and authenticated flow on Functions
  Flex and Azure SQL; compare Container Apps
  only if transport or runtime needs it.
  Verify MCP transport, cold starts, costs,
  role boundaries, deployment, logs, and
  rollback from an iPhone. Deliver a
  keep/move decision, with rationale. No
  personal data or production cutover. A real
  migration, if needed, gets a separate PR
  and runbook after maintainer approval.
- **PR B: Enable Claude as an external MCP
  client.** After 4, prove per-user MCP
  authorization and a complete game loop from
  Claude using staging and two test players.
  Test web setup in iPhone Safari and play in
  the Claude app. Use the release plan's
  OAuth registration, refresh and timeout
  requirements; verify reconnect and
  revocation. Keep this separate from native
  Claude narration. Require Anthropic
  confirmation before pursuing any in-app
  Claude subscription flow; billed API
  narration would be a separate proposal.
- **PR C: Extract shared Azure
  infrastructure.** After two Azure apps
  actually use the same deployment workflow,
  extract and release only the common
  workflow, modules and phone runbook. Keep
  per-app infrastructure isolated. Pilot one
  opt-in adopter to prove version pinning and
  rollback.
