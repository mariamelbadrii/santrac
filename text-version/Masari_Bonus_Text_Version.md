---
title: "Masari – Bonus Activity: Alternative Text Version of the Prototype"
subtitle: "MOIS 4970 Product Management · Mariam Elbadri (900237950) and Lina El Hamalawy (900231390) · Instructor: Dr. Eman AlAyyat"
---

# 1. What we submit

**Alternative text version (website):** https://claude.ai/artifact/WTEaQuiP3L24dgXbAbFgHh

**Original Figma prototype:** https://www.figma.com/proto/yTAlkuSa9bXnmYkl2RowUn/Masari-%E2%80%93-Phase-3?node-id=1-2&starting-point-node-id=1%3A2

The text version is the same Masari prototype as in Phase III (17 Figma frames), written as one accessible web page instead of pictures of a phone. It keeps the same words, order, buttons and sample data, and every main button works: sign-up with validation, parent approval, Compass questions, context profile, loading, results, Reality Check, Requirements checker, Talk to a Student with booking, My Plan with move up, edit, share and undo, and Help.

# 2. Tool used

We used an AI agent (Claude Code). It read the text and layer names of every frame in our Figma file and our Phases I to III report, then wrote the page in plain HTML, CSS and JavaScript. We checked the result with an automatic accessibility test (axe-core 4.10, WCAG 2.0, 2.1 and 2.2 A and AA rules plus best practices) on every screen, in light and dark mode, and by walking through all tasks in a browser.

| Check | Result |
|---|---|
| axe-core violations (all screens, both colour modes) | 0 after one fix (mentor cards skipped from h1 to h3; now h2) |
| JavaScript errors during the full walkthrough | 0 |
| Reflow at 320 px width | No horizontal scrolling |
| First key press (Tab) | "Skip to main content" |

# 3. Accessibility features

- One h1 per screen, h2 for sections, h3 for cards; header, main navigation and main landmarks; a skip link.
- When the screen changes, focus moves to the new heading and the page title changes, so a screen reader announces the new screen.
- Every field has a visible label; hints and errors are linked to the field; an error list gets focus and links to each field.
- Radio buttons and checkboxes are grouped with their question; tabs use arrow keys; dialogs close with Escape and return focus.
- Fit (Strong, Good, Possible) and requirement statuses (Met, Close, Not met) are written in words, never colour alone.
- Masari design-system colours meet WCAG AA contrast in light and dark mode; targets are at least 44 px tall.
- A built-in **"Read this screen aloud"** button speaks the screen with the browser's own voice, for people without a screen reader. It reads headings, text, buttons, links and form fields with their state (for example "Thanaweya Amma, radio button, selected, 1 of 4"), highlights each item as it reads, and has Pause, Resume, Stop (or Escape), speed and voice choices, and an option to read every new screen, dialog and message automatically.
- Short messages are announced by a status region; the "Plan shared with Mom" message stays until dismissed and has Undo.

# 4. Evaluation by Omaima

The site has a **Task sheet for the evaluator** (link at the top of every screen). It gives Omaima 9 tasks, each with numbered steps and the expected result. For each task she records the result (completed without help, completed with difficulty, not completed), the steps she actually followed and any problems. She also rates ease of use and accessibility from 1 to 5 and names the tools she used (for example NVDA or VoiceOver). "Create my report" turns her answers into text she can copy and send back.

| # | Task | Expected result |
|---|---|---|
| 1 | Create an account and ask a parent to approve | Compass question 12 of 25 opens |
| 2 | Fix a mistake in the sign-up form (9-digit mobile number) | Error list gets focus and links to the field |
| 3 | Answer a Compass question | Question 13 of 25; progress 48% to 52% |
| 4 | Finish the Compass and see results | Top 3 majors; Computer Science is a Strong fit |
| 5 | Find what you study in Year 3 of Computer Science | Algorithms, Operating Systems, AI |
| 6 | Check Cairo University's score requirement from Home | Close: last year 96.5%, expected 95% |
| 7 | Book a 20-minute chat with Salma Hassan | Booking confirmed, Sat 12 Dec, 5:00 to 5:20 pm |
| 8 | Make Nursing Plan A, share with Mom, then undo | Nursing is Plan A; shared; sharing undone |
| 9 | Find out who can see your answers in Help | Only you can see your answers |

# 5. Limits

All names, scores, mentors and prices are sample data; no message is sent and no payment is taken. The Arabic version is planned but not written. The Compass has 3 sample questions (12 to 14 of 25). The mentor chat is not built, as in the Figma prototype.
