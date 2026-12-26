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
	asked    int // questions sent to the page
	heard    int // the last of them that the page took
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

// waiting is the decision still pending, or zero. Asking for it again changes
// nothing for a page that works and finds out about one that does not.
func (g *closeGate) waiting() int {
	g.mu.Lock()
	defer g.mu.Unlock()
	return g.pending
}

// ask numbers one question to the page.
func (g *closeGate) ask() int {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.asked++
	return g.asked
}

// hear records that the page took the question. The decision may take longer.
func (g *closeGate) hear(token int) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if token != 0 && token == g.pending {
		g.heard = g.asked
	}
}

// giveUp approves the exit when the page never took the question: it has
// stopped working, and nobody is left to decide.
func (g *closeGate) giveUp(token, question int) bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	if token == 0 || token != g.pending || g.heard >= question {
		return false
	}
	g.pending = 0
	g.shutdown = false
	g.approved = true
	return true
}
