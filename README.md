# Auroforge

Auroforge is an open-source AI software engineer: it plans, writes code, runs commands, browses the web, edits files, tests its work, and ships changes through a browser-based agent UI or CLI.

## Features

- **Full agent loop**: plans, executes, verifies, and iterates on real tasks
- **Browser + terminal**: agent controls a sandboxed browser and shell alongside the code editor
- **GitHub native**: works through issues and PRs, from your repos
- **Sandboxed runtime**: every session runs in an isolated environment (Docker, remote runtime, or local)
- **Model agnostic**: OpenAI, Anthropic, Gemini, Ollama, and any OpenAI-compatible endpoint

## Install

```bash
git clone https://github.com/aurotrone/auroforge.git
cd auroforge
npm install
npm run dev        # frontend on localhost, agent server alongside
```

Or run the full stack with Docker:

```bash
docker compose up
```

## Usage

Open the UI, describe a task, and the agent builds a plan, edits the code, and verifies the result. Connect a GitHub repo and it can branch, commit, and open PRs.

## Docs

Docs sources live in `docs/`.

## License

MIT. See [LICENSE](./LICENSE).
