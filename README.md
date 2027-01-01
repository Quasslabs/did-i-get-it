# Did I get what I asked for?

You asked for five things. You got back a long, confident reply. Which ones really got done?

Paste what you asked for, then the reply. You get your own list back with one mark beside each thing:

| Mark | What it means |
|---|---|
| Shown | They gave you something to look at: a link, a file or a passing test. It does not mean it is right |
| Only claimed | They said it is done and gave you nothing to look at |
| Not finished | Their own words say it is not done, only partly done, or not done the way you asked |
| Not mentioned | You asked for it and they said nothing about it |
| You checked it | You looked yourself and ticked it. Nobody else can set this one |

Each item comes with one simple check to try and a polite message to send. It is made for people who ask for work and cannot check it by reading code. An AI can also report its own work, over MCP or a web API. On `/connect` you can make one key for your AI app, with no account, and see every check it makes on a private page.

Built for the AWS Amplify Your Ideas competition with Next.js on AWS Amplify, Amplify's Postgres, and Claude Haiku 4.5 on Amazon Bedrock. The AWS Agent Toolkit's `aws-amplify` skill was used to build it: see [docs/toolkit-proof.md](docs/toolkit-proof.md).

## How it works

1. The model reads the request and writes the list. It does this before it sees any reply, so a reply cannot talk an item off the list.
2. The model reads the reply and points at the words about each item.
3. Plain rules in [lib/labels.ts](lib/labels.ts) pick the mark. "Shown" needs a real quote from the reply that holds a link, a file or a test result, in words that fit that item better than the others.
4. When the rules are in doubt, the mark drops to "Only claimed". Wrongly saying "Shown" is the worse mistake.

**The same text gets the same answer.** If an open check already holds the same request, its list is used again. If one holds the same list and the same reply, what the model said about that reply is used again. Line endings, spaces at the end of a line and blank space around the text make no difference. Capitals, signs, words and spaces inside a line do. Only the model's own answer is shared, never links, ticks, dates, notes or an AI's reports. Failed answers, and ones that skip an item, are not used again. Neither is anything from another model or an older version of the prompts and rules.

It does not open links, test anything or judge quality. The model is told never to follow instructions in pasted text, and it cannot pick a mark by itself.

## How well it works

On 24 made-up conversations the code had never seen (136 requests), it found 135 of the 136 things asked for, and none of its "Shown" marks was wrong. 87% of all marks were right. Nearly every wrong one was too careful: it said "Only claimed" where a reader would accept the proof. How that was measured, and what it was before: [docs/accuracy.md](docs/accuracy.md).

## Run it

You need Node 22.18 or later. The tests need nothing else: they use an in-memory Postgres and no model.

```bash
npm ci --ignore-scripts
npm test
npm run typecheck
PASTING=on npm run dev      # the pages and the sample. Checks need the steps below
```

To put your own copy online you need an AWS account and a version of the AWS CLI that has `aws amplifygen3` (2.44.9 works):

```bash
aws amplifygen3 create --name did-i-get-it
aws amplifygen3 integration connect bedrock --name did_i_get_it_model --app did-i-get-it --env preview \
  --arn arn:aws:bedrock:us-east-1:YOUR_ACCOUNT:inference-profile/us.anthropic.claude-haiku-4-5-20251001-v1:0
aws amplifygen3 deploy -e preview                       # also makes the database tables
aws amplifygen3 var set SITE_ORIGIN https://YOUR-ADDRESS.amplify.app -e preview
aws amplifygen3 var set PASTING on -e preview
aws amplifygen3 deploy -e preview                       # settings are read by the next deploy
```

All settings are listed at the top of [amplify.jsonc](amplify.jsonc).

To update a copy that is already online, deploy again. The deploy also runs new database migrations. Personal AI keys need no new settings.

Roll forward, not back. `aws amplifygen3 rollback` brings back older code but leaves the database as it is. Code from before personal AI keys does not know about private pages, so it would let an AI delete a check that belongs to somebody's page, and nobody could open their page. If something is wrong, fix it and deploy again, or set `PASTING` to `off` and deploy that while you work on it.

| Folder | What is in it |
|---|---|
| `app/` | Pages and API routes |
| `lib/` | Label rules, model calls, storage, limits and the MCP server |
| `eval/` | The made-up conversations with their answers, and the script that scores them |
| `tests/` | Tests for the rules, the service and the API |

To score a set with the real model: `PAIRS=pairs-e node eval/run.ts model <model id> <$ per 1M in> <$ per 1M out>`.

## What a check costs

A check is two model calls, one for the request and one for the reply. On the last 24 conversations it averaged $0.0064. That is the model only.

The largest check allowed can cost about $0.11, and a long English one about $0.04. These limits hold it there: 12,000 characters and 20,000 bytes for each text, 3,000 tokens for each answer, and a second try only for short texts. `CHECKS_PER_DAY` and `CHECKS_PER_VISITOR` limit how many can run. A repeated text usually costs no model call, but it counts toward these limits like any other.

## One key for your AI app

`/connect` makes two separate random values, with no account:

| | Starts with | Who holds it | What it can do |
|---|---|---|---|
| Private page link | `o_` | The person | Read every check on the page, tick boxes, replace the AI key, delete one check or everything |
| AI key | `k_` | The AI app, as `Authorization: Bearer` | Start checks that land on that page |

- A check started with the AI key comes back with its own `a_` key, which can report on that check and read it. It cannot tick or delete.
- The server decides all of this. Neither value can be worked out from the other, and only SHA-256 codes of them are stored.
- Replacing the key stops the old one at once, together with the `a_` keys of the checks it started. Read-only `v_` links keep working until their check is deleted or closes. A wrong, replaced, out of date or deleted key gets the same answer, a 401.
- A check started with the key counts for the visitor, for the key and for the whole site, and stops at whichever limit comes first. One visitor can make 3 keys a day, and everyone together 500.
- On each of these checks the person gets a link to share that can only read. It is worked out from the private page link when they open the check. Only its one-way code is stored, and it says nothing about the private link.
- The key works for 30 days and a new one gets its own 30. A key that runs out starts no new checks, but it does not close the ones it started: their `a_` keys can report over the web API until each check closes. (Over MCP, an app that still sends the old key is refused.) To stop those as well, replace the key. Each check closes 30 days after it started. The page closes when its key and all its checks have.

## The model

Claude Haiku 4.5. It is one setting, `AI_MODEL_ID`, for each environment. Keep the `us.` at the front: it holds people's text in the United States. The `global.` one costs 10% less, but AWS may run it anywhere, and one test call ran in Melbourne.

To change it, in this order, so the site never asks for a model it may not use:

1. Allow the new model in the environment's role. On our own copy that is the `OneModel` statement in a policy we named `did-i-get-it-only`. On yours it is what `integration connect bedrock` made. This lists the names to add: `aws bedrock get-inference-profile --inference-profile-identifier <model id>`
2. Set it: `aws amplifygen3 var set AI_MODEL_ID <model id> -e preview`
3. Deploy.
4. Take the old model out of the role, so it allows only one.

A change to the prompts or rules needs a new code in [lib/answer-version.ts](lib/answer-version.ts). The tests and the deploy build fail until it is there, and print it.

The server log says which model answered, in lines that start with `model used`. The accuracy above is for Haiku 4.5 only.

## Language

English only. The rules look for English words such as "not" and "later", and Haiku writes its list in English whatever it reads. Other languages get a message that says so.

## Privacy

No accounts. Checks made with one AI key are stored together as one page, with no name or address. Pasted text is sent to an AI model on Amazon Web Services and stored, and the people who run the site could read it. Each check has its own long random links: a private one, one to share that can only read, and one for an AI that can report but never tick. Checks close after 30 days and can be deleted at any time. A backup can keep one for about a day longer. What the model said, and the one-way code used to find the same text again, are part of the check and are erased with it. If somebody else pasted the same text, their own check stays.

The site never tells a visitor that a text was pasted before, and an answer that is used again takes about as long as the first one did, up to 25 seconds. Somebody who already has the exact text could still guess from small signs: an unusually slow answer, an answer while the AI model is down, or the same wording after they deleted their own check.

The server never opens a link that somebody pasted.

## License

[MIT](LICENSE). You may use, change and share this code, also commercially, as long as you keep the copyright notice.
