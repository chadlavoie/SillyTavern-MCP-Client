An extension of [MCP](https://modelcontextprotocol.io/introduction) for [SillyTavern](https://docs.sillytavern.app/). A possible solution of https://github.com/SillyTavern/SillyTavern/issues/3335

> **⚠️ Important:** This extension requires the [SillyTavern MCP Server plugin](https://github.com/chadlavoie/SillyTavern-MCP-Server) to be installed first!

> Make sure you only installing trusted MCP servers.

![manage tools](images/manage_tools.png)

## Character access

Install both matching forks, restart SillyTavern and reload the page. Keep only one copy of each plugin installed. Enable function calling in AI Response Configuration and enable MCP under Extensions.

1. Open **Extensions → MCP Settings → Manage Tools**.
2. Expand **Character access** under a server. Check the desired individual cards and choose **Save access**.
3. Enable the server and the individual tools you want it to offer. Start a new message in a solo chat with an authorized character.
4. To revoke access, uncheck the character and save. Clear all selections to block everyone.

**Upgrade behavior** — Existing and new servers deny access until configured. Missing, malformed and empty lists give no access. There is no wildcard, group chat or role support. The existing per-tool switches apply to every allowed card on that server. The client and server must both be updated. An old server cannot enforce permissions.

The server saves exact, case-sensitive avatar filenames in the user's `mcp_settings.json`. You can also include the list when adding a server.

```json
{
  "mcpServers": {
    "example": {
      "type": "streamableHttp",
      "url": "http://localhost:3000/mcp",
      "allowedCharacters": ["Navigator.png"]
    }
  }
}
```

Display names can repeat. A renamed file needs a new grant. **Remove old grants before replacing or reusing a filename** because permission follows that filename. Review entries marked “Missing card” and remove any obsolete ones.

### Scope and limitations

The trusted SillyTavern client requests a five-minute grant for the solo chat when building the model's tool list. The plugin checks the user's card file and server permissions. It checks them again at dispatch, along with the chat, grant, server and tool state. The model receives no grant token. Changing chats, stopping generation or saving permissions clears the client's active grant. Already dispatched actions cannot be recalled.

The authenticated browser reports the active chat. A person or extension with access to the same authenticated session can change settings or request another grant. Only install trusted extensions and MCP servers. Permission controls which tools a character can invoke. It cannot prevent disclosure through existing chat history, or control what an authorized tool does. Keep device restrictions, duration limits and rate limits at the endpoint.

### Development

Use Node.js 22 or later. Run `npm ci`, `npm run build` and `npm test`. Commit the generated files in `dist` with source changes. The server test uses a local echo process and temporary settings.

## Installation

**Prerequisites:**
1. **Install the MCP Server plugin first** - Go to [SillyTavern MCP Server](https://github.com/chadlavoie/SillyTavern-MCP-Server) and install it

**Then install this client extension:**
1. Install via the SillyTavern extension installer:

```txt
https://github.com/chadlavoie/SillyTavern-MCP-Client
```
2. Install MCP servers via extension menu.
3. Enable `Enable function calling` in sampler settings.

## Demo

https://github.com/user-attachments/assets/659c5112-c2d0-425d-a6fc-e4b47b517066

## Example JSONs

### stdio
```json
{
  "mcpServers": {
    "name": {
      "command": "npx ...",
      "type": "stdio",
      "env": {
        "CUSTOM_ENV": "value"
      }
    }
  }
}
```

### SSE
```json
{
  "mcpServers": {
    "name": {
      "url": "http://0.0.0.0:3000/sse",
      "type": "sse"
    }
  }
}
```

### Streamable HTTP
```json
{
  "mcpServers": {
    "name": {
      "url": "http://0.0.0.0:3000/mcp",
      "type": "streamableHttp",
      "headers": {
        "Authorization": "Bearer sk-..."
      }
    }
  }
}
```

Use `headers` for any HTTP MCP server that requires authentication. LiteLLM-compatible servers usually expect the key in the `Authorization` header with the `Bearer ` prefix.

## FAQ

### I'm getting "MCP Server plugin not found" error
This means you haven't installed the required [SillyTavern MCP Server plugin](https://github.com/chadlavoie/SillyTavern-MCP-Server) yet. Install it first, restart SillyTavern, then try again.

### Where can I find more servers?
[Check out the server list](https://github.com/punkpeye/awesome-mcp-servers).

### I need to change the server configuration, how can I do that?
Press `Settings` button to open location of `mcp_settings.json` with your File Explorer. Edit the file. Disconnect and reconnect via `Enable Server` tickbox.

### I'm getting an error when I try to connect to the MCP server.
Check out SillyTavern console for more information. Possible errors:
- Read twice the readme of MCP server.
- Missing arguments.
- Invalid `env` param. You might need to set the API key if it's required.
