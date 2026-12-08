# Changelog

All notable changes to this project are documented here. Versioning
follows [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`):

- **MAJOR** - breaking changes (something you'd need to adjust your setup for)
- **MINOR** - new features, backward-compatible
- **PATCH** - bug fixes, backward-compatible

## [1.27.0] - 2026-12-08

### Added
- Phone and tablet support, including full remote control by touch.
  - Touch input in sessions with two modes, switched from a new toolbar
    button and remembered per device. **Tap mode** (default): tap = click,
    long-press = right-click, tap-then-drag = drag, two fingers = scroll.
    **Trackpad mode**: drag to move the cursor like a laptop touchpad,
    tap = click, two-finger tap = right-click, two-finger drag = scroll.
  - Keyboard button that brings up the phone/tablet keyboard, plus a row
    of keys phones don't have under the session: Esc, Tab, Ctrl, Alt,
    Windows (latch for the next key, e.g. Ctrl then C), arrows, Home, End,
    Del. Android keyboards' Backspace and Enter, which arrive only as text
    edits rather than key presses, are translated so they reach the
    remote machine. The session area shrinks above the on-screen keyboard
    so you can see what you're typing into, without changing the remote
    resolution each time the keyboard opens or closes.
  - Keyboard and touch-mode buttons only appear on touch devices.

### Changed
- Responsive layout for phones, tablets, and odd window sizes:
  - Proper mobile viewport (the page previously rendered as a shrunken
    desktop page on phones).
  - Page height follows the real visible height (dvh), so mobile browser
    toolbars don't cut off content; the list view and sessions size
    themselves from the tab bar's actual height.
  - Header, toolbar and session-control buttons collapse to icons as
    space runs out (labels remain as tooltips); every button has an icon.
  - On narrow screens the session controls move to a second row under the
    tabs, the status becomes a colored dot, and split view stacks top and
    bottom instead of side by side.
  - Dialogs become full-screen sheets on phones.
  - Larger, finger-sized buttons, tabs, stars and menu items on touch
    screens; no hover-lift effect on touch screens.
  - Fullscreen button hidden where the browser can't fullscreen an
    element (iPhone Safari).
- The remote desktop now re-fits and renegotiates its resolution whenever
  its own area changes size (window resize, phone/tablet rotation, split
  view, the tab bar wrapping), via a ResizeObserver on each session.
  Previously only browser-window resizes were caught.

### Fixed
- Mouse clicks landed in the wrong place whenever the remote desktop was
  scaled to fit (any time the server's resolution didn't match the
  window exactly, e.g. a server that ignores resize requests). Mouse and
  touch positions are now converted from on-screen to remote pixels.

## [1.26.1] - 2026-12-08

### Fixed
- Favorite stars drew on top of the sticky search/sort toolbar when
  scrolling the connection grid. The star shared the toolbar's
  z-index (2) and won the tie by coming later in the page; it now sits
  at z-index 1, still above the preview screenshot but under the toolbar.

## [1.26.0] - 2026-12-08

### Added
- "Show favorites" switch in Settings, per user and on by default. Turning
  it off hides the star on every connection card and stops favorites
  from being pinned to the top (the grid goes back to plain name sort).
  Saved favorites are kept, so turning it back on restores them as they
  were. Applies immediately and is remembered for the account on any
  device, like the theme picker. Stored as `favorites_enabled` on the
  user record (missing = on, so existing accounts see no change) and
  saved via the new `POST /api/auth/favorites-enabled` endpoint;
  exposed to the page as `favoritesEnabled` on `/api/auth/me`.

## [1.25.1] - 2026-12-08

### Fixed
- Favorites star sometimes toggled the wrong connection, or seemed to
  need several clicks. Clicking a star re-sorted the grid instantly, so
  the card jumped to the top and a different card slid under the mouse;
  the next click then hit that card's star instead. The star now flips
  in place and the grid only re-sorts once the mouse leaves it (or when
  a filter, search, or sort re-renders it anyway). Extra clicks on a
  star while its save is still in flight are ignored, so two saves for
  the same card can't land out of order.

## [1.25.0] - 2026-12-08

### Added
- Favorites - a star in the top-right corner of each connection's
  preview screenshot. Hollow when off, filled gold when on. Favorited
  connections are pinned to the top of the grid regardless of A-Z/Z-A
  sort order (search and tag filters still apply). Saved server-side as
  a `favorite` flag on the connection via the new
  `POST /api/connections/:id/favorite` endpoint, so it follows you
  across browsers and devices. Not included in export/import.

## [1.24.0] - 2026-09-17

### Added
- "Export as .rdp file" in each RDP connection's dropdown menu -
  generates a standard Windows .rdp file (the same plain-text format
  Remote Desktop Connection/mstsc.exe itself reads and saves) so a
  connection can be opened directly in a native RDP client outside the
  browser. Entirely client-side, no backend request involved, since
  every field needed is already present in the browser's own connection
  list.
  Never includes a password - a .rdp file's own password field is only
  decryptable on the exact Windows machine/account that encrypted it in
  the first place, so it wouldn't travel usefully anyway, and writing a
  decrypted password into a downloadable file would work against
  everything already careful about credential handling elsewhere in
  this app. RDP prompts for credentials normally when the file opens.
  Not available for SSH connections - there's no equivalent standard
  "double-click to connect" file format for SSH the way .rdp is for RDP.

## [1.23.2] - 2026-09-17

### Removed
- The "Launch app" feature added in 1.24.0 (PowerShell/Command Prompt/
  Task Manager presets and a custom-launch option in the Tools menu,
  using RDP's `initial-program` setting) - didn't behave as expected
  against a real target (connected normally instead of launching the
  requested program) and was removed rather than debugged further.
  This version reverts cleanly to the 1.23.1 codebase - confirmed
  directly against that state rather than manually removing the
  feature's code piece by piece, to avoid any risk of stray leftover
  fragments.

## [1.23.1] - 2026-09-17

### Changed
- docs/monitoring-and-admin-tools.md: replaced the brief 3-bullet WinRM
  setup list (previously repeated/abbreviated under hardware specs) with
  a dedicated "Setting up WinRM" section that both hardware specs and
  the admin tools now link back to. Covers the actual setup steps in
  more depth, plus two real-world gotchas that weren't documented
  before:
  - The "Public" network profile blocking `winrm quickconfig`'s
    automatic firewall exception, with the manual `netsh` command to
    add it anyway
  - UAC remote restrictions stripping admin rights from local (non
    built-in-Administrator) accounts over WinRM specifically - flagged
    as the single most common reason WinRM looks correctly configured
    but tools still fail with access-denied errors, since it's easy to
    set up everything else correctly and still hit this
  Also adds a way to verify WinRM works independent of this app before
  assuming a tool failure is this app's fault, and notes that some
  hardened AD environments disable NTLM entirely via group policy,
  which would block every WinRM feature here regardless of
  configuration. No code changes.

## [1.23.0] - 2026-09-17

### Added
- Two new read-only tools in the Tools menu: **Pending Updates** and
  **Check for Updates**. Both list updates not yet installed via the
  Windows Update Agent COM API, differing only in
  `IUpdateSearcher.Online`: Pending Updates searches using whatever the
  machine already knows from its last normal check (fast, no live
  network contact), while Check for Updates forces a fresh live query
  against Windows Update/WSUS right now.
  A live check is genuinely slow - commonly anywhere from several
  seconds to a couple of minutes - so it gets its own 2-minute timeout
  (the other read-only tools, which only ever read already-local state,
  keep the existing 20-second one) and its own loading message so a
  long wait doesn't read as frozen.
  Deliberately stops at listing - installing updates is a genuinely
  different, higher-risk kind of feature (long-running, can trigger a
  reboot mid-install that drops the WinRM connection entirely) and is
  intentionally not part of this change.

## [1.22.0] - 2026-09-17

### Added
- Favicon and a small logo/wordmark on the login page (previously
  neither existed anywhere in the app).
- Bootstrap Icons, vendored locally alongside the already-vendored
  Bootstrap CSS - no CDN dependency, consistent with this app's
  existing "nothing fetched from the internet at runtime" approach.
  Used to replace decorative emoji throughout the UI chrome (buttons,
  headings, status text, the command palette's static actions) with a
  consistent icon set that renders identically across every OS, instead
  of emoji, which render as different pictures on Windows/Mac/Linux.
  Deliberately does NOT touch the connection icon picker's actual emoji
  values, or anywhere a connection's own saved icon gets displayed
  (thumbnail placeholder, card title, command palette connection
  results) - those emoji are literally the persisted `icon` value in
  each connection's saved data, not decoration, and Bootstrap Icons
  can't be stored as a plain character the way an emoji can. Swapping
  those would have silently broken the icon on every already-saved
  connection.
- A real system-font stack for the default theme (the Windows-themed
  variants already had their own deliberate font choices - only the
  default theme had been left on Bootstrap's bare default).
- A subtle hover lift on connection cards.
- Proper empty states: a friendly icon, clearer message, and a real
  "Add connection" button for a brand-new account with nothing saved
  yet, and a "Clear search/filter" button when a search or tag filter
  matches nothing - both replacing what used to be a single plain line
  of muted text.
- Loading skeleton cards on the very first load of the connections
  list, replacing what used to be an empty grid until the fetch
  resolved. Deliberately only shows on that first load, not on every
  refresh after adding/editing/deleting a connection - flashing the
  whole grid to skeletons and back on every action would have been a
  worse experience than no skeleton at all.

## [1.21.1] - 2026-09-16

### Changed
- README split into a concise landing page (install/setup/quick start)
  plus 8 topic-specific pages under docs/: session-features,
  managing-connections, monitoring-and-admin-tools, ssh,
  accounts-and-security, sso, deployment, and troubleshooting. The
  README had grown to nearly 1000 lines as features accumulated
  throughout this project's development - every word of the original
  content was preserved and redistributed by topic, none of it
  rewritten or condensed. Verified directly: every heading from the
  original README appears somewhere in the new structure, and the one
  internal cross-reference between sections was updated to a
  cross-file link now that the two pieces live in different files.
  No code changes.

## [1.21.0] - 2026-09-16

### Changed
- Event Viewer is now a real log browser instead of a fixed System+
  Application merge: a dropdown lists the 5 standard Windows Logs
  (Application, Security, Setup, System, Forwarded Events, shown even
  if empty, matching the real Event Viewer's left tree) plus up to 25
  active Applications and Services logs, sorted by how much is actually
  in them. Selecting one fetches its most recent 100 events. A second
  dropdown filters by level (Error/Warning/Information) without a
  network round trip, since it's filtering what's already been fetched.
  Defaults to the System log on open, matching what most people reach
  for first.

### Security
- The selected log name is user-controlled input that gets embedded
  directly into a PowerShell command run with real admin credentials on
  the target machine - a genuine command-injection surface, not just a
  cosmetic validation concern. It's checked against a strict allowlist
  (letters/digits/spaces/hyphens/underscores/forward-slashes only,
  matching real Windows log naming) before ever reaching that command,
  with PowerShell single-quote escaping as defense in depth on top of
  the allowlist rather than instead of it. Confirmed directly with a
  handful of real injection attempts, not just written and assumed
  correct.

### Internal
- Event Viewer moved out of the generic tools map (lib/winrmTools.js)
  into two dedicated routes (GET /:id/eventlogs and GET
  /:id/eventlogs/events) - it needs a different query depending on
  which log gets picked, which doesn't fit that map's one-fixed-script-
  per-tool shape. The other seven tools from v1.20.0 are unchanged.

## [1.20.0] - 2026-09-16

### Added
- A "Tools ▸" entry in each RDP connection's dropdown menu (Edit/Share/
  Delete), opening a list of eight read-only admin tools that run over
  the same WinRM connection as the hardware specs feature:
  Event Viewer (recent System/Application log entries), Running
  Processes, Running Services, Disk Usage, Installed Software, Network
  Configuration, Windows Update Status, and Local User Accounts. Each
  opens in its own modal with a Refresh button.
  Deliberately not cached, unlike hardware specs - process and service
  lists are live, fast-changing state where a stale cached view would
  be actively misleading rather than just a little out of date.
  All read-only - nothing here changes anything on the remote machine.
  Built on a new general-purpose WinRM runner (lib/winrmRun.js +
  lib/winrm_run.py) that executes an arbitrary PowerShell script rather
  than one hardcoded query - the existing, already-tested hardware
  specs code (lib/winrmSpecs.js + lib/winrm_specs.py) is untouched by
  this, kept as its own separate path rather than risk regressing
  something already confirmed working end-to-end.
  No Dockerfile changes needed - this reuses the Python3/pywinrm
  already added in v1.19.0 for hardware specs.

## [1.19.0] - 2026-09-16

### Added
- Hardware specs popup for RDP connections: click a connection's name
  on its card to see OS, CPU, memory, and disk usage, fetched live over
  WinRM. Results are cached for 10 minutes per connection to avoid
  re-querying the target on every click; a Refresh button in the popup
  bypasses the cache.
  Requires WinRM enabled on the target Windows machine (`winrm
  quickconfig`), reachable on port 5985 (HTTP only for now - no 5986/
  HTTPS or custom-port support yet), and uses NTLM auth with whichever
  credentials the connection would normally use to actually connect
  (its own saved password, falling back to the account's default RDP
  credentials) - the same identity, not a separate one to configure.
  Not available for SSH connections.
  Implemented via a small Python helper (lib/winrm_specs.py) using
  pywinrm - the same underlying library Ansible itself uses for WinRM,
  chosen over the much younger, single-maintainer Node options
  available for this. Credentials are passed to it over stdin rather
  than as command-line arguments, so they never appear in `ps aux` or
  /proc/<pid>/cmdline. Requires rebuilding the Docker image
  (`docker compose up -d --build`) - adds Python3 and pywinrm to it.
  Confirmed pywinrm's own native-dependency chain (cryptography, cffi,
  pyspnego) all publish prebuilt musllinux wheels before adding this,
  so the image doesn't need a C/Rust build toolchain for it.

## [1.18.1] - 2026-09-16

### Fixed
- Command palette couldn't be typed into while opened from inside an
  active session - Guacamole's own keyboard listener was still
  forwarding every keystroke to the remote session and intercepting it
  before it ever reached the palette's search input. Fixed by disabling
  forwarding while the palette is open, the same mechanism already used
  around the SSH/RDP paste simulation.
  Restoring it back on close needed care: only cancelling the palette
  (Escape, or clicking outside it) restores forwarding to the
  background session. Selecting an actual result does not - opening
  Settings (or Admin, or Add connection) from the palette while a
  session sits behind it needs that background session's forwarding to
  stay off, or typing into the newly opened modal's own fields would
  leak into the remote session instead - the identical bug this fix
  started from, just relocated.

## [1.18.0] - 2026-09-16

### Added
- Command palette: press Ctrl+K (or Cmd+K on Mac) anywhere in the app to
  search connections by name, hostname, or tag, and jump straight to
  one - or run a quick action (Add connection, Settings, 2FA, Admin
  panel if you have access, Log out, Back to connections list, Exit
  split view) without reaching for the mouse. Arrow keys move the
  selection, Enter opens it, Escape closes the palette.
  Works from both the connections list and from inside an active
  session - registered the same way as the SSH/RDP paste shortcut fix
  from v1.14.3, so pressing Ctrl+K while a remote session is focused
  opens the palette instead of forwarding the keystroke into the
  remote session.

## [1.17.0] - 2026-09-16

### Added
- SSH connections now support private key authentication as an
  alternative to password auth. New "Authentication method" selector
  on SSH connections (Password / Private Key); picking Private Key
  swaps the password field for a textarea to paste the key, plus an
  optional passphrase field if the key itself is encrypted. Existing
  SSH connections are unaffected - they default to password auth
  exactly as before.
  The key and passphrase are encrypted at rest the same way passwords
  already are. Verified against guacd's actual SSH protocol parameters
  (`private-key`, `passphrase`) directly from guacamole-lite's own
  MockGuacdServer.js reference, and confirmed end-to-end by decrypting
  a real generated connection token to check the settings guacd
  actually receives.
  If a key-auth SSH connection has no saved key, connecting prompts for
  one for that session only (never saved) - the same one-time pattern
  already used for ad-hoc passwords.

## [1.16.0] - 2026-09-15

### Added
- Split-view: drag any session tab and drop it onto another open
  session's pane to view both side by side. The dropped-in session
  becomes focused; click either pane to move keyboard focus between
  them (a highlighted border shows which one is currently focused).
  The shared toolbar (status text, Ctrl+Alt+Del, Fullscreen,
  Screenshot, Disconnect) always acts on whichever pane is focused.
  Limited to two panes at a time - dropping a third tab in replaces
  the current split rather than stacking further panes.
  Exit split view via the dedicated "Exit split" button, or by
  clicking any other tab (including one of the current split's own
  tabs) - either returns to normal single-session view. Closing one
  side of a split (via its tab's × or the shared Disconnect button)
  automatically collapses back to the remaining session at full width.

## [1.15.1] - 2026-09-15

### Fixed
- SSH paste (Ctrl+Shift+V) had stopped reliably working. Ruled out the
  clipboard sync itself through direct guacd log inspection and a
  targeted acknowledgment check - the text genuinely reaches the remote
  correctly, confirmed by the fact that manually right-clicking to
  paste (standard xterm-family mouse-based paste) worked reliably every
  time. The actual gap: the Shift+Insert keystroke simulation used to
  trigger the paste doesn't reliably register with this guacd version's
  SSH terminal emulation, even though the clipboard content it would
  paste is already there and correct.
  Fixed by simulating a right-click instead of a keystroke - the exact
  mechanism already confirmed to work. This isn't a Guacamole-specific
  paste feature; it's an ordinary mouse event forwarded to the remote,
  which the SSH terminal then interprets as "paste from clipboard" the
  same way any real physical right-click would. Verified the simulated
  event produces byte-identical protocol messages to a real right-click
  before shipping this.

## [1.15.0] - 2026-09-15

### Fixed
- The idle-timeout feature (⚙️ Settings → Session, added in 1.14.0) only
  ever worked while the page was actually open and running - it's
  client-side JavaScript that checks for inactivity every 15 seconds,
  which simply can't run at all while a laptop is asleep or the browser
  is closed. Separately, completely independent of that check, the
  underlying session cookie itself had its own fixed 30-day expiration
  regardless of activity - so overnight, neither mechanism actually did
  anything, and the next morning's session was still valid. In short:
  the idle-timeout setting was never actually enforced at the session
  level, only ever caught while the tab happened to be open.
- Fixed properly this time, at the session layer rather than relying on
  client-side JS alone: the cookie's own expiration now matches each
  account's saved idle-timeout preference, and rolls forward with every
  request the browser actually makes (rather than being fixed once at
  login) - both set at every point a session is established (login,
  2FA verification, SSO, completing mandatory 2FA setup) and updated
  immediately if the preference is changed mid-session. This makes the
  cookie itself a genuine, server-enforced idle window that requires no
  JavaScript to still be running to take effect - if the browser goes
  quiet for that whole duration for any reason, the cookie expires on
  its own. Confirmed directly: captured the actual Set-Cookie header at
  login, after changing the preference mid-session, and on a routine,
  unrelated request afterward, confirming the expiration is set
  correctly, updates immediately, and genuinely rolls forward rather
  than staying fixed.

### Changed
- Accounts that predate the idle-timeout feature (and so have never
  saved a preference) now default to a 60-minute session, replacing the
  previous flat 30-day cookie lifetime - a real behavior change worth
  knowing about, though it only restores what the idle-timeout setting
  was always supposed to enforce.

## [1.14.4] - 2026-09-15

### Fixed
- The double-paste fix in 1.14.3 addressed keydown-based forwarding, but
  was incomplete - double-pastes could still occur through a second,
  entirely separate mechanism inside Guacamole's own library, confirmed
  directly in its source: it also listens for the native "input" event
  on the document (which fires when an editable element's actual content
  changes) and forwards whatever text appears through a different method
  than the keydown-based path. The app's hidden clipboard-sink textarea
  stays focused for the whole duration of an active session, so the
  browser's own native paste action was still inserting the clipboard
  content directly into it - regardless of anything done to the keydown
  event - independently triggering this second forwarding path and
  producing a second paste. Fixed by preventing the native paste event's
  default action during an active session, which stops the text from
  ever being inserted in the first place, so this second pathway's own
  input event never fires at all for that paste. Confirmed directly:
  the paste event is correctly blocked during an active session, and
  correctly left untouched everywhere else (search bar, notes field,
  and anywhere else pasting is expected to work normally).

## [1.14.3] - 2026-09-15

### Fixed
- Pasting into an RDP session would occasionally paste the same content
  twice in a row. Confirmed the actual cause with captured logs showing
  the real sequence sent to the remote: the user's genuine physical
  Ctrl+V, forwarded normally (with a realistic ~100ms human gap between
  Control and V), immediately followed ~200ms later by this app's own
  simulated Ctrl+V sequence (all four key events within under half a
  millisecond of each other) - two real, separate paste triggers landing
  on the remote in quick succession.
  Two distinct bugs combined to cause this, both now fixed:
  1. Guacamole's own keyboard-forwarding listener was being created
     (and so registering its own capture-phase listener) before this
     app's paste-handling listener - meaning Guacamole always saw and
     forwarded the physical keypress first, before this app's own
     handler even got a chance to intervene. Fixed by registering the
     paste handler earlier, before Guacamole's listener is created.
  2. Even with the correct order, the paste handler was calling
     stopPropagation() rather than stopImmediatePropagation() -
     stopPropagation() only stops an event from reaching a *different*
     element in the DOM tree; it does nothing to stop *other listeners
     on that same element* from still running afterward, and
     Guacamole's listener is registered on this exact same document
     element. Confirmed directly with an isolated test: a second
     capture-phase listener on the same element still fired after
     stopPropagation() was called, and was only genuinely blocked by
     stopImmediatePropagation(). Both fixes were necessary - neither
     alone would have fully resolved this.

## [1.14.2] - 2026-08-26

### Fixed
- On the Windows XP theme, the "Connected" status text was too light a
  green to read clearly against the blue toolbar gradient. Darkened the
  theme's success green - this also improves every other green success
  indicator app-wide (2FA confirmation, reachability dots, AD/SSO
  success messages), not just this one spot.
- On the Windows XP theme, hovering over a background session tab made
  its name unreadable - white text on a white hover background. Cause:
  a genuine CSS specificity tie between the theme's "tabs are white
  text" rule and the shared hover rule that should have switched the
  text to black; with equal specificity, whichever rule happened to be
  written later in the stylesheet won, which was the wrong one. Fixed
  with a hover-specific rule for this theme that has strictly higher
  specificity than both, so it wins unconditionally rather than
  depending on rule order.

## [1.14.1] - 2026-08-23

### Fixed
- A real regression, introduced by the 1.12.3 fix for the SSH paste
  crash: text fields across the whole app (search, notes, anything)
  would silently stop accepting input after pasting into a form, or
  after opening and leaving a session once - fixable only by reloading
  the page. Cause: that earlier fix changed disableKeyboardForwarding()
  to set Guacamole's keyboard handlers to empty no-op functions instead
  of null, to stop a crash. But Guacamole's own listener checks whether
  those handlers are truthy at all to decide whether to intercept a
  keystroke in the first place - an empty function is still truthy, so
  from the first time that function ever ran, Guacamole kept
  intercepting every keystroke on the entire page, not just within a
  session. Fixed properly this time: onkeydown/onkeyup are null again
  (restoring the original, correct no-op behavior), and the original
  crash is now prevented differently - by calling Guacamole's own
  keyboard.reset() first, which synchronously releases any modifier key
  it still believes is held (e.g. Control/Shift from a paste shortcut)
  before nulling the handlers, so there's no longer an in-flight timer
  left that could fire late and crash.

## [1.14.0] - 2026-08-23

### Added
- Automatic sign-out after inactivity, in ⚙️ Settings → Session -
  entirely user-controlled, no admin involvement. Configurable between
  5 minutes and 8 hours, defaulting to 1 hour. Only mouse/keyboard use
  on the page itself counts as activity - an open connection sitting
  untouched in a background tab does not keep the session alive on its
  own. Signing out this way is a genuine, full sign-out, closing any
  open connection tabs along with it - the same simplicity tradeoff as
  a manual logout, chosen deliberately over the added complexity of
  preserving sessions through an automatic sign-out.

## [1.13.0] - 2026-08-23

### Added
- Per-account, admin-controlled option to require this app's own 2FA on
  top of Microsoft's authentication for SSO logins - a "Require app
  2FA" checkbox next to each SSO account in 🛡️ Admin. Genuine
  defense-in-depth: compromising both the Microsoft account and this
  app's separate authenticator code becomes necessary, not just one.
  Purely admin-controlled by design - an SSO user can't turn this on
  for themselves. Checked after Microsoft confirms identity but before
  granting a working session, reusing the exact same mandatory-setup
  and code-verification flow local accounts already use, rather than a
  separate parallel system.
- Turning the requirement off only stops asking for the code - it
  deliberately never deletes the person's actual 2FA setup, so turning
  it back on later works immediately without them setting it up again.
  Verified directly end-to-end: required 2FA on a real SSO account,
  completed setup, turned the requirement off, turned it back on, and
  confirmed the original authenticator code still worked without any
  re-setup.

## [1.12.4] - 2026-08-23

### Changed
- Documented how to copy/paste in SSH sessions: Ctrl+Shift+V to paste,
  confirmed reliable; select-to-copy back to the local clipboard works
  automatically, same as any terminal. Plain Ctrl+V is intended to work
  identically (the app doesn't distinguish between the two), but wasn't
  reliably reaching the app in testing on at least one setup - the
  underlying cause wasn't something in this app's own code, so
  Ctrl+Shift+V is the documented, confirmed-working shortcut for now.

## [1.12.3] - 2026-08-23

### Fixed
- The actual root cause of paste working once and then never again,
  found via a real browser stack trace rather than another guess:
  `disableKeyboardForwarding()` set Guacamole's shared keyboard object's
  `onkeydown`/`onkeyup` to `null` while a paste was being simulated. But
  pressing a paste shortcut with modifier keys (e.g. Ctrl+Shift+V) means
  Control and Shift are pressed *before* "v" - those keydowns aren't
  paste shortcuts themselves, so they were never intercepted, and
  reached Guacamole's own keyboard handling completely normally,
  including its internal timer for tracking held keys. When that timer
  later tried to call `onkeyup` and found `null` instead of a function,
  it crashed outright inside Guacamole's own library code - corrupting
  its internal keyboard state for the rest of the session, which is
  exactly why paste (and general typing reliability) degraded after the
  first attempt and never recovered without reconnecting. Fixed by using
  harmless no-op functions instead of `null`, so a late call from
  Guacamole's own internal timer is absorbed safely instead of crashing.
  Confirmed directly: reproduced the exact error message pattern from
  the reported crash, and confirmed it no longer occurs with this fix.

## [1.12.2] - 2026-08-23

### Fixed
- SSH paste worked once, then stopped working until reconnecting.
  Confirmed the actual cause with direct diagnostic evidence rather than
  guessing again: an SSH terminal's own cursor/selection handling
  occasionally fires a spurious "clipboard changed" report containing
  nothing but a newline - not a deliberate copy by the person using it.
  That was being blindly synced to the browser's clipboard, silently
  overwriting whatever had actually been copied moments earlier with an
  empty value. The next paste attempt then correctly pasted exactly
  that - nothing - which looked like paste had simply stopped working.
  Now ignores empty/whitespace-only clipboard reports from the remote
  side entirely, for both protocols - nobody ever deliberately copies
  nothing, so this can only prevent the problem, never discard a real
  copy.

## [1.12.1] - 2026-08-23

### Fixed
- Copy/paste didn't work in SSH sessions, introduced in 1.12.0. Cause:
  the fix forwarded a literal Ctrl+V keystroke to the terminal, on the
  assumption that would work like it does on Windows - but Ctrl+V isn't
  a paste shortcut in a standard shell at all; it's traditionally an
  entirely different readline control character. Now correctly
  simulates Shift+Insert instead, the standard paste shortcut across the
  xterm/Linux terminal family and what Guacamole's own SSH handling
  recognizes for pasting from its synced clipboard. RDP sessions are
  unaffected - still the same Ctrl+V sequence as before.

## [1.12.0] - 2026-08-23

### Added
- SSH connections, alongside RDP - pick it from a new Protocol dropdown
  when adding or editing a connection. Password authentication only for
  now, no private key support yet. RDP-specific fields (domain, security
  mode, color depth, certificate validation) hide themselves
  automatically when SSH is selected, and the port defaults to 22
  instead of 3389. The connect-time credential prompt and Ctrl+Alt+Del
  button both adapt correctly per session protocol.
- Deliberately, SSH connections never fall back to the account's saved
  default credentials in ⚙️ Settings, even if some are configured -
  those are explicitly the account's *RDP* defaults, an unrelated
  identity for most real setups. Confirmed directly: generated a real
  session token for an SSH connection with an RDP default password set
  on the account, and verified the decrypted token correctly has no
  credentials at all rather than silently reusing the RDP default.
- Existing connections are entirely unaffected and need no changes -
  they're correctly treated as RDP, exactly as before this feature
  existed, whether or not they have an explicit protocol saved.

## [1.11.2] - 2026-08-23

### Fixed
- Pasting would intermittently spam a burst of repeated "v" characters
  into the remote session until manually interrupted. Cause: holding
  Ctrl+V down even slightly longer than instantaneous - completely
  normal, not a mistake - triggers the browser's own native key-repeat,
  firing additional keydown events every ~30-50ms for as long as it's
  held. Nothing distinguished those from a genuine fresh keypress, so
  each one independently ran the full paste-handling sequence again,
  sending its own simulated Ctrl+V to the remote - multiple overlapping
  paste sequences landing in quick succession, which is what actually
  produced the repeated characters. Explains why it was intermittent:
  it only happened on presses that happened to last past the browser's
  key-repeat threshold. Fixed by ignoring auto-repeated keydown events
  for this shortcut specifically, using the standard KeyboardEvent.repeat
  property built for exactly this.

## [1.11.1] - 2026-08-20

### Fixed
- Buttons were nearly invisible on the Light, Windows 11, and Windows 10
  themes - Connect, Sort, Select, tag filter chips, kebab menus, and
  most footer buttons, all using the same button style throughout the
  app. Cause: that style was designed for the original dark theme, where
  light-colored text and borders read clearly - on a light background,
  it's light-on-light. Windows XP was accidentally unaffected, since it
  already gives every button a distinct visible background. Fixed for
  all three affected themes.

## [1.11.0] - 2026-08-20

### Added
- Themes: Dark (unchanged, the original default), Light, Windows 11,
  Windows 10, and Windows XP. Selectable from a new dropdown in ⚙️
  Settings → Appearance, applies immediately, and is saved per account -
  follows you to any device you sign in from. The three Windows-styled
  themes aim for genuine period character (Windows 11's rounded corners
  and Mica-like surfaces, Windows 10's flatter and sharper chrome, XP's
  iconic Luna blue title-bar gradient and beveled buttons) rather than
  just three recolors of the same look. Existing accounts default to
  Dark and see no change until someone actively picks something else.

## [1.10.0] - 2026-08-20

### Added
- ⛶ Fullscreen button in the session toolbar, next to Ctrl+Alt+Del. Fills
  the screen with that session; move the mouse to the top edge to reveal
  a thin, auto-hiding bar with an Exit fullscreen button (Esc also always
  works, as usual). The RDP session's resolution renegotiates to match
  automatically, both entering and leaving.
- Open session tabs can now be dragged left or right to reorder them.
  The ☰ Connections tab always stays fixed on the far left and can't be
  dragged or displaced - only the open session tabs reorder among
  themselves.

## [1.9.2] - 2026-08-20

### Fixed
- The 🛡️ Admin → 🖥️ Active sessions table required horizontal scrolling
  to reach the "Force disconnect" button - the same class of problem
  fixed for the admin user table back in 1.5.1, this time in a
  different table: long SSO email usernames and long FQDN hostnames
  pushed a plain table wider than its modal, with nothing to stop it.
  Switched to a fixed-width table layout with ellipsis truncation (full
  value still available by hovering) on the two columns most likely to
  contain long values, so this can't happen again regardless of how
  long any future username or hostname is.

## [1.9.1] - 2026-08-20

### Fixed
- Uploading a file over the per-file size limit showed a generic
  "Something went wrong" instead of saying what actually happened - the
  underlying error was reaching the app's catch-all error handler
  instead of being recognized for what it was. Now returns a specific
  "File exceeds the Xgb per-file limit" message. A separate, similar fix
  now gives a clear "server has run out of disk space" message instead
  of the same generic error, if the server's disk actually fills up
  mid-upload.
- Raised the per-file limit itself from 1GB to 10GB - OS deployment
  images, WIM files, and installer packages routinely exceed the
  original limit.

## [1.9.0] - 2026-08-20

### Added
- A progress bar for uploads to the shared drive, showing a running "X
  of Y uploaded" count instead of a blank wait with no feedback.

### Fixed
- Large shared-drive uploads that intermittently failed partway through
  - working sometimes, timing out other times. The actual cause: Node's
  default request timeout is 5 minutes, which a large file can easily
  exceed on anything but a fast connection - not a UI issue, a real
  server-side timeout aborting the request mid-upload. Removed for this
  app specifically, since it's self-hosted for a known set of people
  rather than a public API that benefits from a strict ceiling here.
  The 1GB per-file limit is unchanged. Uploading uses XMLHttpRequest
  instead of fetch() now too, since fetch has no upload-progress event
  at all - needed for the progress bar above to show real progress
  rather than a fake animation.

## [1.8.0] - 2026-08-20

### Changed
- Sharing multiple connections at once (via Select mode) now uses the
  same proper username dropdown as sharing a single connection, instead
  of a numbered text prompt asking you to type "1", "2", "3"...
- Adding tags - both to a single connection and to several at once -
  now has a small dropdown of tags already in use elsewhere, so you can
  pick an existing one instead of retyping its exact spelling. Typing a
  brand new tag still works exactly as before; the dropdown is purely an
  added shortcut, not a restriction. Bulk-tagging also moved out of a
  plain text prompt into a proper modal with the same dropdown.

## [1.7.1] - 2026-08-20

### Fixed
- SSO accounts no longer see local credential controls that don't apply
  to them: the username in the top bar is no longer a change-password
  button (their internal password is a random placeholder they never
  saw), and the 🔐 2FA button is hidden (app 2FA only ever applies at
  local login, which SSO accounts never use - their MFA policy lives in
  Entra). Both are also enforced server-side, not just hidden.
- The admin panel no longer offers "Reset password" on SSO accounts,
  and the backend rejects it outright - setting a local password on an
  SSO account would quietly create a second way in that Entra doesn't
  control, including for someone who's since been removed from Entra.
  SSO accounts now show a small "SSO" badge in the user list so it's
  clear at a glance why.

## [1.7.0] - 2026-08-20

### Added
- **Role-based access control** - four roles (Admin, Helpdesk, Auditor,
  User) replacing the old strict admin-or-not binary. Helpdesk can reset
  passwords, unlock accounts, and manage active sessions without also
  getting account deletion, role changes, 2FA resets, or AD/SSO/backup
  configuration access. Auditor can view the audit log and active
  sessions without being able to change anything. The admin panel only
  shows the specific actions a given role can actually perform. The
  last remaining admin still can't be changed to any other role or
  deleted, the same protection that existed before for the old
  admin/not-admin toggle.
- Existing installations upgrade automatically with no migration step -
  accounts that predate this feature (which only ever had the old
  is_admin flag, no role field) are correctly read as Admin or User
  based on that flag, exactly as before.

## [1.6.2] - 2026-08-20

### Fixed
- The connect-time credential prompt (1.6.0) wasn't showing up even after
  clearing both a connection's own password and the account's default
  password. Cause: the app checked a cached copy of the account's default
  credential status that was only ever fetched once, at page load, and
  never refreshed afterward - so clearing the default password via
  Settings had no effect on that check until a full page reload. Fixed
  by updating the cached status immediately after saving Settings,
  instead of only at page load.

## [1.6.1] - 2026-08-20

### Added
- A "Clear the saved default password" checkbox in ⚙️ Settings, when one
  is currently saved - the same gap that existed for connection-level
  passwords before 1.2.1 also existed for the account-level default,
  since leaving the field blank there only ever preserved whatever was
  already saved, with no way to actually remove it. Useful for anyone
  who'd rather not have a default password saved at all and prefers
  being prompted at connect time instead (1.6.0).

## [1.6.0] - 2026-08-20

### Added
- A connect-time credential prompt for connections with no saved
  username/password and no account-level defaults either - previously
  this would silently connect with no credentials at all, leaving the
  remote machine's own login screen to handle it inside the session.
  Useful for anyone who'd simply rather not save credentials in the app
  at all. Whatever's entered is used for that one connection attempt
  only and is never saved anywhere - not to the connection, not to the
  account's defaults.

### Changed
- The session-token endpoint (`POST /api/connections/:id/token`) changed
  from GET to POST, to safely accept these one-time credentials in the
  request body rather than a query string. This is an internal endpoint
  only ever called by this app's own frontend, so this has no impact on
  anything else.

## [1.5.1] - 2026-08-20

### Fixed
- The admin panel's user table required horizontal scrolling to see all
  the action buttons - a side effect of SSO accounts naturally using
  full email addresses as usernames (significantly longer than typical
  short usernames), combined with Bootstrap's button group component,
  which deliberately never wraps onto a new line by design. Switched to
  a wrapping button layout and widened the panel slightly, so this can no
  longer happen regardless of username length or how many action buttons
  a given row has.

## [1.5.0] - 2026-08-20

### Added
- **True single sign-on with Microsoft Entra ID** - people can sign in
  with their existing Microsoft account instead of a separate
  app-specific password. Unlike an earlier, reverted attempt at
  AD-based login, this app never handles credentials directly at all -
  authentication happens entirely on Microsoft's own login page, and this
  app only ever receives a signed token back. Uses `openid-client`
  (actively maintained) with the standard authorization code + PKCE flow.
  Local login always stays fully available regardless of this setting,
  for everyone - SSO is additive, never a replacement, and a single
  admin-panel toggle can disable it instantly if needed. First-time SSO
  logins auto-provision a local account (non-admin by default), matched
  to the person's stable Entra identity rather than just their email.
  SSO logins skip this app's own mandatory 2FA, trusting whatever MFA
  policy the organization already enforces in Entra instead.

## [1.4.0] - 2026-08-03

### Added
- **2FA recovery codes** - a set of 8 one-time codes shown once right
  after 2FA setup completes, letting you log in without your
  authenticator app if you ever lose access to it, without needing an
  admin to reset your 2FA. Stored as bcrypt hashes, never in plaintext,
  same treatment as passwords. Existing accounts can generate their own
  first batch anytime from ⚙️ 2FA, since there's no way to retroactively
  show codes that should have been shown at original setup time.

## [1.3.0] - 2026-08-03

### Added
- **⌨️ Ctrl+Alt+Del** button in the session toolbar, next to Screenshot -
  sends that key combination to the remote session by simulating it
  directly, since it's intercepted by the operating system itself and
  can never be captured as a real browser keypress.

## [1.2.3] - 2026-08-03

### Fixed
- Copying text *out of* a session (remote-to-host direction) didn't work
  at all - a genuine JavaScript bug introduced in 1.0.2's echo-detection
  fix, referencing a `session` variable that was never actually declared
  in that scope, throwing an uncaught exception on every single attempt
  before it ever got to writing anything to the host clipboard. Fixed by
  correctly fetching the session object the same way every other part of
  this code already does.

## [1.2.2] - 2026-08-03

### Fixed
- Pasting into a session could paste content twice in a row. Root cause:
  the previous fixes only ever intercepted the single 'V' keydown event
  of a Ctrl+V press, then separately replayed a full Ctrl+V sequence
  afterward - but the Control keydown that precedes it, and the V/Control
  keyup events that follow it, were all still being forwarded to the
  remote session completely normally the whole time. That meant the
  remote machine could receive an overlapping, inconsistent mix of the
  user's real key signals and the separately-simulated ones at the same
  time. Reworked to suppress ALL keyboard forwarding for the entire
  duration of handling a paste, not just the one keystroke, so nothing
  from the user's real keypresses can reach the remote session while a
  clean, single, self-contained Ctrl+V sequence is being sent on its
  behalf - then resumes normal forwarding immediately after.

## [1.2.1] - 2026-08-03

### Added
- A "Clear the saved password" checkbox now appears when editing a
  connection that has its own saved password - previously there was no
  way to actually remove one once set, since leaving the password field
  blank always preserved whatever was already saved. Checking this box
  and saving clears it, so the connection falls back to the account's
  default credentials.

## [1.2.0] - 2026-08-03

### Added
- Editing a connection now shows whether it has its own saved password,
  or whether it's currently falling back to your default credentials -
  there was previously no way to tell the difference, since the password
  field always appeared blank either way. The real password is still
  never sent back or displayed, even masked - only a status indicator.

## [1.1.0] - 2026-07-29

### Added
- **📷 Screenshot** button in the session toolbar, next to Files - captures
  the current session at full resolution and saves it as a PNG. Opens a
  real native "Save As" dialog in Chrome/Edge (via the File System Access
  API); falls back to a normal download in browsers without that support.

## [1.0.3] - 2026-07-29

### Fixed
- A third clipboard issue: even after 1.0.1/1.0.2, pasting could still
  paste a stale value on the first attempt, with a correct paste on a
  second attempt shortly after. The 1.0.1 fix guaranteed the clipboard
  update and the simulated keypress happen in the right *JavaScript*
  execution order, but never accounted for the real time that update
  still needs to travel browser -> guacd -> RDP protocol -> the remote
  machine's own OS clipboard - the simulated keypress could still reach
  the remote session and trigger its native paste before the update had
  actually landed there. Added a short, deliberate delay between pushing
  the clipboard update and simulating the keypress, giving that round-trip
  time to genuinely complete first.

## [1.0.2] - 2026-07-29

### Fixed
- A second clipboard issue, distinct from the 1.0.1 fix: pasting into a
  session would sometimes paste an *older* value that had previously been
  copied *from* the remote session, rather than what was just copied on
  the host - and pasting a second time (without copying anything new)
  would then paste the correct value. The likely cause: RDP clipboard
  redirection can echo back a change notification for content this app
  itself just pushed into the remote session, and if that echo arrived
  after the user had already copied something new on their own host in
  the meantime, it would silently overwrite that fresh copy with the
  stale, already-pasted value. Fixed by tracking what was most recently
  pushed to the remote session and ignoring the next incoming
  notification if it's an exact echo of that, while still syncing
  anything genuinely new copied inside the session.

## [1.0.1] - 2026-07-29

### Fixed
- Clipboard paste into a session was unreliable ("sometimes works,
  sometimes pastes the last thing copied") - caused by a genuine race
  condition, not a browser permission issue: the app's keyboard-forwarding
  mechanism and its clipboard-sync mechanism both independently reacted to
  Ctrl+V, and the literal keystroke forwarding (fast, synchronous) almost
  always reached the remote machine before the clipboard content
  (asynchronous) had actually finished updating there - so the remote
  machine pasted whatever was already in its clipboard buffer from the
  last successful sync. Fixed by intercepting the keystroke before it's
  forwarded, updating the remote clipboard first, and only then manually
  simulating the actual keypress once that update is confirmed complete.

## [1.0.0] - 2026-07-29

First release. A self-hosted, browser-based RDP gateway with full Active
Directory integration and Windows-tool-grade security hardening.

### Core RDP gateway
- Browser-based RDP sessions via guacamole-lite/guacd - no client software needed
- Multi-tab sessions with background persistence, auto-fit resizing, bidirectional clipboard
- Per-user default RDP credentials, with per-connection overrides (username, password, domain)
- Automatic hostname suffix appending, connection notes and tags
- Per-connection reachability indicator (TCP check) with hover history and a live uptime trend, refreshed automatically in the background every 5 minutes
- Per-connection thumbnail previews, captured automatically during sessions
- Shared file drive per user for transferring files into/out of RDP sessions
- Bulk actions (tag, share, delete) across multiple connections at once
- Export/import connection lists (passwords never included)
- Share a connection directly with a teammate (no password included)

### Active Directory integration
- Browse and import servers/workstations directly from AD by OU, dual-pane folder browser
- Full certificate validation for LDAPS (CA certificate support, with an explicit
  opt-out for environments that can't provide one)
- Uses `ldapts` (actively maintained) rather than the archived `ldapjs`

### Security
- Mandatory two-factor authentication (TOTP) for every account
- Account lockout after repeated failed attempts, resistant to distributed
  (multi-IP) attacks, independent of IP-based rate limiting
- CSRF protection (double-submit cookie) on every state-changing request
- Timing-safe login - response time doesn't reveal whether a username exists
- Encrypted secrets at rest (RDP passwords, AD bind password, TOTP secrets)
- Global error handler - internal errors never leak to the client
- HTTPS-only, with support for your own real (e.g. wildcard) certificate
- Helmet security headers, `SameSite` session cookie
- Non-root Docker container
- Full audit log - every login attempt, every RDP connection, and every
  sensitive admin action (password resets, 2FA disables, deletions,
  AD/backup configuration changes)

### Administration
- Full admin panel: user management, registration toggle, active session
  monitoring (with force-disconnect), audit log viewer
- Automated backups (scheduled or on-demand) with configurable retention,
  downloadable from the admin panel
- Dependabot configured for automatic dependency update PRs

### Setup
- One-click setup scripts for Windows and macOS/Linux (WSL2/Docker handling included)
- Self-signed HTTPS certificate generated automatically on first run
