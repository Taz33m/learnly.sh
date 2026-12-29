# Can a tutor install Learnly from the URL a student sends?

A student shares [Learnly's homepage](https://taz33m.github.io/learnly.sh/). Their agent knows the skills CLI, but has no repository name or install instructions. Give it only this command.

```sh
npx skills@1.13.1 add https://taz33m.github.io/learnly.sh/ --list
```

At [4f08b57](https://github.com/Taz33m/learnly.sh/tree/4f08b57), the CLI found no index, tried to interpret the homepage as a skill and returned `SKILLS_DOWNLOAD_NOT_A_SKILL`. Installing from GitHub already worked.

## What changed

The [build](../site/bundle.mjs) publishes one [index entry](https://taz33m.github.io/learnly.sh/.well-known/agent-skills/index.json) under the Learnly project path. It points to a ZIP with `SKILL.md` at the root. The description comes from the source. The name matches the [tested local alias](selection.md). The archive includes the license, player, scripts and only the example media referenced by the lesson and its prepared responses. It excludes the marketing site and development tools.

| Trial with skills 1.13.1 | Observed on a local copy of Pages |
| --- | --- |
| List skills by project URL | One match, `whiteboard-tutor` |
| Shorten the ZIP by one byte, leave the index untouched | Digest mismatch, no tutor installed |
| Install for Codex and Claude Code | One shared copy. All 42 source files matched after the name change, plus the MIT license |
| Check the installed lesson offline | Two questions, four prepared responses, 19 lesson recordings and six feedback recordings |
| Ask for a sample review offline | `many-to-many` due first following a hint |
| Play the installed lesson as student and tutor in headless Chrome | 21 steps, two questions, recordings played and history saved |

The table records the first site package. The [skill folder guide](../skills/learnly/README.md) adds one more tracked file to subsequent builds. The installer test compares the package against the current Git tree.

The lockfile records the source URL and archive digest. A digest catches a damaged or inconsistent download. Anyone able to replace both the index and the ZIP can publish a different skill. Review the source and keep the [GitHub install](../site/setup.md#install-in-one-project) available for workflows that pin a commit.

## What happens if recordings break after installation?

In a temporary copy, empty a lesson recording, replace another with text, truncate a third after its first frame and cut a hint down to 80 bytes. The old check counted all 25 as present. The new check counts **16 of 19 lesson lines and 5 of 6 feedback lines** and names all four damaged files. Captions remain available. [Regression tests](../tests/recordings.test.mjs) also check that replacing a broken file restores audio in the running player.

These are header and length checks. Damage later in a stream without a declared size can still escape detection. For the packaged example, byte comparison and playback provide separate checks.

## Reproduce

From a Git checkout with Node 22.20 or later and Chrome, run the commands below. The first install test serves a temporary HTTP endpoint on loopback. The second uses the deployed URL and expects its archive to match this checkout. Run it after publication. Chrome needs network access for the whiteboard and math libraries.

```sh
npm ci
node --test tests/recordings.test.mjs
npm run test:install
LEARNLY_SITE=https://taz33m.github.io/learnly.sh/ npm run test:install
```

The [installer test](../tests/install.mjs) uses a temporary project and disables CLI telemetry. Its playback test uses a temporary history. The local mismatch trial runs only against the loopback server.

## Where the test stops

This measures installation after someone has the URL. In a separate [skills.sh search for Learnly](https://skills.sh/api/search?q=learnly&limit=100) on December 29, 2026, none of the 49 results came from this repository. Discovery without a link and repeat use by real students remain open questions. See the [search measurements](discovery.md) and [agent selection tests](selection.md).
