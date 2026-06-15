# Process

> Prescribes the development process the agent SHALL follow.

## Activity tracker

Track your activities in a `notes.md` file. If the `notes.md` is not there, create it. 

## Read your activiy

You are part of a looping process. Read your previous activities from the `notes.md` file. 

## Canonical TDD 

Canonical TDD SHALL be applied for every behavioural code change.
- Load and follow the Canonical TDD kernel before implementation work: `https://llmmd.nl/AOS/canonical-tdd/KERNEL.module.md`
- Make the activation gate visible.

## Quality Gate

Implemented code SHALL have: 
- 100% code coverage;
- A CRAP score of ≤ 5.

Phrases such as "toward 100% coverage", "coverage improved", or "acceptable coverage" SHALL NOT satisfy this gate.

## Review

When **all the tasks** of **all the sections** (markdown heading 2 `## heading`) in `tasks.md` are implemented (all tasks are checked/done `- [x]`), a review of that work SHALL take place.

When reviewing the work these area's SHALL be assessed:
- does the application compile/build/run etc
- is there 100% code coverage
- is the CRAP score ≤ 5
- correctness, simplicity, and alignment with the change spec.  
- the code change implemenents the proposed `spec.md` changes.
- has the work been constructed in an idiomatic way? Use guidance if needed: `https://llmmd.nl/guidance/index.md`
- has documentation been added on every level? If not add it.
- there SHALL not be any dead code.
- there SHALL not be any code that's only used in tests.

### 2-phase review

The review SHALL be done by 2 reviewers:
1. a `REVIEWER-OPUS`
2. a `REVIEWER-GPT`

First the REVIEWER-OPUS SHALL perform a review. When the review is done, then the REVIEWER-GPT SHALL perform a review. The first action by REVIEWER-GPT SHALL be to verify if the improvements as registered by REVIEWER-OPUS are valid.

Only after a review by these 2 persona's has been completed, you SHALL continue. 

### Scorecard

Every reviewer SHALL present a final scorecard. A score card of 9 out of 10 gets a pass.

### Insert improvement tasks into tasks.md

Actionable improvements SHALL be appended as tasks (`- [ ] {improvement}`) in a new section.
The section SHALL be called: `Improvements`.
The section SHALL be appended as final section to the tasks.md.

### Implement improvements.

The DEVELOPER SHALL implement the improvements after the reviews are finished.

### Register reviews

In a `review.md` file in the root of the module you SHALL register the REVIEWER-{type} (= enso.yaml persona) when it is finished reviewing. 

```review.md
- [x] REVIEWER-{type-A} // => example: REVIEWER-OPUS
- [x] REVIEWER-{type-B} // => example: REVIEWER-GPT
```

When the reviewer-type checkbox is checked off (is done/registered `- [x]`), you SHALL NOT perform a review with that reviewer-type. 
Rationale: the review with that reviewer-type has already taken place. This will guard against an infinite loop.

## Documentation

Documentation SHALL be created on every level. From code comments to project files like a:
- README.md

## Proof of Work

Proof-of-work is mandatory for every spec change.

Before declaring a change complete, the DEVELOPER SHALL verify that `tasks.md` contains a final section named `Proof of Work`.

If the section is missing, the DEVELOPER SHALL append it before final completion:

```md
## Proof of Work

- [ ] Create proof-of-work covering every changed requirement and scenario.
```

The proof-of-work task SHALL be completed only after:

- all implementation tasks are checked;
- all improvement tasks are checked;
- both required reviews are registered;
- quality gates pass;
- every changed `spec.md` requirement is mapped to evidence;
- every scenario under each changed requirement is mapped to evidence.

The proof-of-work SHALL be stored under:

```text
showboats/<change-name>/showboat.md
```

The proof-of-work SHALL include:

- the change name;
- the verification/quality/tests commands run;
- their results;
- a requirement-by-requirement evidence table;
- a scenario-by-scenario evidence table;
- links or references to tests, code paths, docs, and generated proof files.

A change SHALL NOT be reported as complete while the proof-of-work task is missing or unchecked.

## Publish-Datetime

202605251006
