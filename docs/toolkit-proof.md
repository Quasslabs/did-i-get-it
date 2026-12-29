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

## First deploy, 2026-12-29

| When | What | Result |
|---|---|---|
| 08:09 | `aws amplifygen3 create --name did-i-get-it --yes` | App `did-i-get-it` in `us-east-1`, with `preview` and `production` environments |
| 08:09 | `aws amplifygen3 integration connect bedrock ... --env preview` pinned to `us.amazon.nova-lite-v1:0` | Integration `did_i_get_it_model` |
| 08:11 | `aws amplifygen3 deploy -e preview` from commit `c39b75a` | Deployment `wst459k18u`, built in 13 s, live after 25 s at https://preview-smft--did-i-get-it.amplify.app |
| 08:12 | MCP at `/api/mcp` | Claude Code connected; MCP Inspector called `ping` and `run_sample_check` and got real answers |

Claude Haiku 5.5 was the first choice. This AWS account has a quota of 0 for it, so the first version used Nova Lite. It was changed to Claude Haiku 4.5 later the same day.
