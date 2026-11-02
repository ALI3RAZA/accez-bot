import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ok = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'hello' }] } }] }), { status: 200 })
const refused = (status: number) => new Response(JSON.stringify({ error: { code: status } }), { status })

/** Loads a fresh copy of the module with the given keys, so the "no credit" pause never leaks between tests. */
async function load(keys: { main?: string; backup?: string }) {
  vi.resetModules()
  vi.unstubAllEnvs()
  if (keys.main) vi.stubEnv('GEMINI_API_KEY', keys.main)
  if (keys.backup) vi.stubEnv('GEMINI_API_KEY_BACKUP', keys.backup)
  return import('../src/gemini.js')
}
const ask = (g: Awaited<ReturnType<typeof load>>) => g.generate({ system: 's', turns: [{ role: 'user', text: 'hi' }] })
const usedKeys = (f: ReturnType<typeof vi.fn>) => f.mock.calls.map((c) => (c[1] as RequestInit).headers as Record<string, string>).map((h) => h['x-goog-api-key'])

describe('main key first, backup key when the main one is refused', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

  it('uses only the main key while it works', async () => {
    fetchMock.mockImplementation(async () => ok())
    const g = await load({ main: 'main-key-0000000', backup: 'backup-key-000000' })
    await ask(g)
    expect(usedKeys(fetchMock)).toEqual(['main-key-0000000'])
  })

  it('answers with the backup key when the main key has no credit (402)', async () => {
    fetchMock.mockImplementation(async (_u, init) => ((init as RequestInit).headers as Record<string, string>)['x-goog-api-key'] === 'main-key-0000000' ? refused(402) : ok())
    const g = await load({ main: 'main-key-0000000', backup: 'backup-key-000000' })
    expect((await ask(g)).text).toBe('hello')
    expect(usedKeys(fetchMock)).toEqual(['main-key-0000000', 'backup-key-000000'])
  })

  it('does not hit the main key again for a while after a 402', async () => {
    fetchMock.mockImplementation(async (_u, init) => ((init as RequestInit).headers as Record<string, string>)['x-goog-api-key'] === 'main-key-0000000' ? refused(402) : ok())
    const g = await load({ main: 'main-key-0000000', backup: 'backup-key-000000' })
    await ask(g)
    fetchMock.mockClear()
    await ask(g)
    expect(usedKeys(fetchMock)).toEqual(['backup-key-000000'])
  })

  it('moves to the backup straight away when the main key is over its limit (429), without waiting', async () => {
    fetchMock.mockImplementation(async (_u, init) => ((init as RequestInit).headers as Record<string, string>)['x-goog-api-key'] === 'main-key-0000000' ? refused(429) : ok())
    const g = await load({ main: 'main-key-0000000', backup: 'backup-key-000000' })
    await ask(g)
    expect(usedKeys(fetchMock)).toEqual(['main-key-0000000', 'backup-key-000000'])
  })

  it('does not fall back on a bad request (400)', async () => {
    fetchMock.mockImplementation(async () => refused(400))
    const g = await load({ main: 'main-key-0000000', backup: 'backup-key-000000' })
    await expect(ask(g)).rejects.toMatchObject({ status: 400 })
    expect(usedKeys(fetchMock)).toEqual(['main-key-0000000'])
  })

  it('reports the failure when both keys are refused', async () => {
    fetchMock.mockImplementation(async () => refused(402))
    const g = await load({ main: 'main-key-0000000', backup: 'backup-key-000000' })
    await expect(ask(g)).rejects.toMatchObject({ status: 402 })
    expect(usedKeys(fetchMock)).toEqual(['main-key-0000000', 'backup-key-000000'])
  })

  it('works as before with only the main key', async () => {
    fetchMock.mockImplementation(async () => refused(402))
    const g = await load({ main: 'main-key-0000000' })
    await expect(ask(g)).rejects.toMatchObject({ status: 402 })
    expect(usedKeys(fetchMock)).toEqual(['main-key-0000000'])
  })
})
