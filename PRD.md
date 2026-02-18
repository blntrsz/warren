# Warren — Agent Swarm for Autonomous GitHub Development

## Purpose

Warren automates software development on GitHub repositories using AI agent swarms running in Docker containers on a VPS. Agents solve issues, create PRs, and iterate on review feedback — enabling repository evolution through GitHub issues alone.

## Flow

```
Human          ─── Review ──── Comment ──── Review ──── Approve ──── Merge
                     ↑            │            ↑
GitHub   Issue ─── Create PR ─── Put comments ─── Push changes ─── Push changes
           │         ↑            │       ↑         │       ↑
VPS      Start ──────┘      Fix comments  └─────────┘  Fix comments
        Working              (agent)                    (agent)
```

### Step-by-step

1. **Issue created** on GitHub → webhook fires → VPS spins up a Docker container with a coding agent
2. **Agent solves the issue** → pushes a branch → creates a PR via GitHub API
3. **PR created** → webhook fires → VPS spins up a review agent in Docker
4. **Review agent** analyzes the diff → posts comments on the PR via GitHub API
5. **Comments posted** → webhook fires → coding agent fixes comments → pushes changes
6. **Human reviews** → approves or leaves comments
7. **Human comments** → webhook fires → agent fixes → pushes changes (loop until approved)
8. **Human approves** → PR is merged

## Architecture

- **@warren/core** — Effect-based backend: webhook server, GitHub API integration (Octokit), Docker container orchestration (Dockerode), agent lifecycle management
- **@warren/web** — Dashboard UI (TanStack Start + React 19): monitor agents, view logs, manage repositories

## Key Components

| Component | Responsibility |
|---|---|
| Webhook Server | Receive GitHub events (issue opened, PR created, PR review submitted, PR comment) |
| Agent Orchestrator | Spin up/tear down Docker containers per task |
| Coding Agent | Clone repo, solve issue, commit, push branch, open PR |
| Review Agent | Analyze PR diff, post inline/general comments |
| GitHub Service | Create PRs, post comments, push commits, merge via Octokit |

## Interaction Model

Humans interact exclusively through GitHub:
- **Create issue** → triggers autonomous development
- **Review PR** → human-in-the-loop quality gate
- **Comment on PR** → triggers automated fixes
- **Approve PR** → triggers merge

No direct interaction with Warren is required beyond the dashboard for monitoring.

## Tech Stack

- Bun, TypeScript, Effect
- Docker (agent sandboxing)
- Octokit (GitHub API)
- Turborepo (monorepo)
- TanStack Start, React 19, Tailwind v4 (dashboard)
