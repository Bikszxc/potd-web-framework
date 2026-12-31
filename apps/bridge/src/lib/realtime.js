// Calls onRow for each matching database change. Whenever the connection comes up, first
// time or after a drop, onConnected runs so features can pick up rows they missed.
export function subscribe(supabase, { table, event, onRow, onConnected }) {
  const channel = supabase
    .channel(`bridge:${table}`)
    .on('postgres_changes', { event, schema: 'public', table }, (payload) => {
      Promise.resolve(onRow(payload.new)).catch((err) => console.error(`[${table}] ${err.message}`));
    })
    .subscribe((status, err) => {
      if (status === 'SUBSCRIBED') {
        console.log(`[REALTIME] Listening to ${table}`);
        Promise.resolve(onConnected?.()).catch((e) => console.error(`[${table}] ${e.message}`));
      } else if (status !== 'CLOSED') {
        console.error(`[REALTIME] ${table}: ${status}${err ? ` (${err.message})` : ''}`);
      }
    });
  return () => supabase.removeChannel(channel);
}

// Moves a row from one state to the next. Only one caller can win, so a row that arrives
// through both realtime and catch-up is handled once.
export async function claimRow(supabase, table, id, from, to) {
  const { data, error } = await supabase.from(table).update(to).match({ id, ...from }).select('id');
  if (error) throw new Error(error.message);
  return data.length === 1;
}
