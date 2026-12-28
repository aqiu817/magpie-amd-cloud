import test from 'node:test';
import assert from 'node:assert/strict';
import { usageToMagpie } from '../lib/usage.mjs';
const base = { daily_cost_limit_usd: 5, daily_cost_used_usd: 2, window_hours: 24, daily_reset_at: '2030-01-01T16:00:00Z' };
test('server calendar reset is not labelled rolling', () => {
 const w=usageToMagpie({...base,daily_reset_timezone:'Asia/Shanghai'}).windows[0];
 assert.equal(w.name,'点数（每日重置 · Asia/Shanghai）');
 assert.equal(w.resetsAt,base.daily_reset_at);assert.equal(w.used,40);
});
test('absent or empty timezone retains rolling windows', () => {
 for(const tz of [undefined,null,'',' ']) assert.equal(usageToMagpie({...base,daily_reset_timezone:tz}).windows[0].name,'点数（24h 滚动）');
 assert.equal(usageToMagpie({...base,window_hours:12}).windows[0].name,'点数（12h 滚动）');
});
