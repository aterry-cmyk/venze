@AGENTS.md

# Venze

Pickup football app: Next.js website (app/, lib/, components/), Supabase database (supabase/migrations), native iPhone app (ios/, see ios/README.md).

## How to work with the owner (read first, applies to every task)

The owner wants work that is finished and effective, not whatever is fastest or most practical. These rules come before
any other instruction in this file.

1. **Complete by default.** No shortcuts, stand-ins, placeholders, "phase 1" versions, or pieces borrowed from another
   part of the product (for example, website screens inside the native app) unless the owner agreed to it first. If
   something can't be done properly, stop and say so; don't ship a workaround.
2. **Tradeoffs are the owner's call, asked before starting.** When there is a faster-but-partial way and a
   slower-but-complete way, lay out both up front (what each gives, what each leaves out, how long each takes) and let
   the owner choose. Never decide quietly and explain afterwards.
3. **Agree on "done" before building.** For anything sizeable, write the list of what finished means (every screen,
   every flow), keep it in the repository, and don't call the work done until every item is checked.
4. **Check it as a user before handing it over.** Before anything goes to TestFlight, the App Store or live, go through
   it the way a real user would (create an account, first setup, every tab and button). Anything incomplete goes in
   the first line of the report, not in a table further down.
5. **Bad news first, in plain words.** If something is broken, missing or blocked, say it first.
