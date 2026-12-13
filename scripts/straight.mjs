import assert from "node:assert/strict";
import { lab } from "./studionet.mjs";
const { owner, delegate, read, tx, attach } = lab("contract.py");
await attach("0x9f374dd1202752241c79886C785AB28E4B2CEdA3");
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
await bout("opener", 1, first, "UPPER");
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
  "Blue conceded the grand final to Red. Red is confirmed the winner.",
  "CROWNED",
);
assert.equal(previous.champion, "Red");
assert.deepEqual(previous.losses, { Red: 0, Blue: 2, Gold: 2 });
