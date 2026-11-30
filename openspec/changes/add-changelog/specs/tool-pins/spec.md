## ADDED Requirements

### Requirement: Installing a pinned tool leaves the tree clean
The repository SHALL ignore `node_modules/`, so installing a pinned tool into
the checkout, as `docs/maintaining.md` does, leaves `git status --porcelain`
empty.

#### Scenario: Install leaves the tree clean
- **GIVEN** a clean checkout
- **WHEN** `npm install --no-save` installs the pinned OpenSpec CLI into it
- **THEN** `git status --porcelain` prints nothing
