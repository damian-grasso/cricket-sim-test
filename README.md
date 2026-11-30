# Cricket sim test

## Tools used

Claude code (helped with bouncing ideas and code generation)
ChatGPT (helped with comprehension of the document, mainly the 2nd part)

## How to run the program

In the directory, run the "npm install" command to get all the npm packages.

To open the web application, run the "npm run dev" command in the directory and go to localhost:5173.

## Brief overview of the design

This application is a frontend-only application using React/Vite. Most of the key model objects are found in the "models" folder, while the key logic for the simulation is found in simulation.ts. The simulation will keep "applying balls" until a winner is determined.

I decided to use typescript because I wanted "type safety" for this simulation (no strings accidentally becoming numbers!). It also fit well with trying to model to domain in concrete objects.

### Probability model for wickets

The probability of a wicket occurring is: Batting Approach Baseline \* Skill Gap

1. Batting Approach Baseline

We assume a baseline probability of a wicket being taken. Balanced is 5% (0.05), Aggressive is 7% (0.07).

2. Skill Gap Ratio

We multiply the starting decimal by the "skill gap ratio". The key assumption is a bowler that's "better" than a batsman is more likely to take a wicket, and opposite makes it less likely.

Our first calculation is raw skill gap: batting skill - bowling skill.

Then we create a "skill gap ratio": (1 - skill gap) / 100

The results is between 0 and 2:
At 0 - the batter is 100 points better than the bowler (extreme)
At 1 - the batter and bowler are evenly matched.
At 2 - the batter is 100 points worse than the bowler (extreme)

Example:

Balanced Approach: 0.05
Raw Skill Gap: 82 (Batter) - 75 (Bowler) = 7
Skill Gap Ratio: 1 - (-7 / 100) = 1.07

Therefore, the chance of a wicket in this case is 0.05 x 1.07 = 5.35%

In addition to this, the percentage is clamped between 1% and 50% to ensure probabilities are within a reasonable range.

### Probability model for runs

A run value can only occur if the wicket wasn't taken.

Each run amount has a starting probability based on batting intent (balanced or aggressive). In addition to this, we add the skill gap ratio (see wickets model) and a sensitivity which impacts each run chance.

Run Result | Balanced | Aggressive | Skill Sensitivity
0 | 0.35 | 0.32 | -1
1 | 0.35 | 0.28 | 0.25
2 | 0.1 | 0.08 | 0.5
3 | 0.02 | 0.02 | 0.5
4 | 0.12 | 0.18 | 1
6 | 0.06 | 0.12 | 1

If a batter is more skilled, they are less likely to score dot balls and more likely to score runs. If a batter is less skilled, the opposite is true.

That "sensitivity" is distributed differently across each run result though.

[To DO: Explain sensitivity better.]

# Task 2: Validating the simulation

## How to run

- CLI: `npm run validate` prints the results table and writes [result/task-2-validation.json](result/task-2-validation.json).
- UI: click "Run validation" at the bottom of the page. It uses the same code and CSV files as the CLI.

## Method

- Each scenario runs 1,000 independent first innings (Team A batting against Team B), using seeds 1–1,000. Every scenario uses the same seeds, so the only things that change between scenarios are the ratings and Team A's approach.
- The approach is Team A's batting approach. Only the first innings is simulated, so Team B's approach is never used.
- The first innings uses the random number generator first. A first innings with a given seed is therefore identical to Team A's innings in a full match with that seed.
- Scenarios:
  - Baseline (Balanced): `player_data.csv`, Balanced.
  - Baseline (Aggressive): `player_data.csv`, Aggressive.
  - Team A batting +10: `player_data_stronger_batting_team_a.csv`, Balanced. All Team A batting ratings are +10.
  - Team B bowling +10: `player_data_stronger_bowling_team_b.csv`, Balanced. Team B's five bowlers are +10 bowling. Only they bowl in the first innings.
- Modified ratings are capped at 100. No rating gets above 94, so the cap never applies here. A test checks that each file equals `min(100, baseline + 10)` for the modified group, with every other rating unchanged.
- Mean runs and mean wickets are per innings. Per-ball rates are pooled totals across all 1,000 innings divided by the total number of legal balls. They are not an average of each innings' rate.
- The simulation does not model extras (wides and no-balls), so every ball is a legal ball.

## Do the results make sense?

Yes.

When we see the batting ratings go up in the model compared to baseline, we see more runs are scored and less wickets are taken on average. This is also evident in more runs per ball, more boundaries per ball and less wickets per ball.

When we see the bowling results go up in the model compared to baseline, we see the inverse - less runs scored and more wickets taken on average. This also shows less runs per ball, less boundaries per ball and more wickets per ball.

A key driver influencing this is the skill gap ratio which create more favourable outcomes for a batter or bowler based on their skill gap (although there are other factors such as batting intent, which affect the probabilities of wickets or run results).

# Key Design Decisions

- Skill Gap Ratio: I determined an effective way to influence the results of wickets and runs was a skill gap ratio i.e. the skill difference between the batter and bowler. A better batter could defend against wickets better and score more runs, while a worse batter had the opposite effect. They were one factor in the probabilities.

- Batting Intent (Wickets): In the case of wickets, I assumed a baseline of 5% chance of a wicket for Balanced and 7% for aggressive. I first used 10%, but validation showed Aggressive was all out in about 82% of innings and scored fewer runs than Balanced, which isn't realistic, so I lowered it. A batsman was more likely to get out while playing aggressively than more balanced / conservative.

- Batting Intent (Runs): In the case of runs, I assumed baseline probabilities for each run result based on batting intent. An aggressive approach will skew towards more boundaries and less dot balls compared to balanced.

- Domain driven modelling: A key part of designing a system is understanding it's key objects. For this test, I decided the Game was the key object orchestrating the simulation, whereas a Ball is really the "event stream" of this simulation, which then impact the state of the game. Player and Team operate more as inputs to the simulation.

- Less abstract code: In my first prompt, I specified minimal abstractions in the code, given this was just a test and I wanted to the code to be easy to read and review. The only thing I specifically asked for was the "models" folder, which helped with domain modelling.

- Adding a UI: Although it's not required, a UI made it easier for me test the simulation. Although the automated tests matter, it made it easy for me to get a rough idea if my logic was working.

# Trade-offs

- The key trade off was the time to complete the application. Given I had limited time for exploration, I tried to get about 60% of task 1 done in a single Planning prompt. I'm essentially trying to get the "big stuff" right first, then implementing bigger features after that.

- I realised that part one fed into part 2, so I spent more time on that part. If I can get the business logic for the cricket sim right, then task 2 becomes much easier to complete because you can reuse similar business logic.

# What I would add next

- The most obvious change is supporting different game types (50 overs, test match). To my knowledge, a test plays until sundown, so that implies some time simulation should be considered (i.e. when sun goes down each day). This could get really comprehensive.

- I'd consider whether tactics can change mid game, as specified by the captain/coach. In a real game, I'd expect that to happen based on the events of the game.

- This simulation didn't explore ways a wicket could be taken (e.g. LBW, fielder's catch, run out). Some outcomes also imply fielding logic should be explored. I'm pretty sure captains determine the position of fielders, so that ties into intents/tactics.

- Increased player attributes could make the game more interesting. A batsman can be right handed or left handed, a bowler can have different bowling styles (swing, spin) and bowling lengths (full, short).

- Injuries might be worth considering as well, although this makes more sense when simulating multiple games.
