# arrange

Version stamp: 2.0.0 (2026-12-22)

Pure functions that return a new list: nothing is changed in place, which is what makes undo and redo in `main.ts` a matter of keeping old arrays.

| Function | What it does |
|---|---|
| `moveItem(list, from, to)` | Moves one item and shifts the rest (v1 swapped two items by mistake) |
| `sortItems(list, key, descending)` | Name (natural order: "2" before "10"), date or size |
| `rotateItem(item, clockwise)` | Quarter turn |
| `removeItem` / `insertAt` | Remove and put back, used by the Undo button in the toast |

Tests: `arrange.test.ts`.
