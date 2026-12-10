# Adventure Tracker: iOS release plan

Status: proposal for review. See the
[PR roadmap](ROADMAP.md). This plan does not
authorize provider enrollment, a deployment,
changes to the live Worker, a repository
visibility change, or a release.

## What someone downloads

A native SwiftUI app for solo tabletop
adventures. Start a campaign, play a turn
with an AI game master, see the dice and
character changes, close the app, and pick up
the same campaign later. The character sheet,
inventory, quests, notes, and session log
should be reachable without asking the model.
A bundled scripted adventure should let
someone try the loop without an account, paid
plan, or network. Make it clear that the
sample is scripted.

First release: private, single-player
campaigns; phone-first setup; one supported
live narrator; durable saves; export and
deletion. No multiplayer, public campaigns,
shared prompt marketplace, voice, or rules
engine. Preserve the current freedom to pick
a setting and play style. Avoid unlicensed
art, rules text, or branding. Downloading
should not require a GitHub checkout. Start
with the maintainer's TestFlight, then invite
a small external group, then submit to the
App Store. No App Store date or supported
plan is promised.

## What stays and what changes

Today the repo is a TypeScript MCP server on
Workers and D1, not an iOS app.
[README](../README.md) describes a
single-user deployment with auth disabled on
the live MCP endpoint. An unguessable URL is
not an access control; never ship it in a
build, point TestFlight at it, or put other
players' data there. Don't run tests against
it. Handle securing the personal deployment
and any old campaign import as separate
maintainer decisions.

**V1 saves and rules run on the iPhone.**
Store the sheet, inventory, quests, log
and dice history together in a versioned
local store. Add export, import and local
deletion. No Adventure Tracker account,
campaign server or cloud sync is required.
Live narration still needs internet and
a provider that supports direct app use.
An HTTPS sign-in callback, if required,
can be hosted without storing campaigns
or relaying model credentials.

Keep the current roll-as-you-go behavior:
the AI can request a die, get the actual
result, then decide what happens or roll
again in the same turn. Use client-side
tools against the local game engine,
not the remote MCP service. Make inventory
a first-class feature. Allow only validated
actions, review for missed effects before
saving, and surface receipts from the
ledger. See
[Inventory and turns](INVENTORY.md)
for the protocol, discrepancy handling,
and playtest gates.

The existing Claude MCP server is a
separate way to play. Leave the personal
deployment alone. Claude's remote
connector cannot use iPhone-only saves.
Don't advertise seamless cross-client
resume or require native players to set
up Claude. If real demand for shared
campaigns emerges, plan authenticated
sync or deliberate transfer separately.

## Identity and data

Only the narrator connection is needed
for live v1 play. Get consent for what
campaign context is sent for narration
and inventory review. Keep supported
provider credentials in the iPhone
Keychain. Disconnecting a narrator
doesn't delete local saves. A sample,
sheet browsing, export and deletion work
without provider access. Don't send the
whole save when a small recap and the
relevant items suffice. Imported saves
and model text are untrusted inputs.

If a future hosted service is approved,
give it its own player identity and
scope every operation to the verified
player. An MCP OAuth token is for that
game service, not a provider credential.
Prove cross-player isolation, backups,
revocation and deletion before taking
real users. Provider sign-in alone
does not authorize campaign access.

## Bring your own narrator

**ChatGPT plan usage: first native spike.**
Use the official Sign in with ChatGPT
plan-consent flow for eligible users. The
open-source preview documents locally run
apps; paid or remotely hosted use has a
separate inquiry path. Confirm whether an App
Store build with on-device inference
orchestration and a hosted campaign service
qualifies. The repo is currently private:
settle source licensing/visibility and
supported distribution with the maintainer
before relying on the OSS route. Native
sign-in docs describe browser callbacks, not
approval for this specific
plan-use/distribution combination. Verify
registration, callback and entitlement
behavior from a real TestFlight build before
promising it to users. Don't expose the
current repo or old deployment details as
part of that check.

Try an on-device Responses client using
system browser auth, supported OAuth
registration, PKCE and the registered HTTPS
callback. Store provider tokens only on
device under the user's control; never send
them to the campaign backend or put a client
secret in the app. Follow preview
requirements for streaming and
client-supplied context. Hosted MCP isn't
available on that route: expose supported
function tools to the model, and have Swift
execute the allowed game calls separately.
Plan use consumes eligible shared Work/Codex
usage, doesn't grant access to ChatGPT
history, and can stop when allowance or
permissions run out. A user should still be
able to browse, export or delete their
campaign. Test canceled sign-in, revocation
and quota exhaustion.
[Plan usage](https://developers.openai.com/siwc/token-sharing-open-source) ·
[iOS authentication](https://developers.openai.com/siwc/native-mobile) ·
[Preview limits](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations) ·
[Terms](https://openai.com/policies/sign-in-with-chatgpt-terms/) ·
[User allowances](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites)

**Claude custom connector: play inside
Claude.** Once staging MCP is ready, the
documented setup is to open claude.ai in
Safari, go to **Customize > Connectors**,
then choose **Add > Add custom connector**.
Add our HTTPS MCP URL and sign in to
Adventure Tracker. Enable the connector in a
Claude chat and play in the Claude iOS app.
Free accounts get one custom connector.
Verify setup and play on a real iPhone before
publishing the guide; don't depend on adding
a custom connector inside the app.

If the separate MCP pilot is approved,
put staging MCP on public HTTPS
port 443, reachable from Anthropic's servers.
Target a Claude-supported MCP
authorization revision (2025-03-26,
2025-06-18 or 2025-11-25 per the current
guide). Test client registration with CIMD
(Claude's published client metadata) or DCR
(dynamic registration); Claude also supports
a manually registered client ID and secret if
issued. Advertise `offline_access` in
`scopes_supported` and issue refresh tokens
to keep players signed in. Keep calls well
below the 240-second limit for Claude's
hosted clients. Test consent, revocation and
isolation with two staging users.

The old README and Worker comment about fixed
bearer headers are out of date. Claude's API
key connector option supports sending a game
service credential as `Authorization: Bearer`
and offers a custom-header option, subject to
accepted header names. A fixed credential may
suit a personal deployment; it does not
isolate multiple players. Updating the README
and restoring enforcement of `AUTH_TOKEN` for
the personal Worker are separate maintainer
decisions. No live change here.
[Connector setup](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) ·
[Server requirements](https://claude.com/docs/connectors/building)

**Native Claude narration: API billing or
explicit approval.** The developer docs
direct apps to API credentials through Claude
Console or a supported cloud provider.
Evaluate Claude Console or Microsoft Foundry
if we need an in-app fallback. An API key or
plan-bundled API credits are distinct from
borrowing the Claude chat allowance. A
user-supplied key adds onboarding and billing
friction. A publisher-funded API feature
would need a separate terms, billing and
abuse review, with no publisher key in Swift
or uncapped spend.

Anthropic's public docs prohibit offering
Claude.ai login in our own app or routing
consumer subscription requests on a user's
behalf. The documented exception preserves an
end user's own sign-in to the unmodified
Claude Code binary, including on a compliant
hosting platform. The platform is subject to
the Commercial Terms unless otherwise agreed;
the user's own plan agreement still governs
their usage. The platform must preserve
built-in authentication and must not pay for,
resell or intermediate user usage. Keep
Claude sign-in in Anthropic's own flow; the
game never handles consumer credentials or
session tokens. No Swift consumer login or
Messages API calls with plan credentials.

Amp says Claude Code handles eligible
subscription requests through the Claude
Agent SDK on Amp's servers. The SDK help
article explains billing, not which apps are
permitted. Neither source establishes whether
Adventure Tracker can use the same flow.
Hosting unmodified Claude Code for the player
is an unproven option, not on the release
path. Require Anthropic to confirm that exact
proposed game integration before pursuing it.
Until then, keep subscription-funded Claude
play inside Claude via MCP. If no supported
live narrator is available, keep the scripted
app in internal TestFlight and don't promise
an external live pilot or App Store release.
[Claude Code terms](https://code.claude.com/docs/en/legal-and-compliance) ·
[SDK billing](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan) ·
[Amp routing](https://ampcode.com/docs/model-selector#use-your-claude-subscription)

## Cloudflare or Azure?

**Neither is required for native v1.**
Defer hosting until we have evidence
that people want shared saves or a public
MCP service. If approved, a separate
authenticated Workers + D1 pilot is the
baseline because it preserves the current
runtime and tests. Use isolated test data
and leave the personal Worker untouched.

**Azure candidate: Functions Flex Consumption
plus Azure SQL Database.** Reuse the
*workflow* planned for Less Money, not its
runtime, data, secrets or finance
credentials. TypeScript on Node, Bicep,
deploy via GitHub Actions OIDC, separate
deployment and runtime identities,
application telemetry, and a relational
store. Azure SQL can preserve the relational
design but not the D1 binding or SQLite
migrations. Use a new adapter and prove
atomic updates, optimistic concurrency,
account deletion and backup/restore.
Functions Flex is a good candidate for
bounded HTTP requests; verify MCP discovery,
JSON/SSE headers and timeouts with real
clients plus cold starts. If the MCP
transport needs more control, compare an
Azure Container Apps Consumption deployment
of a small Node service before committing to
an Azure runtime. Account for database,
storage, telemetry, any minimum replicas, and
egress; compute allowances do not make the
whole stack free. Use workload and billing
alerts with app-level limits; Azure budget
alerts aren't spending caps.
[Functions Flex](https://learn.microsoft.com/en-us/azure/azure-functions/flex-consumption-plan) ·
[Functions deploy with OIDC](https://learn.microsoft.com/en-us/azure/azure-functions/functions-how-to-github-actions) ·
[Azure SQL identity](https://learn.microsoft.com/en-us/azure/azure-functions/functions-identity-access-azure-sql-with-managed-identity) ·
[Container Apps ingress](https://learn.microsoft.com/en-us/azure/container-apps/ingress-overview)

Use only synthetic data for an Azure
comparison. Record cold and warm turn
latency, connector compatibility, isolation
and backup/restore behavior, estimated idle
and pilot costs, and whether deploy, logs and
rollback can actually be handled from an
iPhone. Choose one public host based on those
results; do not dual-run public backends. If
Azure wins, start the pilot there with empty
data, or plan a separate authorized cutover
if the pilot has already started. For
migration, rehearse a verified export/import
preserving IDs, revisions, and entry order,
then use a brief write freeze, checksums or
counts, and a rollback plan that accounts for
writes after cutover. Don't silently merge or
copy personal campaigns.

### An azure-template repo?

Yes once two Azure apps demonstrate the same
steps. Start by keeping app-specific Bicep
and a thin workflow in the app repos. Extract
a small shared `azure-template` only once
Less Money and Adventure Tracker (or a second
Azure app) deploy staging via the same
pattern. Like iOS-template, pin consumers to
reviewed releases. Share a callable Linux
validate/deploy workflow, small optional
Bicep modules and a phone-first bootstrap,
log and rollback guide. Test the template on
a disposable staging app. App repos choose
resource names, environments, storage,
migrations, access policy, and release
timing. Do not create a shared database,
identity, deployed backend, or secrets store.
A common Azure subscription and monitoring
view can coexist with separate resource
groups and identities for each app and
environment. Keep finance and game data fully
separate. Use scoped federated credentials,
protected production environments where
supported, and a normal human promotion step.
No template repo or Azure resources are
needed for this docs PR.

## Release gates

- On iPhone through TestFlight: fresh
  install, try sample, sign in when enabled,
  create/play/resume, lose connection
  mid-turn, reconnect and recover, revoke a
  narrator, export and delete. No local Mac
  requirement. Use the existing
  [iOS template guide](https://github.com/Gastly92/ios-template/blob/main/docs/NEW-APP.md)
  and pinned shared iOS CI; keep backend
  checks on Linux.
- Before external testers: prove local
  save recovery and transfer, inventory
  review on real turns, provider
  eligibility and consent, and bounded
  reviewer retries and usage. Use sample
  data for review and have a rollback and
  support owner. Explain what data each
  provider receives and how to revoke
  access or delete a local save.
- Before App Store: confirm §§4.8 and 5.1
  against the actual login and AI disclosure
  flows, with explicit permission before
  sharing personal data with third-party AI.
  Provide in-app deletion of saves and
  account deletion if accounts are added.
  Include a privacy policy, accurate App
  Privacy answers and
  age rating, support URL, original content
  and review notes. Give App Review a usable
  sample and a safe way to evaluate live
  features without needing the maintainer's
  credentials or campaigns. Disclose any
  separate AI subscription or API costs;
  review applicable payment rules before
  adding a paid fallback. Recheck rules
  before submission.
  [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) ·
  [Account deletion](https://developer.apple.com/go/?id=ar-ad-support)
