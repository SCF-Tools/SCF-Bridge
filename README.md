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
and uses its single `handleEvent(event, metadata)` function to select events by `type`. The relay accepts
any event schema with a string `type`. Use plain objects, arrays, and primitive values for event data.
Features can declare additional event types by extending the application’s `BridgeEvents` interface.

A `beforeDispatch(event, metadata)` hook receives a mutable draft. For example, narrow to `chat.message`, then
assign `event.author = 'LinkedName'`. Hooks may also return `{ event: replacement }` to replace the entire event,
including its type, or `{ cancel: 'reason' }` to cancel it. The dispatcher awaits hooks in registration order.
The first cancellation is preserved separately from the event. If a hook throws, its draft is discarded and the
event is cancelled if it was still active.

Every approach receives the finalized event concurrently and decides how to handle it. Chat transports skip cancelled
messages and their own emissions. The dispatch result contains the finalized event, cancellation, the `results` map keyed by approach ID
(`processed`, `skipped`, or `error`), and an `errors` list with the approach and phase for each exception.
For Minecraft, `processed` means the chat command was submitted to Mineflayer.

`relay.restart('minecraft')` rebuilds Minecraft, and `relay.restart()` rebuilds the full stack in the same process.
`relay.stop()` closes all approaches. The application handles `SHUTDOWN` after dispatch. An uncancelled event
with `flags.zombie: false` closes all approaches and exits with status 1 so an external supervisor can restart it.
