import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { abi } from "genlayer-js";
import { reader, rpc } from "../chain.js";
import { installTransport, leader } from "../transport.js";

installTransport();
async function verify(file, reset) {
  const log = JSON.parse(readFileSync(file));
  const source = readFileSync("contract.py");
  assert.equal(
    log.sourceSha256,
    createHash("sha256").update(source).digest("hex"),
  );
  assert.equal(log.chainId, 61999);
  assert.equal(log.rpc, rpc);
  assert.equal(Number(await reader.getChainId()), 61999);
  assert.deepEqual(
    Buffer.from(await reader.getContractCode(log.address)),
    source,
  );
  const key = log.owner + "/1";
  const seen = new Set();
  assert.notEqual(log.owner, log.delegate);
  let previous;
  for (const [name, step] of Object.entries(log.steps)) {
    assert(step.verified && !seen.has(step.hash), name);
    seen.add(step.hash);
    const receipt = await reader.getTransaction({ hash: step.hash });
    assert.equal(receipt.hash.toLowerCase(), step.hash);
    assert.equal(receipt.statusName, "FINALIZED");
    assert.equal(receipt.result_name, "MAJORITY_AGREE");
    assert.equal(step.status, receipt.statusName);
    assert.equal(step.consensus, receipt.result_name);
    assert.equal(receipt.from_address.toLowerCase(), step.sender);
    assert.equal(step.sender, name === "outsider" ? log.delegate : log.owner);
    const result = leader(receipt);
    assert.equal(step.execution, result.execution_result);
    if (name === "deployment") {
      assert.equal(
        receipt.data.contract_address.toLowerCase(),
        log.address.toLowerCase(),
      );
      assert.equal(step.execution, "SUCCESS");
    } else {
      assert.equal(receipt.to_address.toLowerCase(), log.address.toLowerCase());
      const call = abi.calldata.decode(
        Buffer.from(receipt.data.calldata.base64, "base64"),
      );
      assert.equal(call.get(""), step.method);
      assert.deepEqual(
        call.get("args"),
        step.args.map((x) => (typeof x === "number" ? BigInt(x) : x)),
      );
      if (step.error) {
        assert.equal(step.execution, "ERROR");
        assert.equal(
          result.result.payload?.readable ?? result.result.payload,
          step.error,
        );
        assert.deepEqual(step.readback, previous);
      } else assert.equal(step.execution, "SUCCESS");
      previous = step.readback;
    }
    console.log(
      name,
      receipt.statusName,
      receipt.result_name,
      step.execution,
      step.error || "",
      step.hash,
    );
  }
  const text = await reader.readContract({
    address: log.address,
    functionName: "inspect_record",
    args: [key],
    transactionHashVariant: "latest-final",
  });
  assert.deepEqual(JSON.parse(text), previous);
  const steps = log.steps;
  assert.equal(log.address, "0x9f374dd1202752241c79886C785AB28E4B2CEdA3");
  assert.equal(previous.state, "CROWNED");
  assert.equal(previous.champion, "Red");
  if (!reset) {
    assert.deepEqual(previous.losses, { Red: 0, Blue: 2, Gold: 2 });
    assert.deepEqual(
      previous.history.map((row) => row.winner),
      ["Red", "Red", "Blue", "Red"],
    );
    return;
  }
  assert(steps.deployment.verified);
  assert.equal(steps.outsider.error, "OFFICIAL_ONLY");
  assert.equal(steps.pending.error, "UNSETTLED");
  assert.equal(steps.late.error, "WRONG_BOUT");
  assert.equal(steps.replay.error, "REPLAY");
  assert.equal(steps.closed.error, "CLOSED");
  assert.equal(steps.final.readback.state, "RESET");
  assert.equal(steps.final.readback.champion, "");
  assert.equal(previous.state, "CROWNED");
  assert.equal(previous.champion, "Red");
  assert.deepEqual(previous.losses, { Red: 1, Blue: 2, Gold: 2 });
  assert.deepEqual(
    previous.history.map((row) => row.winner),
    ["Red", "Red", "Blue", "Blue", "Red"],
  );
  console.log("Source and latest-final bracket verified", log.address);
}
await verify("evidence/run.json", true);
await verify("evidence/straight.json", false);
console.log("Straight verified");
