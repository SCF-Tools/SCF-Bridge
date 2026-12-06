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
configured channel. For officer chat, deny **View Channel** to `@everyone` and grant access only to the intended people.
Discord channel access controls who can relay from Discord in this skeleton.

`npm run dev` runs the TypeScript entry point with file watching. For a compiled run, use `npm run build` and then
`npm start`. `npm run check` checks types, and `npm test` runs offline tests.

Discord-to-Minecraft messages are sent as a single guild or officer command. Text beyond the 1.8.9 chat limit
is truncated. While a destination is offline, the relay skips delivery. A normal Minecraft disconnect triggers
a reconnect after ten seconds. A Hypixel kick pauses reconnects until the bridge is restarted.

## Add an approach

Register an object with a unique `id` and one `handleEvent` function in `src/index.ts`. Use the event’s `type`
to select what to handle. An approach can optionally expose `beforeDispatch` and return `{ cancel: 'reason' }`.
The dispatcher awaits all hooks in registration order. A hook error cancels the event unless it was already
cancelled. The first cancellation remains in effect.

Every approach receives the finalized event and decides how to handle it. Transport handlers skip cancelled
messages. The dispatch result contains the event metadata, the `results` map keyed by approach ID
(`processed`, `skipped`, or `error`), and an `errors` list with the approach and phase for each exception.
For Minecraft, `processed` means the chat command was submitted to Mineflayer.

The JavaScript sources are retained for migration reference. The TypeScript entry point runs Discord and
Minecraft with local configuration. SCF API integrations and additional features can be migrated as separate approaches.
