# Did I get what I asked for?

Paste what you asked for and what they told you. You get your list back with a mark beside each thing: shown, only claimed, not finished or not mentioned. An AI can also report its own work, over MCP or a web API.

Next.js on AWS Amplify, with Amplify's Postgres and one model on Amazon Bedrock.

## Commands

| Command | What it does |
|---|---|
| `npm test` | All tests. They use an in-memory Postgres and no model |
| `npm run typecheck` | Types |
| `node eval/run.ts model <model id> <$ per 1M in> <$ per 1M out>` | Measures the 20 made-up pairs with a real model |
| `aws amplifygen3 deploy -e preview` | Deploys to the test address |

Settings for each environment are listed at the top of `amplify.jsonc`.

## The model

Claude Haiku 4.5. It is one setting. To go back to Nova Lite:

```bash
aws amplifygen3 var set AI_MODEL_ID us.amazon.nova-lite-v1:0 -e preview
```

That is for `preview`. Another environment needs its own. Then, in this order, so the site never asks for a model it may not use:

1. Add the model to the `OneModel` statement in the policy `did-i-get-it-only` on the environment's role. This lists the names to add: `aws bedrock get-inference-profile --inference-profile-identifier us.amazon.nova-lite-v1:0`
2. Deploy.
3. Take the old model out of `OneModel`, so the role allows only one.

The server log says which model answered, in lines that start with `model used`.

For Haiku 4.5 the setting is `us.anthropic.claude-haiku-4-5-20251001-v1:0`. Keep the `us.` at the front: it holds people's text in the United States. The `global.` one costs 10% less, but AWS may run it anywhere, and one test call ran in Melbourne.

## Language

English only. The rules in `lib/labels.ts` look for English words such as "not" and "later", and Haiku writes its list in English whatever it reads. Other languages get a message that says so. Before that was added, most items of a Spanish request went missing without a word.

## What a check costs

A check is two model calls: one for the request and one for the reply. On the 20 made-up pairs that is about $0.005 with Haiku 4.5 and $0.0002 with Nova Lite.

The largest check allowed can cost about $0.11, and a long English one about $0.04. These limits hold it there: 12,000 characters and 20,000 bytes for each text, 3,000 tokens for each answer, and a second try only for short texts. `CHECKS_PER_DAY` and `CHECKS_PER_VISITOR` limit how many can run.
