import { Events } from "@wailsio/runtime";

/** Keys pressed while the desktop app's page has the focus. WebKit tells a
 * scriptless page's keys to nobody, so the window itself passes these on. */
export const onWritingKey = (listen: (key: string) => void) =>
  Events.On("studiora:writing-key", (event) => { if (typeof event.data === "string") listen(event.data); });
