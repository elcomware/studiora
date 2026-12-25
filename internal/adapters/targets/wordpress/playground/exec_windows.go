//go:build windows

package playground

import (
	"os/exec"
	"strconv"
	"syscall"
)

// createNoWindow keeps a command line tool from opening a console window over
// the app, which has no console of its own to share.
const createNoWindow = 0x08000000

func hideConsole(cmd *exec.Cmd) {
	if cmd.SysProcAttr == nil {
		cmd.SysProcAttr = &syscall.SysProcAttr{}
	}
	cmd.SysProcAttr.CreationFlags |= createNoWindow
}

func setProcessGroup(cmd *exec.Cmd) {
	hideConsole(cmd)
	cmd.SysProcAttr.CreationFlags |= syscall.CREATE_NEW_PROCESS_GROUP
}

// Windows has no SIGTERM for console trees; taskkill /T ends the tree.
func interruptGroup(cmd *exec.Cmd) error {
	return taskkill("/T", "/PID", strconv.Itoa(cmd.Process.Pid))
}

func killGroup(cmd *exec.Cmd) error {
	return taskkill("/T", "/F", "/PID", strconv.Itoa(cmd.Process.Pid))
}

func taskkill(args ...string) error {
	cmd := exec.Command("taskkill", args...)
	hideConsole(cmd)
	return cmd.Run()
}
