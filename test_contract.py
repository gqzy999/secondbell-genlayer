"""Local harness. No network or transaction claims."""
import json
import sys
import unittest
from types import SimpleNamespace as NS, ModuleType

sdk = ModuleType("genlayer")
sdk.u32 = int
sdk.TreeMap = dict


class Return:
    def __init__(self, value):
        self.calldata = value


def consensus(propose, validate):
    value = propose()
    if not validate(Return(value)):
        raise ValueError("DISAGREE")
    return value


sdk.gl = gl = NS(Contract=object, public=NS(write=lambda f:f, view=lambda f:f),
                 message=NS(sender_address="owner"),
                 nondet=NS(web=NS()), vm=NS(UserError=ValueError, Return=Return,
                                             run_nondet_unsafe=consensus))
sys.modules["genlayer"] = sdk
import contract as c


class Tournament(unittest.TestCase):
    def setUp(self):
        gl.message.sender_address = "owner"
        self.b = c.SecondBell()
        self.b.start(1, "Cup")
        self.key = "owner/1"

    def play(self, n, text, *results):
        outputs = iter(results*2)
        gl.nondet.exec_prompt = lambda _: next(outputs)
        self.b.report(self.key, n, text)

    def test_all_paths(self):
        finals = []
        def walk(history):
            record = c.standings(history)
            counts = {s:0 for s in c.SEEDS}
            for row in history:
                counts[row["loser"]] += 1
            self.assertEqual(record["losses"], counts)
            self.assertLessEqual(max(counts.values()), 2)
            if record["champion"]:
                self.assertEqual([s for s in c.SEEDS if counts[s]<2], [record["champion"]])
                self.assertFalse(record["pair"])
                finals.append(len(history))
                return
            a,b = record["pair"]
            self.assertNotEqual(a,b)
            for x,y in [(a,b),(b,a)]:
                self.assertLess(counts[y], 2)
                walk(history + [dict(winner=x, loser=y)])
        walk([])
        self.assertEqual(sorted(finals), [4]*8 + [5]*16)

    def test_reset_replay(self):
        self.play(1, "Red beats Blue.", "Red")
        self.play(2, "Red beats Gold.", "Red")
        self.play(3, "Blue beats Gold.", "Blue")
        self.play(4, "Blue beats Red.", "Blue")
        before = self.b.inspect_record(self.key)
        self.assertEqual(json.loads(before)["state"], "RESET")
        with self.assertRaisesRegex(ValueError, "REPLAY"):
            self.play(5, "Red beats Blue!", "Red")
        self.assertEqual(before, self.b.inspect_record(self.key))
        self.play(5, "Red wins against Blue.", "Red")
        with self.assertRaisesRegex(ValueError, "CLOSED"):
            self.play(6, "Blue beat Red.", "Blue")

    def test_ambiguity(self):
        before = self.b.inspect_record(self.key)
        for results in [("HOLD",), ("Gold",), ("Red", "Blue")]:
            with self.assertRaisesRegex(ValueError, "UNSETTLED|DISAGREE"):
                self.play(1, "Blue and Red are tied.", *results)
            self.assertEqual(before, self.b.inspect_record(self.key))

    def test_order(self):
        for n,text in [(1,"Red wins over Gold."),(2,"Red wins over Blue."),(1,"")]:
            with self.assertRaises(ValueError):
                self.play(n,text,"Red")
        gl.message.sender_address = "other"
        with self.assertRaisesRegex(ValueError, "OFFICIAL_ONLY"):
            self.play(1, "Red wins over Blue.", "Red")
