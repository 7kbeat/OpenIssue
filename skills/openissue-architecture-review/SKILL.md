---
name: openissue-architecture-review
description: Scan a codebase for architectural friction and deep-module opportunities, then persist evidence-backed candidates as OpenIssue requirements in the anchor inbox. Feeds triage and the product decision interview; never implements code, sets priority, or creates OpenSpec proposals.
allowed-tools: Bash(openissue:*), Bash(git:*)
license: MIT
compatibility: Requires the openissue CLI and a registered OpenIssue workspace with an anchor repository.
metadata:
  author: openissue
  version: "1.0"
---

# OpenIssue Architecture Review: Find and Persist Deepening Candidates

**Lifecycle stage:** Upstream discovery feeding Stage 1 (Capture → Triage → Interview & Spec → Handoff & Archive).

Use this skill when the user asks to find architecture problems, architectural friction, shallow modules, testability blockers, or **deepening opportunities** in a codebase, and wants the results kept as OpenIssue requirements instead of a throwaway report.

This skill produces candidate requirement documents only. It does not refactor code, assign priority, create OpenSpec proposals, or close issues. Implementation starts only after the normal OpenIssue lifecycle: triage → `openissue-grill-me` → `openissue-apply`.

## 0. Vocabulary and scope

Use the deep-module vocabulary exactly: **module**, **interface**, **implementation**, **depth** (deep/shallow), **seam**, **adapter**, **leverage**, **locality**. Do not substitute "component", "service", "API", or "boundary".

If the `codebase-design` skill is installed, read it before scanning. Otherwise use these definitions:

- **Module**: anything with an interface and an implementation — a function, class, package, or tier-spanning slice.
- **Interface**: everything a caller must know to use the module correctly: types, invariants, ordering, error modes, configuration, performance.
- **Depth**: leverage at the interface. **Deep** = much behaviour behind a small interface. **Shallow** = the interface is nearly as complex as the implementation.
- **Seam**: the place where a module's interface lives; a place where behaviour can change without editing in that place.
- **Adapter**: a concrete thing that satisfies an interface at a seam.
- **Leverage**: what callers gain from depth. **Locality**: what maintainers gain — change, bugs, knowledge, and verification concentrate in one place.

Scope rules:

- A named direction (module, subsystem, pain point, recent incident) wins. Do not override it with hot-spot inference.
- A concrete, already-scoped refactor is not discovery work. Route it to `openissue-capture` if it has no issue, or to `openissue-grill-me` if an issue already exists.
- If the user asks to implement immediately, stop. This skill does not edit code.

## 1. Load OpenIssue context before scanning

Run from the repository being reviewed, or from the anchor root:

```bash
openissue list --status all --json
openissue priority --json
```

Use the output before judging any candidate:

- **Workspace errors**: if the repository is unregistered or ambiguous, report the error and ask for `--anchor <path>` or `--product <id>`. Never initialize or register a product on your own.
- **Conflicts**: if `conflicts` is non-empty, report the affected files and errors explicitly. Never ignore or auto-repair them.
- **Focus and facts**: read `focus`, `facts.specs`, `facts.proposals`, and `facts.openspec_initialized`. Weight candidates that advance the current focus; do not re-propose work already decided in a spec or proposal.
- **Existing issues**: keep both open and closed issues for deduplication. Look for the same user intent and technical direction, not only exact title matches.

## 2. Choose the review target and where to look

### 2.1 Target repository

- **Inside a member repository**: review that repository.
- **At the anchor or workspace root**: read `openissue/product.yaml` (read-only) for `members[]` and ask which member to review. If the user does not choose, review the member with the most recent commits and state the choice.
- **Multiple products**: resolve with `--product <id>` before scanning.
- Never scan the anchor's `openspec/`, `openissue/`, or archive directories as application code.

### 2.2 Apply YAGNI: weight recent change

Deepening pays off where future changes land. Decide *where* to look before looking:

```bash
git log --oneline -n 200
git log --name-only --pretty=format: -n 200 | sort | uniq -c | sort -rn | head -30
```

Use the hot paths to order the scan. If changes are scattered with no clear hot spot, widen the net instead of forcing a narrative.

Before judging a hot area, read the project's own rules and domain language:

- `AGENTS.md`, `README.md`;
- `GLOSSARY.md` when it exists;
- `docs/adr/` when it exists;
- the relevant OpenSpec specs and active proposals identified in Section 1.

### 2.3 Scan for friction

A broad first pass MAY be delegated to a read-only subagent with a fresh context. The main agent MUST verify every file path, symbol, and claim before writing an issue.

Explore organically and note where understanding or change becomes expensive:

1. **Split concepts**: understanding one concept requires bouncing between many small modules.
2. **Shallow modules**: the interface is nearly as complex as the implementation.
3. **Test-only extraction**: pure functions were extracted for testability, but the real bugs live in how callers compose them (no locality).
4. **Leakage**: tightly coupled modules leak implementation details across a seam.
5. **Untestable interfaces**: behaviour is untested or hard to test through the current interface.
6. **Hypothetical or duplicated seams**: an adapter exists for only one implementation, or the same adapter shape is copied across modules.
7. **Shotgun changes**: one rule change requires editing the same N call sites.

Apply the **deletion test** to every suspected shallow module: would deleting it concentrate complexity, or just move it? "Concentrates" is the signal.

For each candidate, collect verified evidence:

- file paths and symbols;
- the concrete friction: what a maintainer must learn, change, or test;
- call sites, duplicated logic, test gaps, and recent commits;
- relevant ADR or glossary constraints.

Mark unverified statements as `[未验证]`. Never invent paths, symbols, commits, coverage, or ADR conflicts.

## 3. Shape the candidate

A candidate is a deepening proposal, not a finished interface design. For each candidate, define:

- **Module**: name it with domain language from the glossary/README, not a class name.
- **Current shape**: what the interface forces callers and tests to know.
- **Deepening**: what moves behind a smaller interface; where the seam sits.
- **Gains**: leverage for callers, locality for maintainers, and the test surface that crosses the new interface.
- **Scope and non-goals**.
- **Risks and unknowns**, including ADR conflicts. Include an ADR conflict only when the friction is real enough to revisit the decision; mark it clearly.
- **Strength**: `Strong`, `Worth exploring`, or `Speculative`.

Do not design method signatures, write code, or enumerate implementation steps. Interface design belongs to the interview and planning stage.

Keep the shortlist to the 3–7 strongest candidates. Do not pad the list.

## 4. Present the shortlist and confirm persistence

Deduplicate against existing issues before writing:

- **Clear open match**: show the issue id and propose merging the new evidence with `openissue edit <id> --description "<merged body>" --json`. Preserve the existing confirmed content.
- **Closed match only**: show the close reason and note; ask whether to reopen it or create a new issue.
- **Related but different scope**: create a new issue and reference the related id in the body.

Present a compact table in the user's language:

| # | 候选 | 涉及文件 | 问题 | 建议深化 | 强度 |
|---|---|---|---|---|---|

Then ask one question: which candidates to persist — all, selected, or none. Recommend persisting `Strong` and `Worth exploring`; persist `Speculative` only when the user asks.

## 5. Persist candidates as OpenIssue issues

Candidate issues are the durable artifact. Do not write a throwaway HTML report or a parallel summary file.

Resolve the anchor through the CLI. Never hand-write `openissue/issues/*.md`.

### 5.1 Compose the issue

- **Title**: concise, self-contained, and names the deepening. No issue ids, dates, numeric prefixes, or fabricated labels.
- **Body**: use the template below in the user's language. In this workspace, write zh-CN.
- **One candidate per issue**: do not bundle unrelated deepenings.

```markdown
## 问题

<一段话：维护者、调用方或测试今天实际遇到的摩擦。>

## 证据

- `<path>` — <已核实的观察>
- 调用点：<list>
- 测试：<现状与缺口>
- 最近变更：<commit> <date> <summary>

## 建议的深化

<点明模块、更小的接口、移入实现内部的行为，以及 seam 的位置。必要时附一个简短的 before/after。>

## 预期收益

- **leverage**：<调用方少学什么>
- **locality**：<变更与缺陷集中到哪里>
- **测试面**：<哪些测试穿过同一个接口>

## 范围与非目标

- 范围：<in>
- 非目标：<out>

## 风险与未知

- [未验证] <assumption>
- ADR 冲突（如有）：<ADR-id + 为何值得重新讨论>

## 验证方向

- <可观察的验证方式，不写成已完成的验收>

## 来源

架构巡检 <YYYY-MM-DD>；扫描仓库 `<repo>`；扫描范围 `<paths>`；热点依据 `<commits or git command>`。
```

### 5.2 Create and verify

For each selected candidate:

```bash
openissue create "<title>" --description "<body>" --json
```

For multi-line or quote-heavy bodies, pass text safely through a temp file or heredoc so quotes and newlines survive. Then verify persistence:

```bash
openissue show <id> --json
```

Confirm the returned `id`, `path`, `status`, and body. If creation or verification fails, report the failure and do not claim the candidate was saved.

### 5.3 Refine an existing issue

When merging into an open issue, read the full current description first, preserve confirmed details, and append the new evidence and deepening proposal. Then run:

```bash
openissue edit <id> --description "<merged body>" --json
```

Do not overwrite unrelated user text.

## 6. Report and hand off

Report:

- created or updated issues with `id`, title, and path;
- candidates skipped as duplicates, and why;
- the single candidate you would tackle first, and why;
- unverified claims and any conflicts;
- confirmation that no code, priority, or OpenSpec changes were made.

Next steps, not executed unasked:

- `openissue-triage` to set focus, priority, and dependencies;
- `openissue start <id>` and `openissue-grill-me` to interview the chosen candidate;
- implementation only after the lifecycle reaches `openissue-apply`.

Stop after the report. Do not start the interview, implementation, or archive in the same action.

## 7. Guardrails

- Do NOT edit application code, tests, configs, migrations, or OpenSpec artifacts.
- Do NOT write issue files directly or fabricate frontmatter; use `openissue create` / `openissue edit`.
- Do NOT set priority, tier, focus, dependencies, or close/reopen issues. `openissue-triage` owns those decisions.
- Do NOT create, modify, or archive an OpenSpec proposal. `openissue-grill-me` and `openissue-achieve` own those stages.
- Do NOT scan secrets, credentials, `.env` files, or unrelated personal data.
- Do NOT pad the shortlist or promote speculative ideas to `Strong` without evidence.
- Do NOT ignore workspace conflicts, broken pointers, or ambiguous products.
- Do NOT claim a file, symbol, commit, test, or ADR was checked unless it was actually read.

## 8. Definition of Done

An `openissue-architecture-review` session is done only when:

- [ ] The review target and scan scope are explicit.
- [ ] OpenIssue context, focus, facts, and conflicts were read.
- [ ] Each candidate has verified evidence and a stated deepening.
- [ ] Candidates were deduplicated against open and closed issues.
- [ ] The user chose which candidates to persist.
- [ ] Selected candidates exist as OpenIssue issues and were verified through `openissue show`.
- [ ] Skipped duplicates, unverified claims, and ADR conflicts are reported honestly.
- [ ] No code, priority, proposal, archive, or closure changes were made.

**Final principle:** a candidate earns its place as an OpenIssue issue only when the friction is real, the evidence is verifiable, and the deepening would concentrate complexity behind a smaller interface.
