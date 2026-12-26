package playground

import (
	"context"
	"io"
	"os/exec"
	"time"
)

// execProcess runs the CLI in its own process group so Terminate reaches
// npx and the node process it spawns, not just npx.
type execProcess struct {
	cmd *exec.Cmd
	// stdin stays open while the process may run, see lifeline.
	stdin io.Closer
	done  chan struct{}
	err   error
}

func execLauncher(name string, args []string, dir string, log io.Writer) (Process, error) {
	cmd := toolCommand(context.Background(), name, args...)
	cmd.Dir = dir
	cmd.Stdout = log
	cmd.Stderr = log
	setProcessGroup(cmd)
	stdin, err := cmd.StdinPipe()
	if err != nil {
		return nil, err
	}
	if err := cmd.Start(); err != nil {
		return nil, err
	}
	p := &execProcess{cmd: cmd, stdin: stdin, done: make(chan struct{})}
	go func() {
		p.err = cmd.Wait()
		close(p.done)
	}()
	return p, nil
}

func (p *execProcess) Wait() error {
	<-p.done
	return p.err
}

func (p *execProcess) Terminate(grace time.Duration) error {
	select {
	case <-p.done:
		return nil
	default:
	}
	_ = interruptGroup(p.cmd)
	select {
	case <-p.done:
		return nil
	case <-time.After(grace):
		return killGroup(p.cmd)
	}
}
