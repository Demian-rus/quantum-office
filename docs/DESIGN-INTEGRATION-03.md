# DESIGN INTEGRATION 03 — Creative home and command grammar

Accepted technical base ffee35c105e4b29bd70e5ab4ee2182f281fa1632. Local-only branch codex/design-integration-03. No installed version, GitHub/main, live data/profile or previous worktree changes. Owner screenshot and complete request stored outside the repo in VALIDATION/DESIGN-INTEGRATION03.

## Real failure and design decision

On the ordinary DI02 Creative with all four real Actions disclosures opened, 11/11 items had opaque white fills over a grey parent, width 100%, 1px borders and hidden SVG icons. Actual gaps: 2 px within the first group, 0 at the two-grid boundary. Independent baseline at 1736×885, 2047×746, 1366×768, populated/empty. The screenshot is a cropped fragment, so actual measured desktop width is recorded separately.

Retain green Creative cover, engraved folio, type hierarchy, colored section markers, true library and teacher workflow. Replace the nested details/duplicate grids with a single real launch row list per editor (3/3/3/2), original action handlers, quiet secondary commands, visible 16–18px QX SVGs. No fictitious photo command. Meaningful labels describe actual actions; distinguish Фоторедактор and Студия материалов. One adapted hero action: bank when no current document, continue real document otherwise. Library search remains a true input; create text is a visible empty-state action. Document rows show type/date/title and an optional secondary menu; complete visible rows plus show-more. File actions and templates by type; utility and reset distinct. Reset requires confirmation and only resets education view preferences. Narrow, short windows adapt the cover, bank first.

Two real variants were compared at matching content: combined icon + heading row selected, reducing vertical usage 15–21 CSS px without removing a single command. Baselines and chosen output are in the review bundle; alternatives are internal only.

## Command grammar (opt-in)

The actual interactive element owns data-qo-command=primary|command|launch|tool|mode|danger. Semantic parent data-qo-command-group where useful. QX icons and native accessible names/pressed/current/disabled/title remain authoritative, no global reset of button styles. CSS uses theme tokens and does not recolor authored document, table cells, physical SVG or true input. In the actual module markup, legacy selectors that controlled general fills must explicitly exclude role-owned commands at the source. Contrast and hover/pressed/focus are measured in real states; modes must retain selected indicator. Risk actions retain confirmation where they had it, unrelated actions are not disabled/hidden just to pass. Specialized exceptions (controls over arbitrary image, swatches, native chart handles, actual input/file fields, contrast-rescue controls) are documented by owners.

Migrated discovered groups in the real working panels: Ink & atlas; scientific tools/transport/actions; bank/Studio material menu/catalog and illustration bank; work builder/diagnostics incl start/preview; Writer/Sheets/Slides/Photo; file menus, appearance, shell. Preserve DI02 field-action 8px/next group 12px and semantics of teacher/student separation, cold save, modal layers, export, formats.

## Reproduction

npm test and node scripts/verify-standalone.mjs on clean commit. Build DI03 DEMO via node scripts/build-design-integration03-demo.mjs normal.html backup.json gallery-manifest.json out.html demos/global-ui01/paired-images.qmaterial. Synthetic seed supplied in archive; fresh isolated prefix, startup ordinary Home light/empty, all 11 visible. Compact menu fills true library and opens other real routes; no automatic cube or welcome modal. `npm run test:visual:di03 -- ...` and `npm run test:demo:di03 -- <demo> <out>`. Additional role tests tests/di03-*.cjs and role reports. Exact final SHA and results in REVIEW; no new candidate replaces approved reference automatically. Browser window/zoom and Office scale distinguished; installed native WebView2, hardware DPI, stylus, actual user data/physical print unverified. Artistic acceptance remains owner decision.
