# Robot Energy Survival Path — Dynamic Programming vs Brute Force

An interactive visualizer that shows how **Dynamic Programming** collapses an exponential **Brute Force** search into a clean `O(N × M)` solution, using the classic *minimum starting energy* grid problem.

Built for a Design & Analysis of Algorithms (DAA) course presentation.

---

## The problem

A robot starts at the **top-left** of a grid and must reach the **bottom-right**, moving only **right** or **down**. Each cell adds or drains energy. The robot's energy must **never drop below 1**, or it dies.

> **Question:** what is the *minimum starting energy* that guarantees the robot survives the journey?

---

## What it demonstrates

| | Brute Force | Dynamic Programming |
|---|---|---|
| Method | Enumerate every right/down path, build the full recursion tree | Fill a table bottom-up using the recurrence below |
| Complexity | exponential — `C(N+M, N)` paths | `O(N × M)` |
| Visualized as | live recursion tree, every path logged | animated table fill + reconstructed optimal route(s) |

**The DP recurrence** (computed bottom-up, right to left):

```
need(r, c) = max(1, need(next) − grid[r][c])
answer     = need(0, 0)
```

The app runs both algorithms and includes a **parity audit** that asserts the DP answer equals the brute-force answer — if they ever disagree, it flags the mismatch.

---

## Features

- Adjustable grid size (3×3 up to 15×15) and animation speed
- **Edit mode** — click any cell to set its energy value
- Brute-force recursion tree with every path and its required energy
- Animated DP table fill, then the robot walks the optimal route
- Side-by-side complexity blow-up chart (paths vs cells as the grid grows)

---

## Run it

It's a static site — just open the page, no server or build step required:

```
public/index.html
```

`server.js` (Express) is optional, only for serving the page over HTTP.

---

## Layout

```
public/
  index.html     the visualizer
  script.js      brute-force + DP logic, animation, recursion tree
  styles.css     styling
  presentation.html
server.js         optional static server
```

---

## Tech stack

Vanilla JavaScript · HTML · CSS · (optional Node/Express for serving)
