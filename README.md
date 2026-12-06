# SCF-Bridge

A TypeScript bridge for plain-text chat between Discord and Hypixel. Guild chat is required and officer chat is optional.

## Run locally

Use Node.js 22.18 or newer. Install dependencies with `npm ci`, then create a `.env` file with your test server settings.

```dotenv
discord_token=
discord_server=
discord_channel_guild=
discord_channel_officer=
minecraft_username=
```

Set `minecraft_username` to the Microsoft account email for a Minecraft Java account in the Hypixel guild.
Mineflayer prints Microsoft’s device sign-in instructions on the first run and caches authentication under
`auth-cache/`. Set `minecraft_auth_cache` to override that location.

Enable **Message Content Intent** for the Discord bot and grant it **View Channel** and **Send Messages** in each
configured channel.

`npm run dev` runs the TypeScript entry point with file watching. For a compiled run, use `npm run build` and then
`npm start`. Use `npm run check` to check types.

Discord-to-Minecraft messages are sent as a single guild or officer command. Text beyond the 1.8.9 chat limit
is truncated. While a destination is offline, the relay skips delivery. Disconnects and ordinary kicks trigger
a Minecraft reconnect after ten seconds. A detected Hypixel ban or mute emits `SHUTDOWN` with
`flags.zombie: true`, stopping Minecraft while Discord stays connected.

## Add an approach

Register a factory with a unique approach ID in `src/index.ts`. The approach can expose `start` and `stop`
and uses its single `handleEvent` function to select events by `type`. A `beforeDispatch` hook can return
`{ edit: { author: 'LinkedName' } }` or `{ cancel: 'reason' }`. Edits are visible to later hooks and handlers.
The dispatcher awaits hooks in registration order and preserves the first cancellation. A hook error cancels
the event if it was still active.

Every approach receives the finalized event concurrently and decides how to handle it. Transport handlers skip cancelled
messages. The dispatch result contains the event metadata, the `results` map keyed by approach ID
(`processed`, `skipped`, or `error`), and an `errors` list with the approach and phase for each exception.
For Minecraft, `processed` means the chat command was submitted to Mineflayer.

`relay.restart('minecraft')` rebuilds Minecraft, and `relay.restart()` rebuilds the full stack in the same process.
`relay.stop()` closes all approaches. An uncancelled `SHUTDOWN` with `flags.zombie: false` closes all approaches
and exits with status 1 so an external supervisor can restart the process.
