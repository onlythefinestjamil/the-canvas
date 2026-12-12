import os
import unittest

from the_canvas.auth_token import TICKET_TTL_S, master_token_ok, mint_ticket, ticket_ok, token_ok


class TicketTests(unittest.TestCase):
    def setUp(self):
        self._prev = os.environ.get("CANVAS_API_TOKEN")
        os.environ["CANVAS_API_TOKEN"] = "test-token-value"

    def tearDown(self):
        if self._prev is None:
            os.environ.pop("CANVAS_API_TOKEN", None)
        else:
            os.environ["CANVAS_API_TOKEN"] = self._prev

    def test_ticket_is_not_the_master_secret(self):
        ticket = mint_ticket(now=1_700_000_000)
        self.assertNotIn("test-token-value", ticket)
        self.assertFalse(master_token_ok(ticket))
        self.assertTrue(ticket_ok(ticket, now=1_700_000_000))
        self.assertTrue(token_ok(f"Bearer {ticket}", now=1_700_000_000))

    def test_master_token_still_works_and_is_not_a_ticket(self):
        self.assertTrue(master_token_ok("Bearer test-token-value"))
        self.assertTrue(token_ok("test-token-value"))
        self.assertFalse(ticket_ok("test-token-value"))

    def test_expired_and_tampered_tickets_fail(self):
        ticket = mint_ticket(now=1_700_000_000)
        self.assertFalse(ticket_ok(ticket, now=1_700_000_000 + TICKET_TTL_S + 5))
        tampered = ticket[:-1] + ("a" if ticket[-1] != "a" else "b")
        self.assertFalse(ticket_ok(tampered, now=1_700_000_000))

    def test_garbage_tickets_fail(self):
        now = 1_700_000_000
        self.assertFalse(ticket_ok("", now=now))
        self.assertFalse(ticket_ok("not-a-ticket", now=now))
        self.assertFalse(ticket_ok("@@@.abcd", now=now))
        self.assertFalse(ticket_ok(None, now=now))
        self.assertFalse(token_ok("Bearer "))

    def test_unset_secret_refuses_tickets(self):
        os.environ["CANVAS_API_TOKEN"] = ""
        self.assertFalse(token_ok("Bearer test-token-value"))
        with self.assertRaises(RuntimeError):
            mint_ticket()
