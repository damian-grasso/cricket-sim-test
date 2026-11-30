# Damian's Cricket Simulator

## Tools used

Claude code (helped with bouncing ideas and code generation)
ChatGPT (helped with comprehension of the document)

# Task 1: Simulation Implementation

## How to run the application

In the directory, run the "npm install" command to get all the npm packages.

To start the web application, run the "npm run dev" command in the directory and go to the localhost URL specified. To run the tests, run the "npm test" command in the directory. The app requires Node.js 18+ (tested on Node 20).

To reproduce the sample match: run the app, upload player_data.csv to the UI, keep seed 42 and both teams Balanced, click Simulate, then Download JSON.

## Architecture and Domain Model

This application is a frontend-only application using React/Vite. Most of the key model objects are found in the "models" folder, while the key logic for the simulation is found in simulation.ts. The simulation will keep "applying balls" until a winner is determined.

I decided to use typescript because I wanted "type safety" for this simulation (no strings accidentally becoming numbers!). It also fit well with trying to model to domain in concrete objects.

## Probability Model

### Wicket Probability

The probability of a wicket occurring is: Batting Approach Baseline \* Skill Gap

1. Batting Approach Baseline

We assume a baseline probability of a wicket being taken. Balanced is 5% (0.05), Aggressive is 7% (0.07).

2. Skill Gap Ratio

We multiply the starting decimal by the "skill gap ratio". The key assumption is a bowler that's "better" than a batsman is more likely to take a wicket, and opposite makes it less likely.

Our first calculation is raw skill gap: batting skill - bowling skill.

Then we create a "skill gap ratio": 1 - (skill gap / 100)

The results is between 0 and 2:
At 0 - the batter is 100 points better than the bowler (extreme)
At 1 - the batter and bowler are evenly matched.
At 2 - the batter is 100 points worse than the bowler (extreme)

Example:

Balanced Approach: 0.05
Raw Skill Gap: 82 (Batter) - 75 (Bowler) = 7
Skill Gap Ratio: 1 - (7 / 100) = 0.93
Therefore, Wicket Probability: 0.05 x 0.93 = 0.0465 (4.65%)

In addition to this, the percentage is clamped between 1% and 50% to ensure probabilities are within a reasonable range.

### Run Probability

If a wicket is not taken, the simulation determines how many runs are scored.

Each possible run outcome has a starting weight based on the batting intent (Balanced or Aggressive). These weights are adjusted based on the difference in batting and bowling ratings and the skill sensitivity of each outcome.

| Run Result | Balanced | Aggressive | Skill Sensitivity |
| ---------- | -------: | ---------: | ----------------: |
| 0          |     0.35 |       0.32 |                -1 |
| 1          |     0.35 |       0.28 |              0.25 |
| 2          |     0.10 |       0.08 |               0.5 |
| 3          |     0.02 |       0.02 |               0.5 |
| 4          |     0.12 |       0.18 |                 1 |
| 6          |     0.06 |       0.12 |                 1 |

The purpose of skill sensitivity is to allow player skill to influence each run outcome differently. For example, a stronger batter is less likely to score dot balls and more likely to score boundaries. Singles are less affected by the difference in skill.

#### Calculation

1. **Skill gap** = (batting rating - bowling rating) / 100
2. **Adjusted weight** = starting weight × (1 + sensitivity × skill gap), with a minimum of 0.
3. **Probability** = adjusted weight / sum of all adjusted weights.

The final step normalises the adjusted weights so that all probabilities add up to 100%.

#### Example

Using a Balanced batting approach, with a batting rating of 80 and a bowling rating of 70, the skill gap is 0.1.

| Run Result | Calculation        | Adjusted Weight | Probability |
| ---------- | ------------------ | --------------: | ----------: |
| 0          | 0.35 × (1 - 0.1)   |           0.315 |       31.6% |
| 1          | 0.35 × (1 + 0.025) |         0.35875 |       36.0% |
| 2          | 0.10 × (1 + 0.05)  |           0.105 |       10.5% |
| 3          | 0.02 × (1 + 0.05)  |           0.021 |        2.1% |
| 4          | 0.12 × (1 + 0.1)   |           0.132 |       13.2% |
| 6          | 0.06 × (1 + 0.1)   |           0.066 |        6.6% |

Compared with the starting probabilities, the stronger batter is less likely to score dot balls and more likely to score boundaries.

## Key Design Decisions

- Skill Gap Ratio: I determined an effective way to influence the results of wickets and runs was a skill gap ratio i.e. the skill difference between the batter and bowler. A better batter could defend against wickets better and score more runs, while a worse batter had the opposite effect. They were one factor in the probabilities.

- Batting Intent (Wickets): In the case of wickets, I assumed a baseline of 5% chance of a wicket for Balanced and 7% for aggressive. I first used 10%, but validation showed Aggressive was all out in about 82% of innings and scored fewer runs than Balanced, which isn't realistic, so I lowered it. A batsman was more likely to get out while playing aggressively than more balanced / conservative.

- Batting Intent (Runs): In the case of runs, I assumed baseline probabilities for each run result based on batting intent. An aggressive approach will skew towards more boundaries and less dot balls compared to balanced.

- Domain driven modelling: A key part of designing a system is understanding it's key objects. For this test, I decided the Game was the key object orchestrating the simulation, whereas a Ball is really the "event stream" of this simulation, which then impact the state of the game. Player and Team operate more as inputs to the simulation.

- Less abstract code: In my first prompt, I specified minimal abstractions in the code, given this was just a test and I wanted to the code to be easy to read and review. The only thing I specifically asked for was the "models" folder, which helped with domain modelling.

- Adding a UI: Although it's not required, a UI made it easier for me test the simulation. Although the automated tests matter, it made it easy for me to get a rough idea if my logic was working.

# Tests Run

### simulation.test.ts — whole matches, the probability model and reports

1. **Same seed, same match:** Simulating seed 42 twice gives an identical match, ball for ball. A different seed gives a different match.
2. **Every match is valid:** Across 200 simulated matches, every match has a result, no innings goes over 120 balls (20 overs), no team loses more than 10 wickets, and a wicket ball never scores runs.
3. **The run picker matches its odds:** Picking a run result 60,000 times, each outcome (0, 1, 2, 3, 4, 6) appears within 2% of the chance the formula gives it.
4. **Aggressive is riskier but scores bigger:** For the same batter and bowler, Aggressive has a higher wicket chance and a higher share of 4s and 6s than Balanced.
5. **Better batters do better:** A strong batter (90) gets out less, scores fewer dot balls and hits more 4s than a weak batter (40) against the same bowler.
6. **The wicket chance stays within limits:** Even with extreme ratings, the wicket chance never falls below 1% or rises above 50%.
7. **Scorecards add up:** Across 50 matches, the batting and bowling scorecards always add up to each team's total runs, wickets and balls, and players are listed in the correct order.
8. **The match report exports correctly:** The match report includes the seed, result and every ball, and is unchanged after being saved to JSON and read back.

### game.test.ts — innings endings and match results (hand-picked balls, no randomness)

9. **An innings ends after 20 overs:** After 119 balls the team is still batting. After the 120th, Team B starts its innings at over 1, ball 1.
10. **Edge case, all out:** After 9 wickets the team is still batting. The 10th wicket ends the innings immediately and Team B's openers come in.
11. **The chase stops at the target:** Team A scores 20. When Team B reaches 20 the scores are level and the match continues. When Team B reaches 21, Team B wins on that ball.
12. **Team A can win:** Team A scores 20 and Team B is all out for 0, so Team A wins.
13. **No ball after the winning run:** Across 500 simulated matches, whenever Team B wins, it hadn't passed the target before the final ball, so the match always stops on the winning ball.

### validation.test.ts — the Task 2 batch

14. **The first innings stops correctly:** Across 200 runs, only Team A bats, and the innings ends at either 120 balls or 10 wickets.
15. **The first innings matches a full match:** For the same seed, the first innings on its own is identical to Team A's innings in a full match.
16. **Averages and rates are calculated correctly:** On a small hand-worked example, mean runs and wickets are per innings, and per-ball rates are pooled (total ÷ total balls), not an average of each innings' rate.
17. **The +10 player files are correct:** The stronger-batting and stronger-bowling files are the baseline plus 10 (capped at 100) for the changed players only. Everyone else is unchanged.
18. **The 1,000-innings results move the right way:** Aggressive scores faster and loses more wickets per ball than Balanced. Stronger batting scores faster with fewer wickets. Stronger bowling does the opposite.

# Task 2: Validating the simulation

## How to run the application

You can run this from the UI by clicking "Run validation", or you can run the command "npm run validate" and it'll print a table with the results. The command option will also output task-2-validation.json.

## Simulation Methodology

We run 4 scenarios that conduct 1,000 independent first innings (Team A batting against Team B), using seeds numbers 1–1,000.

The scenarios include:

- Baseline (Balanced): `player_data.csv`, No change to original CSV file, Balanced batting intent.
- Baseline (Aggressive): `player_data.csv`, No change to original CSV file, Aggressive batting intent.
- Team A batting +10: `player_data_stronger_batting_team_a.csv`, Balanced. Team A's batters ratings are +10.
- Team B bowling +10: `player_data_stronger_bowling_team_b.csv`, Balanced. Team B's bowlers ratings are +10.

Modified ratings are capped at 100 by default. No rating gets above 94, so the cap never applies here.

Mean runs and mean wickets are per innings. For mean runs, you take all runs across all innings and divide by 1000. The same is done for wickets.

Per-ball rates are pooled totals across all 1,000 innings divided by the total number of legal balls. They are not an average of each innings' rate.

The simulation does not model extras (wides and no-balls), so every ball is a legal ball.

## Validation Results

| Scenario              | Approach   | Mean runs | Mean wickets | Runs/ball | Boundaries/ball | Wickets/ball |
| --------------------- | ---------- | --------: | -----------: | --------: | --------------: | -----------: |
| Baseline (Balanced)   | Balanced   |    164.72 |         5.88 |    1.3957 |          0.1742 |       0.0498 |
| Baseline (Aggressive) | Aggressive |    198.14 |         7.87 |    1.7774 |          0.2734 |       0.0706 |
| Team A batting +10    | Balanced   |    180.70 |         5.20 |    1.5166 |          0.1945 |       0.0436 |
| Team B bowling +10    | Balanced   |    148.73 |         6.50 |    1.2745 |          0.1539 |       0.0557 |

## Interpretation of Results

When we see the batting ratings go up in the model compared to baseline, we see more runs are scored and less wickets are taken on average. This is also evident in more runs per ball, more boundaries per ball and less wickets per ball.

When we see the bowling results go up in the model compared to baseline, we see the inverse - less runs scored and more wickets taken on average. This also shows less runs per ball, less boundaries per ball and more wickets per ball.

A key driver influencing this is the skill gap ratio which create more favourable outcomes for a batter or bowler based on their skill gap (although there are other factors such as batting intent).

Aggressive batting scores faster and loses more wickets, which is the expected risk-for-reward trade. The baseline (about 165/6) is a realistic T20 first-innings score. Aggressive's 198 is on the high side but plausible for a strong batting side.

# Limitations

- Player attributes are simplified. I'm assuming batting skills and bowling skills are equal (e.g. batting skill 50 and bowling skill 50 are equally matched opponents)

- No wides or no-balls were modelled

- Probability baselines for runs and wickets are assumed rather than calibrated against real cricket data

- Batting intent is fixed throughout an innings, whereas a coach/captain may decide to change it based on changes within the game

- Each ball is independent (no momentum, "set batter" or pressure effect).

- Validation reports averages only, not how much results vary between innings.

# Trade-offs

- I spent a significant portion of my time upfront understanding the requirements and determining the architecture. Given the time constraint, I prioritised delivering a functional simulation and validating its behaviour. While I implemented automated tests, I would spend more time expanding test coverage if given additional time. Task 2 provided high-level evidence that the simulation behaved as intended across different scenarios, supplemented by code review and manual investigation of the UI output.

- Given I had limited time for exploration, I tried to get about 60% of task 1 done in a single Planning prompt. I'm essentially trying to get the "big stuff" right first, then implementing bigger features after that.

- I realised that part one fed into part 2, so I spent more time on that part. If I can get the business logic for the cricket sim right, then task 2 becomes much easier to complete because you can reuse similar business logic.

# Future improvements

- Batting intents could change in the middle of a real game, as specified by the captain/coach.

- I'd consider supporting different game types (50 overs, test match). To my knowledge, a test plays until sundown, so that implies some time simulation should be considered (i.e. when sun goes down each day). This could get really comprehensive.

- This simulation didn't explore ways a wicket could be taken (e.g. LBW, fielder's catch, run out). Some outcomes also imply fielding logic should be explored. I'm pretty sure captains determine the position of fielders, so that ties into intents/tactics.

- Increased player attributes could make the game more interesting. A batsman can be right handed or left handed, a bowler can have different bowling styles (swing, spin) and bowling lengths (full, short).

- Injuries might be worth considering as well, although this makes more sense when simulating multiple games.
