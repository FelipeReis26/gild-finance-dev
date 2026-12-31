// The server side of sync, on Supabase: the person's vault (wrapped data key)
// and their encrypted rows. Row Level Security keeps each person to their own.
const PAGE = 1000

export function createRemote(client) {
  return {
    async getVault() {
      // every column, so the 2.10 ones (wrap and the recovery key) come too
      const { data, error } = await client.from('gild_vaults').select('*').maybeSingle()
      if (error) throw error
      return data
    },
    async saveVault(vault) {
      const { error } = await client.from('gild_vaults').upsert(vault)
      if (error) throw error
    },
    // Changes some columns of the person's own vault row, leaving the rest.
    async updateVault(patch) {
      const { data: auth } = await client.auth.getUser()
      const { error } = await client.from('gild_vaults').update(patch).eq('user_id', auth.user.id)
      if (error) throw error
    },
    async countRecords() {
      const { count, error } = await client.from('gild_records').select('id', { count: 'exact', head: true }).eq('deleted', false)
      if (error) throw error
      return count || 0
    },
    async pull(cursor) {
      const all = []
      let from = cursor
      for (;;) {
        const { data, error } = await client
          .from('gild_records')
          .select('k, id, iv, data, deleted, client_ts, seq')
          .gt('seq', from)
          .order('seq', { ascending: true })
          .limit(PAGE)
        if (error) throw error
        all.push(...data)
        if (data.length < PAGE) return all
        from = data[data.length - 1].seq
      }
    },
    async push(rows) {
      const { error } = await client.rpc('gild_push', { rows })
      if (error) throw error
    },
    async deleteAll() {
      const { data: auth } = await client.auth.getUser()
      const { error } = await client.from('gild_records').delete().eq('user_id', auth.user.id)
      if (error) throw error
    }
  }
}
