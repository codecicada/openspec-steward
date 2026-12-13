## ADDED Requirements

### Requirement: Opening loads the flow skill
Before entering its first step, `/start-change` SHALL load `openspec-change-flow`
with the Skill tool. While the flow is open, that skill's gates SHALL take
precedence over the confirmation prompts of generic OpenSpec skills.

#### Scenario: Fresh open
- **WHEN** `/start-change <description>` opens a fresh change
- **THEN** `openspec-change-flow` is loaded before explore is entered

#### Scenario: Generic skill asks for a yes
- **GIVEN** the flow is open
- **WHEN** `openspec-apply-change` asks to confirm before applying
- **THEN** the flow's gates decide, and apply proceeds without a user gate
