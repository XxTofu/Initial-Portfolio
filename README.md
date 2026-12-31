# Ray's Portfolio

Personal developer portfolio built with vanilla HTML, CSS, and JavaScript, integrating live data from the GitHub REST API and a custom dark-themed layout.

## Features

- **Profile README Section:** Loads and renders the `README.md` from the GitHub profile repository inside a dedicated card, with `localStorage` caching (30-minute TTL) to reduce rate-limit hits.
- **Activity Graph:** Displays the GitHub contribution chart alongside a repository language breakdown bar.
- **Projects Grid:** Lists non-fork repositories (with an exclusion list for hidden/profile repos) as cards.
- **Skills & OS Showcase:** SVG icons for languages (`Python`, `C#`, `HTML`, `JavaScript`, `CSS`) and operating systems (`NixOS`, `Debian`).
- **Responsive Layout:** Adapts contacts and sections for smaller viewports.

## Tech Stack

- HTML5
- CSS3 (custom gradients, flexbox, cards, media queries)
- Vanilla JavaScript (`fetch`, `localStorage`, DOM helpers)
- GitHub REST API

## Project Structure

```text
.
├── index.html      # Page structure and sections
├── style.css       # Theme, cards, layout, and responsive rules
├── script.js       # GitHub API fetching, caching, and DOM rendering
└── images/         # Tech/OS icons and assets
