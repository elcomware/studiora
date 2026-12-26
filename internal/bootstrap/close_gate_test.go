package bootstrap

import "testing"

func TestCloseGateWaitsForTheCurrentEditorApproval(t *testing.T) {
	var gate closeGate
	if allowed, token := gate.request(); !allowed || token != 0 {
		t.Fatalf("no ready editor: allowed=%t token=%d", allowed, token)
	}
	gate.arm()
	allowed, request := gate.request()
	if allowed || request == 0 {
		t.Fatalf("first close request: allowed=%t token=%d", allowed, request)
	}
	if allowed, token := gate.request(); allowed || token != 0 {
		t.Fatalf("duplicate close was not held: allowed=%t token=%d", allowed, token)
	}
	if gate.answer(request+1, true) || gate.answer(request, false) {
		t.Fatal("a stale answer or a cancelled close allowed quit")
	}
	allowed, second := gate.request()
	if allowed || second == 0 || second == request {
		t.Fatalf("new close after cancellation: allowed=%t token=%d", allowed, second)
	}
	if gate.answer(request, true) || !gate.answer(second, true) || gate.answer(second, true) {
		t.Fatal("only the current token should approve one quit")
	}
	if allowed, token := gate.request(); !allowed || token != 0 {
		t.Fatalf("approved native close looped: allowed=%t token=%d", allowed, token)
	}
}

func TestCloseGateGivesUpOnlyOnAPageThatTakesNoQuestion(t *testing.T) {
	var gate closeGate
	gate.arm()
	_, token := gate.request()
	first := gate.ask()
	gate.hear(token)
	if gate.giveUp(token, first) {
		t.Fatal("a page that is still deciding was closed")
	}
	if gate.waiting() != token {
		t.Fatal("the pending decision was lost")
	}
	second := gate.ask()
	if gate.giveUp(token, first) {
		t.Fatal("an answered question counted against a later one")
	}
	if gate.giveUp(token+1, second) || !gate.giveUp(token, second) {
		t.Fatal("only the unheard question of the pending request should close the window")
	}
	if allowed, _ := gate.request(); !allowed {
		t.Fatal("quitting asked the failed page again")
	}

	var answered closeGate
	answered.arm()
	_, token = answered.request()
	question := answered.ask()
	answered.answer(token, false)
	if answered.giveUp(token, question) || answered.waiting() != 0 {
		t.Fatal("a window the author kept open was closed")
	}
}
