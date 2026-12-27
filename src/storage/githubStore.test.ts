import { afterEach, describe, expect, it, vi } from 'vitest'
import { createVisit, deserialize, serialize, type Visit } from '../domain/visit'
import { syncVisits, uploadPhoto, verifyRepository } from './githubStore'

const config = { repository: 'someone/data', token: 'dummy' }
const visit = (brewery: string) =>
  createVisit({ prefectureId: 'akita', brewery, status: 'visited', visitedOn: '', sake: '', memo: '', photos: [] })
const encode = (text: string) => Buffer.from(text).toString('base64')
const names = (visits: Visit[]) => visits.map((v) => v.brewery).sort()

/** GitHub の contents API のうち、sha による競合の検出までを再現する */
const fakeGitHub = (initial?: Visit[]) => {
  const state = {
    json: initial && serialize(initial),
    revision: 1,
    puts: 0,
    beforePut: undefined as (() => void) | undefined,
  }
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const sha = () => (state.json === undefined ? undefined : `sha-${state.revision}`)
    if (init.method !== 'PUT') {
      return state.json === undefined
        ? new Response('{}', { status: 404 })
        : Response.json({ sha: sha(), content: encode(state.json), encoding: 'base64' })
    }
    state.puts++
    state.beforePut?.()
    state.beforePut = undefined
    const body = JSON.parse(init.body as string) as { sha?: string; content: string }
    if (body.sha !== sha()) return new Response('{}', { status: 409 })
    state.json = Buffer.from(body.content, 'base64').toString()
    state.revision++
    return Response.json({})
  })
  return state
}

afterEach(() => vi.unstubAllGlobals())

describe('syncVisits', () => {
  it('ファイルがなければ作る', async () => {
    const github = fakeGitHub()
    await syncVisits(config, [visit('手元酒造')])
    expect(names(deserialize(github.json!))).toEqual(['手元酒造'])
  })

  it('両方の記録を統合する', async () => {
    const github = fakeGitHub([visit('遠隔酒造')])
    const merged = await syncVisits(config, [visit('手元酒造')])
    expect(names(merged)).toEqual(['手元酒造', '遠隔酒造'].sort())
    expect(deserialize(github.json!)).toEqual(merged)
  })

  it('差がなければ書き込まない', async () => {
    const visits = [visit('同じ酒造')]
    const github = fakeGitHub(visits)
    await syncVisits(config, visits)
    expect(github.puts).toBe(0)
  })

  it('書き込みが競合したら、読み直して統合する', async () => {
    const github = fakeGitHub([])
    github.beforePut = () => {
      github.json = serialize([visit('割込酒造')])
      github.revision++
    }
    const merged = await syncVisits(config, [visit('手元酒造')])
    expect(names(merged)).toEqual(['割込酒造', '手元酒造'].sort())
    expect(github.puts).toBe(2)
  })

  it('GitHub 上のデータが壊れていたら、上書きせずに止める', async () => {
    const github = fakeGitHub([])
    github.json = '{"broken":true}'
    await expect(syncVisits(config, [visit('手元酒造')])).rejects.toThrow()
    expect(github.puts).toBe(0)
  })
})

describe('uploadPhoto', () => {
  const respond = (...statuses: number[]) => {
    const fetch = vi.fn(async () => new Response('{}', { status: statuses.shift() }))
    vi.stubGlobal('fetch', fetch)
    return fetch
  }
  const upload = () => uploadPhoto(config, 'id', new Blob(['x']))

  it('他の書き込みと重なったら、やり直す', async () => {
    const fetch = respond(409, 201)
    await upload()
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('既に送信済みなら成功とみなす', async () => {
    respond(422, 200)
    await expect(upload()).resolves.toBeUndefined()
  })

  it('権限がなければエラーにする', async () => {
    respond(403)
    await expect(upload()).rejects.toThrow('権限')
  })
})

describe('verifyRepository', () => {
  it('公開リポジトリは受け付けない', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ private: false }))
    await expect(verifyRepository(config)).rejects.toThrow('公開リポジトリ')
  })
})
