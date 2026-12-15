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
