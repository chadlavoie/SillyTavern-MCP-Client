import { endGeneration, invocationContext, saveCharacters, shouldOffer, startGeneration } from '../src/permissions.js';
import { MCPClient } from '../src/mcp-client.js';

const context = {
  extensionSettings: { mcp: { enabled: true } },
  characters: [{ name: 'Sam', avatar: 'Sam.png' }, { name: 'Sam', avatar: 'Sam2.png' }],
  characterId: 0,
  chatId: 'test',
  groupId: null as string | null,
  getRequestHeaders: () => ({}),
  registerFunctionTool: jest.fn(),
};
const post = jest.fn();
const begin = () => startGeneration('normal', {}, false);
const allowed = { token: 'grant', servers: ['local'] };
const ok = (data: unknown) => ({ ok: true, json: async () => data });

beforeEach(() => {
  Object.assign(globalThis, { SillyTavern: { getContext: () => context }, fetch: post });
  Object.assign(context, { characterId: 0, chatId: 'test', groupId: null });
  post.mockReset().mockResolvedValue(ok(allowed));
});
afterEach(endGeneration);

test('one authorization covers prompt sizing and all tools, only on listed servers', async () => {
  begin();
  expect(() => invocationContext('local')).toThrow();
  expect(await Promise.all([shouldOffer('local'), shouldOffer('other')])).toEqual([true, false]);
  expect(await shouldOffer('local')).toBe(true);
  expect(post).toHaveBeenCalledTimes(1);
  expect(invocationContext('local')).toEqual({ avatar: 'Sam.png', chatId: 'test', groupId: null, token: 'grant' });
  expect(() => invocationContext('other')).toThrow();
});

test('reject chat changes, including cards with identical names', async () => {
  begin();
  await shouldOffer('local');
  context.characterId = 1;
  expect(() => invocationContext('local')).toThrow();
  context.characterId = 0;
  context.chatId = 'elsewhere';
  expect(() => invocationContext('local')).toThrow();
  endGeneration();
  context.chatId = 'test';
  expect(await shouldOffer('local')).toBe(false);
});

test('no permission request outside solo generations', async () => {
  expect(await shouldOffer('local')).toBe(false);
  startGeneration('normal', {}, true);
  expect(await shouldOffer('local')).toBe(false);
  startGeneration('quiet', {}, false);
  expect(await shouldOffer('local')).toBe(false);
  context.groupId = 'group';
  begin();
  expect(await shouldOffer('local')).toBe(false);
  context.groupId = null;
  context.characterId = 99;
  begin();
  expect(await shouldOffer('local')).toBe(false);
  expect(post).not.toHaveBeenCalled();
});

test('late responses cannot authorize a subsequent generation', async () => {
  begin();
  const pending = shouldOffer('local');
  begin();
  expect(await pending).toBe(false);
  expect(() => invocationContext('local')).toThrow();
  expect(post.mock.calls[1][0]).toMatch(/generations\/end$/);
});

test('saving revokes local access immediately, including a failed save', async () => {
  begin();
  await shouldOffer('local');
  post.mockResolvedValue({ ok: false, status: 403 });
  await expect(saveCharacters('local', [])).rejects.toThrow();
  expect(() => invocationContext('local')).toThrow();
});

test('old plugin replies fail closed', async () => {
  begin();
  post.mockResolvedValue(ok({}));
  expect(await shouldOffer('local')).toBe(false);
  expect(() => invocationContext('local')).toThrow();
});

test('registered action keeps authorization outside model-controlled arguments', async () => {
  post.mockResolvedValueOnce(ok([{ name: 'local', enabled: true, config: {} }]))
      .mockResolvedValueOnce(ok({})).mockResolvedValueOnce(ok([{ name: 'demo', _enabled: true }]));
  await MCPClient.handleTools(true);
  const tool = context.registerFunctionTool.mock.calls[0][0];
  begin();
  expect(await tool.shouldRegister()).toBe(true);
  post.mockResolvedValueOnce(ok({ result: 'ok' }));
  await tool.action({ generation: { avatar: 'Sam2.png' } });
  const body = JSON.parse(post.mock.calls[4][1].body);
  expect(body.generation.avatar).toBe('Sam.png');
  expect(body.arguments.generation.avatar).toBe('Sam2.png');
  endGeneration();
  await expect(tool.action({})).rejects.toThrow();
});
