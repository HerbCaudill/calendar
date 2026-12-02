import { describe, expect, it } from "vitest"
import { toSnoozedTasks } from "../toSnoozedTasks.ts"

describe("toSnoozedTasks", () => {
  it("reads standalone, project and repeating tasks from the tasks CLI's snoozed view", () => {
    const tasks = toSnoozedTasks({
      result: {
        items: [
          {
            kind: "task",
            id: "a",
            title: "Renew car insurance",
            hiddenUntil: "2026-12-04",
            project: null,
            recurrence: null,
          },
          {
            kind: "task",
            id: "b",
            title: "Pick tiles",
            hiddenUntil: null,
            project: { id: "p", title: "Bathroom", hiddenUntil: "2026-12-10" },
            recurrence: null,
          },
          {
            kind: "task",
            id: "c",
            title: "Water plants",
            hiddenUntil: "2026-12-05",
            project: null,
            recurrence: { every: "week" },
          },
          { kind: "project", id: "p", title: "Bathroom", hiddenUntil: "2026-12-10" },
        ],
      },
    })
    expect(tasks).toEqual([
      {
        id: "a",
        title: "Renew car insurance",
        day: "2026-12-04",
        url: "https://tasks.herbcaudill.com/task/a",
        movable: true,
      },
      {
        id: "b",
        title: "Pick tiles",
        day: "2026-12-10",
        url: "https://tasks.herbcaudill.com/task/b",
        movable: false,
      },
      {
        id: "c",
        title: "Water plants",
        day: "2026-12-05",
        url: "https://tasks.herbcaudill.com/task/c",
        movable: false,
      },
    ])
  })
})
