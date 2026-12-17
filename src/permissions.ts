type Card = { avatar: string; name: string };
type ChatContext = ReturnType<typeof SillyTavern.getContext> & {
  characters: Card[];
  characterId?: number | string;
  chatId?: string;
  groupId?: string | null;
};

export function cards(): Card[] {
  return (SillyTavern.getContext() as ChatContext).characters.filter(card => card?.avatar);
}

function currentChat() {
  const ctx = SillyTavern.getContext() as ChatContext;
  if (!ctx.extensionSettings.mcp?.enabled || ctx.groupId !== null ||
      ctx.characterId == null || ctx.characterId === '' || !ctx.chatId) return;
  const avatar = ctx.characters[Number(ctx.characterId)]?.avatar;
  if (avatar) return { avatar, chatId: ctx.chatId, groupId: null };
}

type Chat = NonNullable<ReturnType<typeof currentChat>>;
type Grant = { token: string; servers: string[] };
type Generation = { chat: Chat; pending?: Promise<Grant | undefined>; grant?: Grant };
let active: Generation | undefined;

async function request(path: string, body: object) {
  const response = await fetch('/api/plugins/mcp/' + path, {
    method: 'POST',
    headers: SillyTavern.getContext().getRequestHeaders(),
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error('MCP permission request failed (' + response.status + ')');
  return response;
}

function release(token: string) {
  void request('generations/end', { token }).catch(() => console.warn('[MCP] Could not release generation'));
}

export function endGeneration() {
  const previous = active;
  active = undefined;
  if (previous?.grant) release(previous.grant.token);
}

export function startGeneration(type: string, _options: unknown, dryRun: boolean) {
  endGeneration();
  if (dryRun || ['quiet', 'impersonate', 'continue'].includes(type)) return;
  const chat = currentChat();
  if (chat) active = { chat };
}

function matches(generation: Generation) {
  const chat = currentChat();
  return generation === active && chat?.avatar === generation.chat.avatar && chat.chatId === generation.chat.chatId;
}

// SillyTavern asks once for token budgeting and again for the final request.
// Share a single lookup across both passes and all tools in this generation.
async function authorize(generation: Generation): Promise<Grant | undefined> {
  try {
    const response = await request('generations', generation.chat);
    const grant = await response.json();
    if (typeof grant?.token !== 'string' || !Array.isArray(grant.servers)) return;
    if (!matches(generation)) {
      release(grant.token);
      return;
    }
    generation.grant = grant;
    return grant;
  } catch (error) {
    console.warn('[MCP] No character access for this generation', error);
  }
}

export async function shouldOffer(server: string): Promise<boolean> {
  const generation = active;
  if (!generation || !matches(generation)) return false;
  generation.pending ??= authorize(generation);
  const grant = await generation.pending;
  return matches(generation) && !!grant?.servers.includes(server);
}

// Dispatch must never create a fresh grant for a previously hidden tool.
export function invocationContext(server: string) {
  if (!active || !matches(active) || !active.grant?.servers.includes(server)) {
    throw new Error('MCP character access denied or chat changed');
  }
  return { ...active.chat, token: active.grant.token };
}

export async function saveCharacters(server: string, allowedCharacters: string[]) {
  endGeneration();
  await request('servers/' + encodeURIComponent(server) + '/characters', { allowedCharacters });
}
