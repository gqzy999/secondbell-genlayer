import assert from "node:assert/strict";
import { lab } from "./studionet.mjs";
const { owner, delegate, read, tx, deploy } = lab("contract.py");
await deploy();
const key = owner.address + "/1";
let previous;
async function run(label, method, args, state, error, actor = owner) {
  previous = await tx(
    label,
    method,
    args,
    async () => {
      const current = await read("inspect_record", key);
      assert.equal(current.state, state);
      if (error) assert.deepEqual(current, previous);
      return current;
    },
    { actor, expectedError: error },
  );
}
await run(
  "open",
  "start",
  [1, "Winter Cup | Red: Cedar, Blue: Pine, Gold: Ash"],
  "OPENER",
);
const bout = (label, n, text, state, error, actor) =>
  run(label, "report", [key, n, text], state, error, actor);
const first = "Blue conceded the opening bout to Red. The ruling is final.";
await bout("outsider", 1, first, "OPENER", "OFFICIAL_ONLY", delegate);
await bout(
  "pending",
  1,
  "Red and Blue are tied. No winner has been declared.",
  "OPENER",
  "UNSETTLED",
);
await bout("opener", 1, first, "UPPER");
await bout("late", 1, first, "UPPER", "WRONG_BOUT");
await bout(
  "upper",
  2,
  "Red defeated Gold in the upper final. Result confirmed.",
  "LOWER",
);
await bout(
  "lower",
  3,
  "Blue beat Gold in the lower final. The result stands.",
  "FINAL",
);
await bout(
  "final",
  4,
  "Blue won the first grand final against Red by unanimous decision.",
  "RESET",
);
assert.equal(previous.champion, "");
await bout("replay", 5, first, "RESET", "REPLAY");
await bout(
  "decider",
  5,
  "In the deciding rematch Red defeated Blue. Final decision.",
  "CROWNED",
);
assert.equal(previous.champion, "Red");
await bout("closed", 6, first, "CROWNED", "CLOSED");
