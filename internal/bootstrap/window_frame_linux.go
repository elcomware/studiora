//go:build linux && cgo && !android && !server

package bootstrap

/*
#cgo !gtk3 pkg-config: gtk4
#cgo gtk3 pkg-config: gtk+-3.0
#include <gtk/gtk.h>

// An unseen title bar makes GTK draw the frame: the desktop adds no bar of its
// own, and the shadow, the resize edges and tiling stay native, on X11 and on
// Wayland. GTK takes it only before the window is first shown.
static void studiora_hide_title_bar(GtkWindow *window) {
	GtkWidget *bar = gtk_box_new(GTK_ORIENTATION_HORIZONTAL, 0);
	GtkCssProvider *provider = gtk_css_provider_new();
	const char *css =
		"window.studiora.csd { border-radius: 10px 10px 0 0; }"
		"window.studiora.csd.maximized, window.studiora.csd.fullscreen,"
		"window.studiora.csd.tiled, window.studiora.solid-csd { border-radius: 0; }";
#if GTK_CHECK_VERSION(4, 0, 0)
	gtk_widget_set_visible(bar, FALSE);
	gtk_window_set_titlebar(window, bar);
	gtk_widget_add_css_class(GTK_WIDGET(window), "studiora");
	gtk_widget_set_overflow(GTK_WIDGET(window), GTK_OVERFLOW_HIDDEN);
	gtk_css_provider_load_from_string(provider, css);
	gtk_style_context_add_provider_for_display(gdk_display_get_default(),
		GTK_STYLE_PROVIDER(provider), GTK_STYLE_PROVIDER_PRIORITY_APPLICATION);
#else
	// GTK 3 cannot cut the page to a rounded frame, so its corners stay square.
	css = "window.studiora.csd, window.studiora.csd decoration { border-radius: 0; }";
	gtk_widget_set_no_show_all(bar, TRUE);
	gtk_window_set_titlebar(window, bar);
	gtk_style_context_add_class(gtk_widget_get_style_context(GTK_WIDGET(window)), "studiora");
	gtk_css_provider_load_from_data(provider, css, -1, NULL);
	gtk_style_context_add_provider_for_screen(gdk_screen_get_default(),
		GTK_STYLE_PROVIDER(provider), GTK_STYLE_PROVIDER_PRIORITY_APPLICATION);
#endif
	g_object_unref(provider);
}

// The app has one window (ADR 0010), so the first one added is ours.
static gboolean studiora_window_added(GSignalInvocationHint *hint, guint count, const GValue *values, gpointer data) {
	studiora_hide_title_bar(GTK_WINDOW(g_value_get_object(&values[1])));
	return FALSE;
}

// Wails builds and shows the window in one step. Starting it hidden to frame it
// in between would leave WebKit's page out of the accessibility tree, so this
// waits for the moment GTK adds the window to the application.
static void studiora_frame_first_window(void) {
	gpointer application = g_type_class_ref(GTK_TYPE_APPLICATION);
	g_signal_add_emission_hook(g_signal_lookup("window-added", GTK_TYPE_APPLICATION), 0,
		studiora_window_added, NULL, NULL);
	g_type_class_unref(application);
}

// Hands the pressed pointer to the desktop, which moves the window from here.
// Wails' own drag starts from the first press it ever saw, because the desktop
// keeps the release: on X11 every later drag then made the window jump.
static void studiora_move_window(void *native) {
	GtkWidget *window = GTK_WIDGET(native);
	GdkModifierType pressed = 0;
#if GTK_CHECK_VERSION(4, 0, 0)
	GdkSurface *surface = gtk_native_get_surface(GTK_NATIVE(window));
	if (surface == NULL || !GDK_IS_TOPLEVEL(surface)) return;
	GdkDevice *pointer = gdk_seat_get_pointer(gdk_display_get_default_seat(gdk_surface_get_display(surface)));
	double x = 0, y = 0;
	if (pointer == NULL || !gdk_surface_get_device_position(surface, pointer, &x, &y, &pressed)) return;
	if (pressed & GDK_BUTTON1_MASK)
		gdk_toplevel_begin_move(GDK_TOPLEVEL(surface), pointer, 1, x, y, GDK_CURRENT_TIME);
#else
	GdkWindow *surface = gtk_widget_get_window(window);
	if (surface == NULL) return;
	GdkDevice *pointer = gdk_seat_get_pointer(gdk_display_get_default_seat(gdk_window_get_display(surface)));
	int x = 0, y = 0;
	if (pointer == NULL) return;
	gdk_window_get_device_position(surface, pointer, NULL, NULL, &pressed);
	gdk_device_get_position(pointer, NULL, &x, &y);
	if (pressed & GDK_BUTTON1_MASK)
		gtk_window_begin_move_drag(GTK_WINDOW(window), 1, x, y, GDK_CURRENT_TIME);
#endif
}
*/
import "C"

import "github.com/wailsapp/wails/v3/pkg/application"

// ownWindowBar says that Studiora draws the bar with the window buttons.
const ownWindowBar = true

// frameOptions leaves Wails' Frameless alone: it would also drop the shadow, the
// resize edges and the window title.
func frameOptions(*application.WebviewWindowOptions) { C.studiora_frame_first_window() }

func serveWindowBar(app *application.App, window application.Window) {
	app.Event.On(windowMoveEvent, func(*application.CustomEvent) {
		application.InvokeSync(func() {
			if native := window.NativeWindow(); native != nil {
				C.studiora_move_window(native)
			}
		})
	})
}
