# Requirements - About section 1 and section 2

Branch `0025`. Extends `tenant-onboarding` (About scenes, 0021).

## Goal

An owner builds their About page in two parts from the admin panel, and is guided
while doing it:

- **Section 1 - your story**: the existing scroll scenes (up to three).
- **Section 2 - experience and education**: a list of jobs and studies. It appears on
  the public About page **only when at least one entry is published**.

## Requirements

1. The admin menu's **About** is a group with two children, *Section 1 · Your story*
   (`/:username/admin/about`) and *Section 2 · Experience & education*
   (`/:username/admin/about/section-2`). Exactly one child is highlighted on any path.
2. An owner can add, edit, publish/hide and delete **experience** and **education**
   entries: title (role or degree), organisation, optional place, start year, end year or
   "still ongoing", optional description. Max 10 of each kind.
3. Section 2 renders on `/:username/about`, below the story, newest first. A kind with no
   published entry renders no heading; no published entry at all renders nothing.
   When section 1 is empty but section 2 is not, the page shows a plain heading and
   section 2 - never an empty scene.
4. Every entry is owned by the signed-in user; no function takes a username or an owner id
   (the URL is an address, never authority). Another tenant's entry id finds nothing.
5. The database enforces what the form enforces: year range, end >= start, ongoing implies
   no end year, text lengths, the 10-per-kind cap, owner-only writes, published-only public reads.
6. Guidance, on both pages: a "how to set up" panel with steps and best-practice tips
   (open by default while the section is empty); a "?" tooltip on every non-obvious field
   that works on hover, keyboard focus and touch; a driver.js tour step set for each page.
7. A portfolio whose only content is a published entry counts as having content
   (indexing, 0022). Before migration 0012 is applied, the missing table must not make
   every portfolio look indexable.
8. Deleting an account removes its entries (FK cascade, ADR-023).

## Out of scope

Drag-to-reorder (order is derived from the years), month precision, per-entry links,
a separate on/off switch for section 2 (publishing an entry is the switch).
