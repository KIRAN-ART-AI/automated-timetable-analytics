# Timetable Analytics — Automated Course Timetabling

An interactive web application and data visualization dashboard powered by a live constraint-based backtracking timetable scheduler. It generates weekly academic timetables, detects faculty/room/section clashes in real time, explicitly reports unplaceable classes, and visualizes scheduling performance with interactive charts.

**Live Application:** https://timetableanalytics9255.ai.studio

> Note: If you publish to a custom or updated public URL, replace the link above with your latest published URL.

## Project Information

| Field | Details |
| :--- | :--- |
| **Team Member** | Mr. Kiran Teja Maganti (`23ME1A0542`) |
| **Mentor** | Ms. P. Anusha, Assistant Professor |
| **Department** | Computer Science and Engineering |
| **Institution** | Ramachandra College of Engineering (Autonomous) |

## Overview

Preparing academic timetables manually on paper or spreadsheets is slow and prone to double-booked faculty, rooms, and sections. This application brings departmental data management, constraint-based scheduling, clash validation, and chart-based performance analysis into a single browser-based workspace.

## Features

1. **Overview Charts**
   - KPI summary covering completeness percentage, solver generation time (`ms`), clash count, and mean room utilization.
   - Dual-axis chart comparing measured backtracking runtime against estimated manual spreadsheet preparation time across 1–6 sections.
   - Schedule composition donut chart breaking down lecture periods, lab periods, unplaced periods, and detected clashes.
   - Stacked faculty workload chart comparing assigned lecture and lab periods against weekly capacity limits.
   - Backtracking solver execution trace plotting assigned classes and cumulative backtracks across solver steps.
   - Horizontal room/lab utilization bar chart, daily period load chart, and section fulfillment progress bars.

2. **Interactive Timetable Matrix**
   - Switch between **Class-wise** (section), **Faculty-wise**, and **Room-wise** weekly schedules.
   - **Faculty Absence & Auto-Substitution:** Mark any faculty member absent for a single day or the entire week to automatically replace their periods with another available subject for that section (or a free department cover) while preventing clashes and balancing workloads.
   - Click any scheduled cell to manually move it to a different day, period, or room and immediately re-run clash validation.
   - Built-in **Inject Clash Test** / **Auto-Resolve Clashes** action to verify clash detection behavior.
   - Dedicated validation panels highlighting active clashes, automatic substitutions, and any partially unplaced subjects with reasons.
   - Print-ready timetable layout.

3. **Occupancy Heatmap**
   - Interactive Day × Period density matrix showing concurrent room usage across all working days.
   - Filterable by **All Rooms**, **Lecture Halls**, or **Labs Only**.
   - Slot details inspector displaying the exact sections, subjects, faculty, and rooms active in any hovered or selected slot.
   - Period-of-day aggregate load bar chart.

4. **Central Data Management**
   - Full add/remove controls for **Subjects**, **Faculty**, **Rooms & Labs**, and **Sections**.
   - Configurable **Working Days** (3–6 days) and **Periods per Day** (3–8 periods).
   - Automatic `localStorage` persistence with a one-click reset to the default CSE sample dataset.

5. **Benchmarks & Literature References**
   - Multi-scale benchmark charts measuring constraint checks and backtracks from 1 to 6 sections.
   - Dynamic **Update Resilience (Ease of Update)** matrix simulating room closure, lab unavailability, faculty replacement, and reduced daily periods.
   - Literature survey comparison table referencing all six papers from the project review presentation.

6. **CSV Export**
   - Download the complete generated timetable ordered by day, period, and section as a `.csv` file.

## Hard Constraints Enforced

The validator in `src/engine/scheduler.ts` verifies that:

1. No faculty member teaches two classes in the same period.
2. No classroom or laboratory hosts two classes in the same period.
3. No section attends two subjects in the same period.
4. Each subject receives its required number of periods per week (any unplaceable period is reported explicitly rather than silently dropped).

## Scheduling Algorithm Flow

```text
01. Load Data      → Load faculty, subjects, sections, rooms, and grid configuration
02. Order Tasks    → Prioritize most-constrained classes first (labs, high-demand faculty)
03. Try Slot/Room  → Check fast occupancy sets for faculty, section, and room availability
04. Backtrack      → Undo conflicting assignments and explore alternative slots when blocked
05. Validate/Chart → Run clash detection, report unplaced classes, and compute visual metrics
```

## Project Structure

```text
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── App.tsx                       # App shell, navigation, state & localStorage persistence
    ├── index.css                     # Tailwind CSS theme tokens, typography & print styles
    ├── main.tsx                      # React root entry point
    ├── components/
    │   ├── Sidebar.tsx               # Navigation sidebar & mobile drawer
    │   ├── OverviewCharts.tsx        # KPIs & six interactive Recharts visualizations
    │   ├── TimetableView.tsx         # Class/faculty/room grid, clash panel & slot editor
    │   ├── UtilizationHeatmap.tsx    # Day × Period occupancy matrix & period load chart
    │   ├── DataManager.tsx           # CRUD editor for subjects, faculty, rooms, sections & grid
    │   └── BenchmarkAndRefs.tsx      # Scale benchmarks, update resilience & literature survey
    ├── data/
    │   └── defaultDataset.ts         # CSE sample dataset & six PDF literature references
    ├── engine/
    │   └── scheduler.ts              # Backtracking solver, clash detector & benchmark runner
    ├── types/
    │   └── timetable.ts              # TypeScript interfaces
    └── utils/
        └── exportCsv.ts              # CSV export helper
```

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite
- **Styling:** Tailwind CSS v4
- **Data Visualization:** Recharts
- **Icons:** Lucide React

## Local Development

```bash
# Install dependencies
npm install

# Start the development server
npm run dev

# Type-check
npm run lint

# Build for production
npm run build
```

## References

1. M. C. Chen, S. N. Sze, S. L. Goh, N. R. Sabar, and G. Kendall, "A survey of university course timetabling problem: Perspectives, trends and opportunities," *IEEE Access*, vol. 9, pp. 106515–106529, 2021. *(Base paper)*
2. J. S. Tan, S. L. Goh, G. Kendall, and N. R. Sabar, "A survey of the state-of-the-art of optimisation methodologies in school timetabling problems," *Expert Syst. Appl.*, vol. 165, Art. no. 113943, 2021.
3. T. Thepphakorn and P. Pongcharoen, "Performance improvement strategies on cuckoo search algorithms for solving the university course timetabling problem," *Expert Syst. Appl.*, vol. 161, Art. no. 113732, 2020.
4. J.-P. Boufflet, T. Arbaoui, and A. Moukrim, "The student scheduling problem at Université de Technologie de Compiègne," *Expert Syst. Appl.*, vol. 175, Art. no. 114735, 2021.
5. S. Ceschia, L. Di Gaspero, and A. Schaerf, "Educational timetabling: Problems, benchmarks, and state-of-the-art results," *Eur. J. Oper. Res.*, vol. 308, no. 1, pp. 1–18, 2023.
6. M. Davison, A. Kheiri, and K. G. Zografos, "Modelling and solving the university course timetabling problem with hybrid teaching considerations," *J. Sched.*, vol. 28, no. 2, pp. 195–215, 2025.
