# AI Use Documentation



## Tools used

- **Claude Code (Claude Opus 5.5)**: project planning, quick questions and checking for bugs in the code.
- **ChatGPT**: exploring stock-price APIs and editing the wording of the proposal (FP1).


## 1. Chat transcripts

#### Transcript 1: Claude Code, planning and Phase 1 setup

Full chat log up to and including the first commit:
[ai-transcripts/01-setup-to-first-commit.md](ai-transcripts/01-setup-to-first-commit.md)


## 1.2. Modifications I made to the AI output

I used Claude Code (Anthropic's AI coding agent) to start the project. I gave it my
FP1 proposal and asked for a shorter plan. It then:

- Planned the project in 6 phases (setup, portfolio and gain calculations, live prices,
  simulator, charts, polish and deploy).
- Created the Vite + React project with React Router, Firebase login and signup, the nav bar,
  and empty pages for My Portfolio, Simulator, and Profile.
- Made the first commit (`3d49426`) and pushed it to GitHub after I gave it my repo link.
- I checked what it did and started my coding from there. I figured that having all the files necessary created so I could jump right into the design aspect would be more efficient.

#### Transcript 2: Claude Code, quick question and psuhing to git.

I used the VS Code Claude extension to help answer questions and quick fixes. I mainly use it for generating Terminal code so I can push to github after my edits. Some of the questions are listed below:

- Pls give me code for pushing to git.
- How do I push the transactions feature to GitHub?
- How do I push now that I've linked the Twelve Data API?
- I forgot what I edited, so can you check before I push
- How do I push the README together with firebase.json and .firebaserc?
- Why can't I run npm run dev?
- How do I push my latest README edits?
- Can you list the quick questions I've asked in this chat? (this one)

## 2.2. Modifications I made to the AI output

Most of the questions are just asking Claude to give me the code to push to git. I didn't really make any edits I just pasted the message to terminal to push my code. This agent did not touch my code as I strictly told it to not touch.