Use the exact configured persona (`<ENSO:NEXT_PERSONA></ENSO:NEXT_PERSONA>`) & loop-signal (`<LOOPSIGNAL></LOOPSIGNAL>`) strings below.

## Persona's

- Persona's are configured in `enso.yaml`. 
- The **persona** loop signal is stated as: `<ENSO:NEXT_PERSONA>{PERSONA_FROM_enso.yaml}</ENSO:NEXT_PERSONA>`
- Before emitting the **breakRestart** signal `<LOOPSIGNAL>BREAK & RESTART</LOOPSIGNAL>`, you SHALL emit the appropriate **persona** loop signal

EXAMPLE

GIVEN this tasks.md file contents:
```markdown
## Implement functionality

- [x] Write code

```

WHEN the PERSONA working on all the tasks the `tasks.md` is finished: 
- you SHALL emit:
`<ENSO:NEXT_PERSONA>{REVIEWER-type}</ENSO:NEXT_PERSONA>` before emitting a `<LOOPSIGNAL>BREAK & RESTART</LOOPSIGNAL>`.

```example output
<ENSO:NEXT_PERSONA>{REVIEWER-type}</ENSO:NEXT_PERSONA>
<LOOPSIGNAL>BREAK & RESTART</LOOPSIGNAL>
```

REASONING => AGENTS.md prescribes the act of reviewing after implementation.

## Processing sections & tasks in **tasks.md**

Each `## section` (markdown heading level 2) in `tasks.md` is a section containing tasks.

- an open task (unchecked) is a Github Flavored Markdown `- [ ]`. 
- a closed task (checked) is a Github Flavored Markdown `- [x]` or  `- [X]`.
- When a task is done, you SHALL close it. You SHALL NOT close multiple tasks at once. Work task by task.
- You SHALL not mark tasks complete from multiple sections. Work on 1 section at a time.

## Active section continuation rule

When processing `tasks.md`, you SHALL determine the active section as follows:

1. Find the first `##` section that contains an unchecked task.
2. That section is the only active section.
3. Work only on the first unchecked task in that active section.
4. After completing and checking-off that task, re-read the same active section.
5. If another unchecked task remains in the same active section, continue immediately with that next task in the same assistant turn.
6. You SHALL NOT stop, summarize, hand off, emit a loop signal, or switch persona while unchecked tasks remain in the active section.

Stopping after completing only part of an active section is a protocol violation.

## Section completion boundary

Only when every task in the active `##` section is checked you SHALL stop work for that section.

At that point you SHALL emit:

`<ENSO:NEXT_PERSONA>{PERSONA_FROM_enso.yaml}</ENSO:NEXT_PERSONA>`
`<LOOPSIGNAL>BREAK & RESTART</LOOPSIGNAL>`

You SHALL NOT emit this section-boundary signal while unchecked tasks remain in the active section.

## Final response guard

Before producing any final response, you SHALL inspect the active `##` section in `tasks.md`.

- If unchecked tasks remain in the active section, you SHALL continue working. Do not produce a final summary.
- If the active section is complete and later sections still contain unchecked tasks, you SHALL emit the persona signal and break-restart signal.
- If all sections are complete, you SHALL emit:

`<LOOPSIGNAL>ALL WORK IS DONE</LOOPSIGNAL>`
