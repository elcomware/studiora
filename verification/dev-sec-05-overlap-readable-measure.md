# DEV-SEC-05: readable measure *inside* an overlapping copy panel

The existing control already offers five share presets plus free drag in one-point steps, actual pointer input as one undo item, keyboard changes, save and reopen. This is a narrow renderer fix, not a new control.

**RED:** Actual Studio Go+Chromium at 457 px section width, on a normal desktop work area, Image overlapping and 70/30: real text available only 13.5rem. The old 16rem lower bound measured the outside of a box including 2.5rem of padding. The other eight composition scenarios passed.

**GREEN locally:** The shared renderer now adds the already used 1.25rem on each side to the 16rem minimum, rather than counting the padding as text. The exact new scenario passes at 457, 460, 480, 620 px in LTR and RTL, keeps the copy inside the section, and retains the current unpadded stacked layout at 390 px. Authored copy and share remain after save and reopen. Actual unchanged regression suite passed 9/9 on its source base and 23/23 on the staged cumulative divider+measure tree. All server internal Go checks, 255 frontend unit tests, typecheck/build and 179222/180000 initial JS also passed on the change source. Expanded standalone CSS matrix measured 1,872 combinations in Chromium and again in WebKit, with no outside overflow or text-measure below the stated threshold in the supported desktop modes. That matrix is not an actual CMS/desktop test, nor a claim about legibility of every possible design.

The renderer is shared, but exact native CMS geometry, including stock editor/visitor roundtrip, remains separate. No hosted or release claims from these local results.

After the staged divider merges unchanged, cumulative detached tree `e4dc60da25e04aa29e430fb43e82bef296dda155` is ready for a guarded source draft, with parent the actual divider squash. It is based on detached divider tree `9dff41f1ab96a0fc277efaee0aefc022427abc49`. Exact raw patch `verification/dev-sec-05-overlap-readable-measure-staged.patch.txt` at `6a160f32ec4ae5d019ad1ed0ddf261c5ff158f90`, byte Git hash `ef0398401e6b825008244e1cd0821e25125fe902`. Both source blobs verified against the working index. No commit/ref/PR or package.
