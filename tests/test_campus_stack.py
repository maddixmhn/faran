import unittest
from unittest.mock import patch
from scripts import campus


class Lifecycle(unittest.TestCase):
    def invoke(self, *args, answer="no"):
        with patch("sys.argv", ["campus.py", *args]), patch("builtins.input", return_value=answer), \
                patch.object(campus.subprocess, "run") as run:
            campus.main()
            return run

    def test_isolated_and_opt_in(self):
        for args, mode in [((), "off"), (("--bridge",), "on")]:
            command = self.invoke("up", *args).call_args
            self.assertEqual(command.kwargs["env"]["FARAN_PAPERCLIP"], mode)
            self.assertEqual(command.args[0][:4], ["docker", "compose", "-p", "faran-campus"])
            self.assertIn("--wait", command.args[0])

    def test_stop_and_confirm(self):
        self.assertEqual(self.invoke("stop").call_args.args[0][-1], "stop")
        self.invoke("remove").assert_not_called()
        self.assertEqual(self.invoke("remove", answer="yes").call_args.args[0][-2:], ["down", "--volumes"])
