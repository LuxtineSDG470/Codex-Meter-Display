# Codex Meter

Unofficial Windows Stream Deck plugin by LuxtineSDG470. Not affiliated with OpenAI or Elgato. Requires Stream Deck 7.6 or later and a supported local Codex installation signed in to your account. No API key required. Displays quota percentages, countdowns and reset times. Settings are per key.

The plugin queries the local Codex app-server for rate limits. It does not intentionally transmit telemetry or store authentication tokens. Codex itself communicates with its service. Custom backgrounds and settings are stored by Stream Deck.

MIT license. Marketplace submission and live Windows validation pending.

## Installation and upgrade
Install the packaged plugin with Stream Deck on Windows, then add the Remaining 5h + Week action. Sign in through Codex itself. This release changes the plugin ID from codexremaining to codexmeter: recreate existing keys and their settings before removing the old plugin.

## Windows build 2.2.4
Extract the entire ZIP and run build.cmd. Internet access is required. If Node 24+, npm or npx is missing, the build downloads portable Node 24 into Windows Temp, verifies the archive checksum and executable signature and uses it only for this build. It installs the SDK locally, tests registration, validates and packs with the Elgato CLI. No automatic plugin installation or upload. SDK registration and CLI packaging passed. Hardware testing remains pending.

