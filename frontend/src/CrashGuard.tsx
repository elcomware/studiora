import { Component, lazy, Suspense, type ReactNode } from "react";

const CrashScreen = lazy(() => import("./screens/CrashScreen"));

/** The open project says here how to keep what is not saved yet. */
export const unsavedWork: { keep?: () => Promise<void> } = {};

/** Without this a fault in one screen would leave an empty window. */
export class CrashGuard extends Component<{ children: ReactNode }, { failed: boolean; kept?: Promise<boolean> }> {
  state: { failed: boolean; kept?: Promise<boolean> } = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() {
    this.setState({ kept: Promise.resolve(unsavedWork.keep?.()).then(() => true, () => false) });
  }
  render() {
    const { failed, kept } = this.state;
    if (!failed) return this.props.children;
    return kept ? <Suspense fallback={null}><CrashScreen kept={kept} /></Suspense> : null;
  }
}
