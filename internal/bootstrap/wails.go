package bootstrap

import (
	"errors"
	"io/fs"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"
)

// UniqueID identifies the desktop app for its single-instance lock.
const UniqueID = "app.studiora.desktop"

// LinuxAppID names the app to Linux desktops. A panel shows the icon of a
// running window only when this id is also the name of the installed .desktop
// file, on X11 and on Wayland.
const LinuxAppID = "com.elcomware.studiora"

const nativeCloseEvent = "studiora:close-request"
const writingKeyEvent = "studiora:writing-key"

// windowMoveEvent comes from the page when a press on the window bar turns into
// a drag. Only Linux needs it.
const windowMoveEvent = "studiora:window-move"

// closeHeardEvent comes from the page as soon as it takes a close or shutdown
// request, before anything is saved or asked.
const closeHeardEvent = "studiora:close-heard"

// unheardClose is how long a page may take to notice such a request. A page
// that is only busy notices much sooner; after this it has stopped working.
const unheardClose = 15 * time.Second

const nativeShutdownEvent = "studiora:shutdown-request"

func init() {
	application.RegisterEvent[int](nativeCloseEvent)
	application.RegisterEvent[string](writingKeyEvent)
	application.RegisterEvent[int](nativeShutdownEvent)
	application.RegisterEvent[int](closeHeardEvent)
}

// checkpointBindings never exposes native draft APIs through the server
// shell or the HTTP test bridge for the shared editor service.
func checkpointBindings(s *Services, browser bool) []application.Service {
	services := []application.Service{application.NewService(s.API)}
	s.API.NativeWriter = !browser && s.NativeWriter != nil
	if s.API.NativeWriter {
		services = append(services, application.NewService(s.NativeWriter))
	}
	return services
}

// Run builds the app and blocks until it quits.
//
// The app has one window (ADR 0010): the project list and Studio take turns
// in it. The desktop build also runs as a single instance, so a second
// launch focuses the running window instead of opening a second editor on
// the same designs.
func Run(assets fs.FS) error {
	if err := checkShellBind(); err != nil {
		return err
	}
	paths, err := DefaultPaths()
	if err != nil {
		return err
	}
	ui := &wailsUI{}
	svc, err := Build(paths, ui, ui)
	if err != nil {
		return err
	}
	svc.API.Browser = browserShell
	svc.PrepareAddOns()
	svc.API.WindowBar = ownWindowBar

	opts := application.Options{
		Name:        "Studiora",
		Description: "Visual site, theme and plugin builder for any CMS",
		Services:    checkpointBindings(svc, browserShell),
		Assets:      application.AssetOptions{Handler: svc.Handler(application.AssetFileServerFS(assets))},
		Mac:         application.MacOptions{ApplicationShouldTerminateAfterLastWindowClosed: true},
		Linux:       application.LinuxOptions{ApplicationID: LinuxAppID},
		OnShutdown:  svc.Shutdown,
	}
	if browserShell {
		// A cold CMS start has its own bounded deadline. The local browser
		// transport must not time out first while the editor shows progress.
		opts.Server.WriteTimeout = 22 * time.Minute
	}
	if !browserShell {
		// A system stop is not an interactive modal answer. Receive it
		// separately rather than sending it through Wails' same Quit hook.
		opts.DisableDefaultSignalHandler = true
		svc.API.ArmClose = ui.close.arm
		svc.API.AnswerClose = func(token int, leave bool) {
			if ui.close.answer(token, leave) {
				// The frontend has awaited the pending save or written a
				// recoverable copy before it approves quitting.
				go ui.app.Quit()
			}
		}
		opts.ShouldQuit = ui.requestClose
		opts.SingleInstance = &application.SingleInstanceOptions{
			UniqueID: UniqueID,
			OnSecondInstanceLaunch: func(application.SecondInstanceData) {
				if ui.main != nil {
					ui.main.Restore()
					ui.main.Focus()
				}
			},
		}
	}
	app := application.New(opts)
	ui.app = app

	if !browserShell {
		// In the browser shell the browser tab is the window.
		options := application.WebviewWindowOptions{
			Name:             "main",
			Title:            "Studiora",
			Width:            1440,
			Height:           900,
			MinWidth:         1024,
			MinHeight:        640,
			BackgroundColour: application.NewRGB(250, 250, 249),
			URL:              "/",
			// WebKit reports no keys from the scriptless page canvas. The
			// window hears them all and passes on those that end or move a
			// text; the browser still handles every key itself.
			KeyBindings: ui.writingKeys("Escape", "Tab", "Shift+Tab", "Ctrl+S"),
		}
		frameOptions(&options)
		ui.main = app.Window.NewWithOptions(options)
		serveWindowBar(app, ui.main)
		app.Event.On(closeHeardEvent, func(event *application.CustomEvent) {
			if token, ok := event.Data.(int); ok {
				ui.close.hear(token)
			}
		})
		ui.main.RegisterHook(events.Common.WindowClosing, func(event *application.WindowEvent) {
			if !ui.requestClose() {
				event.Cancel()
			}
		})
		setWindowIcon(app)
		stopSignals := ui.listenForShutdown()
		defer stopSignals()
	}
	return runThenStop(app, svc)
}

// runThenStop runs the app and stops every live site before returning. On
// SIGTERM, Wails' server mode returns from Run while its shutdown hook runs
// in parallel; without this the process could exit first and leave a live
// site running (found when quitting the browser shell with a site up).
func runThenStop(app *application.App, svc *Services) error {
	err := app.Run()
	svc.Shutdown()
	return err
}

// errNoFolderDialog is returned in the browser shell, where the frontend
// asks for a typed path instead.
var errNoFolderDialog = errors.New("the folder picker needs the desktop app; type the folder path instead")

// wailsUI implements desktop.Windows and desktop.Dialogs with Wails.
type wailsUI struct {
	app   *application.App
	main  application.Window
	close closeGate
}

func (u *wailsUI) writingKeys(names ...string) map[string]func(application.Window) {
	bindings := make(map[string]func(application.Window), len(names))
	for _, name := range names {
		bindings[name] = func(application.Window) { u.app.Event.Emit(writingKeyEvent, name) }
	}
	return bindings
}

func (u *wailsUI) requestClose() bool {
	allowed, token := u.close.request()
	if !allowed && token == 0 {
		token = u.close.waiting()
	}
	if token != 0 {
		u.askPage(nativeCloseEvent, token)
	}
	return allowed
}

// askPage sends a close question, and closes without an answer when the page no
// longer takes it. Otherwise a failed page could never be closed.
func (u *wailsUI) askPage(event string, token int) {
	question := u.close.ask()
	u.app.Event.Emit(event, token)
	time.AfterFunc(unheardClose, func() {
		if u.close.giveUp(token, question) {
			u.app.Quit()
		}
	})
}

// listenForShutdown owns only the native shell's signal subscription.
func (u *wailsUI) listenForShutdown() func() {
	incoming := make(chan os.Signal, 1)
	done := make(chan struct{})
	signal.Notify(incoming, os.Interrupt, syscall.SIGTERM)
	go func() {
		for {
			select {
			case <-done:
				return
			case <-incoming:
				allowed, token := u.close.requestShutdown()
				if token != 0 {
					u.askPage(nativeShutdownEvent, token)
				} else if allowed {
					u.app.Quit()
				}
			}
		}
	}()
	return func() {
		signal.Stop(incoming)
		close(done)
	}
}

// OpenBrowser opens url in the default browser.
func (u *wailsUI) OpenBrowser(url string) error { return u.app.Browser.OpenURL(url) }

// OpenFolder opens a checked directory in the system file manager.
func (u *wailsUI) OpenFolder(path string) error { return u.app.Env.OpenFileManager(path, false) }

// ChooseFolder shows a directory picker; "" means cancelled.
func (u *wailsUI) ChooseFolder(title string) (string, error) {
	if browserShell {
		return "", errNoFolderDialog
	}
	return u.app.Dialog.OpenFile().
		// Without a parent the picker can open in a corner or behind Studiora.
		AttachToWindow(u.main).
		SetTitle(title).
		CanChooseDirectories(true).
		CanChooseFiles(false).
		CanCreateDirectories(true).
		PromptForSingleSelection()
}
