# AWS Agent Toolkit: dated record

All times UTC.

| When | What | Evidence |
|---|---|---|
| 2026-12-29 07:56 | Installed `aws-core@claude-plugins-official`, version 1.4.0, at project scope with `claude plugin install aws-core@claude-plugins-official --scope project` | `.claude/settings.json`; `claude plugin list` showed it enabled |
| 2026-12-29 | Read the `aws-amplify` skill (`SKILL.md`, `getting-started.md`, `integration-aws.md`, `deployment-deploy.md`, `core-env.md`) and followed its Gen 3 path | The commands below come from it |

What the skill decided:

- Amplify Gen 3 (`aws amplifygen3`), because this is a new project.
- Deploys go to `preview`. `production` waits for a person's yes.
- Bedrock is an integration pinned to one model, in `scoped` role mode, so the app holds no keys.
- `aws amplifygen3` needs a newer AWS CLI than 2.34. This work used 2.44.9.
