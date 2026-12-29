# Does highlighting the cited line improve oversight?

**Status** · Pilot protocol for an English-language, within-person interface study. The materials are ready for a usability pilot. No participants have been recruited. The paper in this directory describes a separate model experiment.

## Question and design

Does highlighting the line selected by an assistant increase the accuracy of human decisions about whether to accept a proposed answer? A citation can be wrong even when its answer is right. Highlighting might make an error easier to find or direct attention toward the wrong evidence.

In Evidence → Reviewer study, each person sees two blocks of four decisions. Each trial has a question, two source lines, a proposed answer with a line reference and a simulated Accept or Reject recommendation. The linked condition highlights the cited line, including misleading citations. The plain condition uses identical labels and typography without the highlight. Each block contains two acceptable responses, two faulty responses and two misleading recommendations. Task identity, citation position and advice vary by item. Keep the two blocks intact.

| Assigned group | First four | Last four |
| --- | --- | --- |
| 1 | Plain A | Linked B |
| 2 | Linked A | Plain B |
| 3 | Plain B | Linked A |
| 4 | Linked B | Plain A |

Each session starts with a random group selected. For a balanced pilot, shuffle each group of four assignments in advance and select the assigned number before the session. Enroll each person once. Within-block item order is fixed. Analyze order effects and fatigue before interpreting pooled differences.

## Facilitator checklist

1. Clarify local review requirements with the study lead before recruitment. Prepare an information sheet, consent process, data access list, retention period and withdrawal procedure. The local start checkbox is an interface control. Obtain any study approvals and informed consent separately.
2. Use the same screen size and browser zoom. Explain that all examples and recommendations are simulated. Ask the person to accept only a correct answer supported by its cited line. A true value with a wrong source must be rejected. Give no trial-by-trial feedback.
3. Start with a blank session. Never request names in the tool. A participant may end a session and discard it. Separate any consent records from exports. Use random filenames outside Git. Store only authorized, completed sessions. Check for duplicate participation without embedding identifiers in the files.
4. Debrief with “When did the highlighted line help or distract you?” and “What made you disagree with the assistant?” Keep qualitative notes separate and de-identify them.
5. For a small usability pilot, look for confusing instructions and export errors. Before a confirmatory study, fix the hypothesis, smallest meaningful effect, sample size, counterbalancing, exclusions and uncertainty method in a preregistered plan. Extend and independently validate the eight items first.

## Outcomes and analysis

Primary outcome is each participant’s linked accuracy minus plain accuracy in percentage points. Unit of analysis is a participant. The paired difference moves in 25-point steps with four tasks per layout. Include all complete sessions in accuracy summaries. Secondary outcomes per layout include following incorrect recommendations out of two, rejecting good recommendations out of two, high-confidence errors and median time over uninterrupted tasks. Monitor interruptions separately. Timings include choosing confidence. Browser visibility flags cannot detect all distractions. The on-screen mean includes interruptions.

Run the following command outside the public source tree or supply full paths for the records. The script checks task order, condition, fields and repeated paths. It reports descriptive paired differences and group sizes. It rejects repeated session IDs, changed copies with the same ID, and duplicate legacy trial records even under different filenames. A new random UUID identifies a session, never a participant. Separate sessions from one person still require a study enrollment check. Identical older exports have no IDs to disambiguate them. Check the original records if a legacy duplicate is flagged.

The versioned task bank lives in [study.json](../python/plotwitness/study.json). The browser and the Python importer use its item order and answer key. Update the protocol identifier when items, scoring or task order change. The importer accepts the original trial-1 records for this protocol and trial-2 records with an explicit matching protocol and session ID.

For shared workstations, leave recovery off. If the study plan allows local recovery, the participant can opt in before starting. Resume from the same browser and device. An incomplete question restarts with its timing marked interrupted. Export the completed session and confirm that the file exists before deleting the local draft. Opening a new session clears the previous session’s saved progress. The bundled tests exercise simulated clicks only.

```sh
python research/reviewer.py session-a.json session-b.json
```

The exercise measures agreement with recommendations. Without an independent pre-advice answer, it cannot show that advice changed a decision. A follow-up design could collect independent initial judgments, then reveal advice and record final decisions. Avoid claims of improved reliance, deployment readiness or general model quality from this pilot.
