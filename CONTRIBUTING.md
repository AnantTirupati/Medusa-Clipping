# Contributing to Medusa Clip

Thanks for your interest! 💛 Medusa Clip is **open source (AGPL-3.0)** and all help is welcome.

By participating, you agree to follow our [Code of Conduct](CODE_OF_CONDUCT.md).

Want to chat before getting started? Join our [**Discord**](https://discord.gg/jqUDqRt8). 💬

## Ways to help

- 💬 **Community:** [Discord](https://discord.gg/jqUDqRt8) — questions, ideas, and chatting with users and developers.
- 🐛 **Bugs:** open an [issue](https://github.com/Edualnog/medusa-clip/issues) with steps to reproduce, your OS, and the app version.
- 💡 **Ideas / features:** open an issue describing the use case.
- 🔧 **Code:** fork the repo, create a branch, and open a Pull Request.
- 📣 **Spread the word:** share it with gamers and content creators.
- 💸 **Sponsor:** [GitHub Sponsors](https://github.com/sponsors/Edualnog) (monthly or one-time, always optional).

## Running locally

See the **Development** section in the [README](README.md):

```bash
cd agent   && make setup && make test              # clipping engine (Python 3.11+)
cd desktop && npm install && npm run engine && npm start  # Electron app (1st time: npm run engine)
cd web     && npm install && npm run dev            # landing page
```

> In the desktop app, `npm run engine` builds the engine (Python → binary) into `desktop/engine/`
> — required on a fresh clone. Details in [docs/SETUP.md](docs/SETUP.md).

## Pull Requests

- Keep the PR focused on a single thing; describe **what** changes and **why**.
- Follow the existing code style (Python: type hints; desktop: vanilla JS in `renderer/`).
- Run the engine tests (`cd agent && make test`) when modifying the engine.
- Non-negotiable project principles: **local-first**, **no sign-up**, and **BYO key** —
  do not upload user videos to the cloud or reintroduce login/backend without discussion.
- **Sign off your commits (DCO):** use `git commit -s`. CI checks this on every PR.
  Details in [DCO.md](DCO.md).

## License and DCO

By contributing, you agree that your contribution will be licensed under **AGPL-3.0**,
the same license as the project.

We do not use a CLA. Instead, every commit must include a `Signed-off-by` line (via `git commit
-s`), certifying that you have the right to submit that code under AGPL-3.0 —
the **Developer Certificate of Origin**. See [DCO.md](DCO.md).
