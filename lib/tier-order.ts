// Older ratings have no position. Preserve their catalog order until the first move.
type Tier = { rank: string; position?: number }
export function orderTier(
  catalog: string[], rows: Record<string, Tier>, uid: string, track: string, rank: string, before?: string | null
) {
  const type = track.match(/(op|ed)\d+$/)?.[1]
  const path = (id: string) => 'tiers/' + id + '~' + uid
  const position = (id: string) => rows[path(id)]?.position ?? Number.MAX_SAFE_INTEGER
  const list = catalog.filter(id => id !== track && id.match(/(op|ed)\d+$/)?.[1] === type && rows[path(id)]?.rank === rank)
    .sort((a, b) => position(a) - position(b))
  const index = before == null ? list.length : list.indexOf(before)
  if (index === -1 || !type) return null
  list.splice(index, 0, track)
  return list.map((id, position) => ({ path: path(id), rank, position }))
    .filter(item => item.position !== rows[item.path]?.position || item.rank !== rows[item.path]?.rank)
}
