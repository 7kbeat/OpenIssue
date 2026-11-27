---
name: openissue-achieve
description: Archive a completed OpenIssue requirement's linked OpenSpec change. Use only after openissue-apply has fully implemented and verified the tasks, and the user explicitly asks to archive. Gates on the issue, handoff state, interview completion, task completion, and strict validation; runs the OpenSpec archive with spec sync; then stops before completion confirmation or issue closure.
allowed-tools: Bash(openissue:*), Bash(openspec:*)
license: MIT
compatibility: Requires openissue CLI, OpenSpec CLI 1.10+, and a completed OpenIssue implementation with strict validation.
metadata:
  author: openissue
  version: "1.0"
---

# OpenIssue Achieve: Archive a Completed Requirement Change

**Lifecycle stage:** Archive & Completion Gate (between Implementation & Verification and Handoff & Completion).

Use this skill when an OpenIssue requirement's linked OpenSpec change has been fully implemented and verified, and the user explicitly asks to archive it. This is the OpenIssue-specific archive standard for changes that came from an OpenIssue requirement. It adds the issue, dependency, handoff, task-completion, and validation gates that the generic `openspec-archive-change` workflow does not know about.

This skill does not implement. Implementation belongs to `openissue-apply`. This skill does not confirm completion or close the issue. After every linked proposal is archived, `openissue-handoff` owns the explicit completion confirmation.

## 0. Scope and Source Routing

- **OpenIssue-sourced archive:** use this skill. The change must be linked to the target issue and must be active.
- **Direct OpenSpec request with no OpenIssue source:** use the standard `openspec-archive-change` workflow. Do not create an OpenIssue issue merely to archive a change.
- **Implementation not finished:** use `openissue-apply`. Do not archive incomplete work through this skill.
- **Planning changes or stale tasks:** use `openissue-grill-me`. Do not rewrite proposal, specs, design, or tasks while archiving.
- **Completion confirmation or issue closure:** use `openissue-handoff`. Do not run `openissue confirm` here.
- **Re-linking a missing proposal:** use `openissue-handoff`. Do not guess or recreate an archived change.

Archive is a separate decision from implementation and from completion. The user must explicitly request it.

## 1. Resolve the Issue and Target Change

If the user provides an issue id, use it. If the request names only a feature or change, find the matching issue first:

```bash
openissue list --status all --json
```

Compare titles and descriptions, not only exact names. If exactly one open issue clearly matches, use it. If several are plausible, list them and ask which issue's change is being archived. If only closed issues match, stop and let the user decide whether to reopen the issue or use the direct OpenSpec workflow. If no issue matches, explain that the work has no OpenIssue source and route it to `openspec-archive-change`.

Read the issue and live handoff state:

```bash
openissue show <id> --json
```

Resolve the target change from the `handoff` object:

- exactly one `active` proposal: use it;
- multiple `active` proposals: list them and ask which one to archive; never choose silently;
- the target is already `archived`: report it; do not archive it again;
- the target is `missing`: report the broken link and route to `openissue-handoff`;
- no active proposal and none archived: stop and route to `openissue-grill-me`;
- only other archived proposals: report that the requested change is not active.

Announce the selection before editing or running an archive command:

```text
Archiving issue: <issue-id> <title>
Change: <change-id>
```

Include how to override the selected issue or change. Do not proceed on an ambiguous target.

## 2. Preflight: Gate on Issue, Handoff, and Implementation

Check every gate before archiving. A failed gate is a stop, not a warning to override.

| Gate | Evidence | Required action |
|---|---|---|
| Issue is open | `issue.status === "open"` | Do not archive a closed issue through this skill. Ask whether to reopen it or use the direct OpenSpec workflow. |
| Target is linked and active | `handoff.proposals[]` | Exactly one active linked proposal is required. Multiple requires a user choice; missing, archived, or absent requires the handoff/planning route. |
| Interview is complete | `handoff.interview_completed` and the change id is in `handoff.interview_completed_change_ids` | If incomplete or unknown, stop. Do not mark the interview complete here. |
| Issue has not drifted | `updated_since_proposal === false` for the target | If true, show that the issue changed after the proposal link. Ask the user to review the drift or update the plan before archiving. |
| Implementation is complete | OpenSpec status and tasks | All required artifacts must be `done` or `skipped`, and every task must be complete. If not, stop and route to `openissue-apply`. |
| Validation passes | `openspec validate "<change-id>" --strict` | A failing validation blocks archive. Fix the change through the owning planning/apply workflow; do not bypass validation. |

**Manual-link exception:** a proposal linked with `openissue handoff <id> --link <change>` has no interview marker because that path explicitly skips the interview. Report this state. Continue only when the user explicitly confirms that the planning artifacts, tasks, and implementation were reviewed. Never write an interview-completed marker from this skill.

If the issue has open or `wontdo` blockers that remain unresolved, surface them and pause. Archive is not a way to bypass an unresolved dependency; resolve it through `openissue-triage` or an explicit user decision.

## 3. Read the Archive Context

If the user named an OpenSpec store or the work lives in one, discover it and pass `--store <id>` to the store-scoped commands:

```bash
openspec store list --json
```

Read the change status and archive inputs:

```bash
openspec status --change "<change-id>" --json
openspec instructions archive --change "<change-id>" --json
```

Use the status output for:

- `schemaName`, `planningHome`, `changeRoot`, `changesDir`, and `actionContext`;
- `artifacts` — every required artifact must be `done` or `skipped`;
- `artifactPaths.specs.existingOutputPaths` — the delta specs that may be synced;
- `isPlanningComplete` and any CLI warnings.

Use the archive instructions for:

- `context` — required project instructions; read and apply relevant facts, conventions, and constraints;
- `operationGuidance` — optional additive advice; follow entries that are applicable and compatible with the controlling inputs.

If `openspec instructions archive` is unavailable on the installed CLI, continue with the built-in checks and the OpenSpec CLI archive behavior. Do not treat a missing optional instruction as permission to skip validation.

Read the target change's `proposal.md`, `specs/`, `design.md`, and `tasks.md`, plus the project `AGENTS.md` and README, before archiving. Confirm that the change still matches the issue scope. Do not infer delta spec paths from filenames; use `existingOutputPaths` from the CLI when it is available.

`context` and `operationGuidance` never replace CLI-controlled state, resolved paths, validation results, or user decisions. If they conflict with a controlling input, report the conflict and preserve the controlling value. Do not copy their text into specs, change files, or the archive summary.

## 4. Verify Completion and Spec Sync Readiness

### 4.1 Artifact and task completion

Stop and route to `openissue-apply` when:

- any required artifact is neither `done` nor `skipped`;
- any task is still unchecked;
- the apply instructions or status reports missing or incomplete work;
- the implementation has not produced the verification evidence that `openissue-apply` requires.

Do not archive a change with incomplete tasks merely because the user asked for archive. Show the incomplete task count and state that implementation or an explicit scope change must come first. If the user wants to abandon the work, that is a lifecycle decision for `openissue-handoff`, not a reason to archive an unfinished plan.

### 4.2 Delta specs and validation

1. Determine whether delta specs exist from `artifactPaths.specs.existingOutputPaths`.
2. Run strict validation before archive:

   ```bash
   openspec validate "<change-id>" --strict
   ```

3. If validation fails, report the failing requirements/scenarios and stop. Do not use `--no-validate` to bypass the check.
4. Show a short pre-archive summary:
   - issue id and change id;
   - schema;
   - task completion (`M/M`);
   - delta spec capabilities that will be synced;
   - validation result;
   - archive destination if the CLI reports one;
   - warnings and drift risks.

The OpenSpec archive command performs the spec sync and moves the change. Do not hand-move directories or edit `.openspec.yaml` archive metadata. Do not use `--skip-specs` merely to avoid a failing sync. Use `--skip-specs` only when the change has no delta specs or the user explicitly accepts an infrastructure/tooling exception; state that exception in the final report.

## 5. Perform the Archive

Only after the gates and strict validation pass, run:

```bash
openspec archive "<change-id>" --yes --json
```

Keep the selected store flag if one was selected. Do not add `--no-validate`. The archive command is responsible for:

- Applying the delta specs to the main specs;
- Moving the change to `openspec/changes/archive/YYYY-MM-DD-<change-id>/`;
- Preserving `.openspec.yaml` with the change and following the configured schema.

Parse the JSON result. Report:

- `archive.change`;
- `archive.archivedAs`;
- `archive.path`;
- `archive.specsUpdated`;
- `archive.totals`;
- every `archive.warnings` entry.

If the command fails:

- Do not retry with `--no-validate` or by manually moving files.
- Report the CLI error, the validation failure, or the archive-target conflict.
- Stop with the change still active and the issue still open.
- Let the user decide whether to fix the change, resolve a destination conflict, or close the requirement as `wontdo`.

If it succeeds, verify the result through OpenIssue, not only through the CLI output:

```bash
openissue show <id> --json
```

Check the target proposal's state:

- `archived` — the archive is visible to OpenIssue;
- `active` — the archive did not take effect; stop and report the inconsistent state;
- `missing` — the link cannot be resolved; stop and route to `openissue-handoff`.

Then check `handoff.archived_pending`:

- `true` — every linked proposal is archived. The issue is ready for `openissue-handoff` completion confirmation. Do not run `openissue confirm` here.
- `false` — other linked proposals remain active, or the issue is closed. Keep the issue open and list the remaining proposals. The user must implement and archive them separately before completion.

## 6. Report and Handoff

On success, report:

```text
## Archive Complete

**Issue:** <issue-id> <title>
**Change:** <change-id>
**Schema:** <schema-name>
**Archived as:** <archivedAs>
**Archive path:** <path>
**Specs:** synced / no delta specs / explicitly skipped
**Tasks:** M/M complete
**Validation:** strict validation passed
**Warnings:** <warnings or none>

**Issue state:** open
**Completion:** <ready for openissue-handoff confirmation / other linked proposals remain active>
```

Then stop. Do not mark the issue complete, run `openissue confirm`, close the issue, or claim that archival equals requirement completion. If `archived_pending` is true, tell the user to use `openissue-handoff` and confirm completion only after they explicitly agree. If other proposals remain active, list them and leave the issue open.

### 6.1 On pause

Pause and report when:

- the issue is closed, blocked, missing, or ambiguous;
- the target change is not linked, not active, already archived, or missing;
- the interview is incomplete or unknown;
- the issue has drifted from the proposal and the user has not decided how to handle it;
- any artifact or task is incomplete;
- strict validation fails;
- the archive target already exists or the CLI rejects the archive;
- spec sync would be required but cannot be completed;
- the archive result is not visible through `openissue show`;
- the user interrupts.

Use this shape:

```text
## Archive Paused

**Issue:** <issue-id>
**Change:** <change-id>
**Progress:** M/M tasks complete
**Validation:** passed / failed / not run

### Reason
<concrete blocker or decision needed>

### Options
1. <safe next step>
2. <alternative>
3. Other approach
```

Do not manufacture a successful archive, hide a warning, skip validation, or manually move the change to make the state look archived.

## 7. Guardrails

- Use this skill instead of `openspec-archive-change` when the change is linked to an OpenIssue requirement.
- Do not archive before `openissue-apply` has completed and verified every required task.
- Do not archive while artifacts are incomplete or strict validation fails.
- Do not use `--no-validate`; do not hand-move `changeRoot`; do not rewrite archive metadata.
- Do not use `--skip-specs` merely to avoid a sync or validation failure. State any explicitly accepted exception.
- Do not create or modify proposal, specs, design, or tasks content. Planning changes belong to `openissue-grill-me`.
- Do not mark the interview complete; that belongs to `openissue-grill-me` and `openissue start <id> --complete <change-id>`.
- Do not run `openissue confirm`, close the issue, or claim completion. Completion confirmation belongs to `openissue-handoff`.
- Do not overwrite unrelated user changes or fabricate archive status.
- Read `context`, all relevant change artifacts, and project conventions; apply only compatible guidance.
- Keep the issue open and `archived_pending` as a separate signal until the user explicitly confirms completion.

## 8. Definition of Done

An `openissue-achieve` session is done only when:

- [ ] The issue and target active linked proposal are unambiguous.
- [ ] The issue is open and no unresolved blocker silently blocks archive.
- [ ] The interview is completed, or the manual-link exception was explicitly accepted by the user.
- [ ] Issue drift was reviewed and resolved or explicitly accepted.
- [ ] All required artifacts are `done` or `skipped`.
- [ ] Every task is complete and verified by `openissue-apply`.
- [ ] Strict OpenSpec validation passed.
- [ ] The archive command succeeded, spec sync status was reported, and the archive is visible through `openissue show`.
- [ ] `archived_pending` was checked; the issue remains open unless all linked proposals are archived.
- [ ] No completion confirmation or issue closure was performed by this skill.
- [ ] Warnings, skipped spec sync, and remaining active proposals are reported honestly.

**Final principle:** archive only fully verified work, let the OpenSpec CLI own spec sync and archive movement, and leave completion confirmation to `openissue-handoff` after every linked proposal is archived.
