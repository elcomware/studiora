package bootstrap

import "sync"

// closeGate serializes OS close/quit requests. Until the frontend has
// subscribed and armed the gate, there is no editable project to protect.
type closeGate struct {
	mu       sync.Mutex
	armed    bool
	approved bool
	pending  int
	shutdown bool
	next     int
}

func (g *closeGate) arm() {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.armed = true
}

// A nonzero token requests a frontend decision. Zero with allowed=false
// means a decision is already pending; don't interrupt it with another one.
func (g *closeGate) request() (allowed bool, token int) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if !g.armed || g.approved {
		return true, 0
	}
	if g.pending != 0 {
		return false, 0
	}
	g.next++
	g.pending = g.next
	return false, g.pending
}

// requestShutdown supersedes an interactive confirmation. Only an answer
// for the new token can authorize the exit.
func (g *closeGate) requestShutdown() (allowed bool, token int) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if !g.armed || g.approved {
		return true, 0
	}
	if g.shutdown {
		return false, 0
	}
	g.next++
	g.pending = g.next
	g.shutdown = true
	return false, g.pending
}

func (g *closeGate) answer(token int, proceed bool) bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	if token == 0 || token != g.pending {
		return false
	}
	g.pending = 0
	g.shutdown = false
	g.approved = proceed
	return proceed
}
