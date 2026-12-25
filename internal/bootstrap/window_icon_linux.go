//go:build linux && cgo && !gtk3 && !android && !server

package bootstrap

/*
#cgo pkg-config: gtk4
#include <gtk/gtk.h>

static void studiora_set_window_icon(void) {
	gtk_window_set_default_icon_name("studiora");
	// The default does not reach a window that is already on screen.
	GListModel *windows = gtk_window_get_toplevels();
	for (guint i = 0; i < g_list_model_get_n_items(windows); i++) {
		GtkWindow *window = g_list_model_get_item(windows, i);
		gtk_window_set_icon_name(window, "studiora");
		g_object_unref(window);
	}
}
*/
import "C"

import (
	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"
)

// setWindowIcon puts the installed app icon on the window itself. GTK 4 takes
// it only by name, and Wails sets none. Without it, a panel that cannot match
// the window with the .desktop file has no picture to show.
func setWindowIcon(app *application.App) {
	app.Event.OnApplicationEvent(events.Common.ApplicationStarted, func(*application.ApplicationEvent) {
		application.InvokeSync(func() { C.studiora_set_window_icon() })
	})
}
