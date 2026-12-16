package bootstrap

import "testing"

func TestShutdownSupersedesInteractiveAnswer(t *testing.T) {
	var gate closeGate
	if ready, tkn := gate.requestShutdown(); !ready || tkn != 0 {
		t.Fatal("launcher with no editable draft must not wait for frontend")
	}
	gate.arm()
	allowed, interactive := gate.request()
	if allowed || interactive == 0 {
		t.Fatal("interactive request should be pending")
	}
	allowed, signal := gate.requestShutdown()
	if allowed || signal == 0 || signal == interactive {
		t.Fatal("system shutdown must get a new independently guarded token")
	}
	if gate.answer(interactive, true) || gate.answer(interactive, false) {
		t.Fatal("stale interactive result must not approve or cancel shutdown")
	}
	if ready, repeat := gate.requestShutdown(); ready || repeat != 0 {
		t.Fatal("repeated signal must not bypass or duplicate recovery")
	}
	if !gate.answer(signal, true) {
		t.Fatal("only the current durable shutdown answer can approve")
	}
	if ready, tkn := gate.request(); !ready || tkn != 0 {
		t.Fatal("approved close should continue through the regular native path")
	}
}

func TestShutdownFailureDoesNotDiscardDraft(t *testing.T) {
	var gate closeGate
	gate.arm()
	_, failed := gate.requestShutdown()
	if gate.answer(failed, false) {
		t.Fatal("failed recovery must not approve exit")
	}
	ready, ordinary := gate.request()
	if ready || ordinary == 0 || ordinary == failed {
		t.Fatal("ordinary close must remain usable after failed recovery")
	}
}
