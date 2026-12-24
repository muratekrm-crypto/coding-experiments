# Milestone reviews

Prompts the lead reuses. Reviewers are always *new* agents that have never seen the code or the documents, unless a line says otherwise. They get a folder with only what is named here.

## 1. Real-input playthrough (level 3, `opus`/`high`)
A play script from a new save in the production build, full Chromium, pointer lock once granted and once refused: whole milestone, honest path; then patched path; then deliberately wrong. Save, reload in an awkward moment, carry on. Any console message, stuck state, dead end, wrong text or unreachable thing is a failure. Output: list of failures with pictures, minutes of play time per part, number of clicks and centimetres of mouse travel per job.

## 2. Pictures (lead)
Contact sheets of every place at every light state, twelve random moments of the playthrough, strips of every important movement. Beside `refs` (screenshots of the best games studied, kept outside the repository). For each: what is the worst thing in this picture? Fix the worst thing in the worst five pictures, then repeat.

## 3. Naming test (level 2)
"Here are pictures from a game. For each marked spot say what the object is, what it is made of, and how sure you are. Which three things look unfinished, floating, repeated or fake?" Everything important must be named by a stranger.

The engine has a set of its own: forty-two pictures, their letter and their results in `bench/blind/`.

## 4. Blind diagnosis (level 3, one agent per three cases, never told how many faults exist)
They are a player, not a mechanic. They get: the customer's telling, the senses and tools available that week with one line each (as the game teaches them), the notebook pages a player would have by then, and a dialogue partner (a script) that answers each action with exactly what the game would show or sound like in words. They may do anything a player could, in any order.
They return: every step, what they concluded from it, the verdict, how sure, the runner-up and why not. 
A case fails if: the verdict is wrong after sensible play; they can defend a second answer; they needed knowledge the game never offers; or they got it without any test (too obvious after week 1).
Fix the *world* (signs, tests, teaching), not the reviewer.

## 5. Balance (scripts, lead reads)
Honest, crooked, careless and a mix of 200 seeds: money, word, comebacks, hours, ending. Never hopeless, never the same story, no single trick that wins.

## 6. Strict critic (level 3, `opus`/`high`)
"You review games for a big Steam curator page and you're known for being hard to please. You refund anything that wastes your time. Play this build with the tools given (real mouse and keyboard through a script, pictures of anything you want to see, sound described in measurements). You haven't read anything about it. Write: first ten minutes, moment by moment; what you'd praise; every flaw, sorted into *serious* (would make me refund or warn people), *annoying*, *cosmetic*; signs that it was made without care or by a machine; which better game you'd rather play tonight and why; thumbs up or down, and the one change that would flip it."
The milestone closes when nothing is *serious*. Annoying things become tasks in the same or the next milestone.

## 7. What the user should try
At every milestone the lead writes to the user, in Turkish: three things to do, two things to listen for (engine sounds above all) with what they should sound like, and one honest question.
