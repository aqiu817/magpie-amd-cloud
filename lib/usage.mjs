// GET /v1/usage 响应 → magpie auth.usage 返回值的映射。纯函数，便于单测。
//
// 2026-11-01 用真实密钥对账：额度端点实际在 Model API 主机上（/radeon/api/v1/usage），
// 文档写的 Platform API /api/profile/model-usage 不收 API 密钥（实测 401，仅浏览器会话）。
// 2027-01-01 实测 /v1/usage：daily_reset_timezone = "Asia/Shanghai"、
// period_duration_value = 1、period_duration_unit = "day"，即按北京时间自然日
// 00:00 重置（官方 Token Factory 文档 2026-12-26 也写明「每天北京时间 0 点」）。
// 旧响应（2026-11-01）的 daily_reset_timezone 为 null、带 period_started_at，
// 那才是从首次计费起算 window_hours 的滚动周期；两种形态都要兼容。
// GPU 实例额度（credits）不在此接口里；Token Factory 免费且不消耗积分。
//
// 单位口径（2026-11-01 与控制台 Model Usage 页对账）：API 的 daily_cost_*_usd 字段
// 与控制台显示的 pts（点数）是同一个数——1 pt ≡ 1 名义美元。官方明示这是免费服务的
// 配额计量点数而非真实费用（"Points track API usage against your daily limit—they
// are not charges"），所以窗口按 pts 展示，不标美元。

function num(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function fmtPts(v) {
  const n = num(v) ?? 0
  const a = Math.abs(n)
  if (a >= 100) return String(Math.round(n))
  if (a >= 0.01) return String(Math.round(n * 100) / 100)
  return String(Math.round(n * 10000) / 10000)
}

function tzParts(ms, timeZone) {
  const out = {}
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ms))
  for (const part of parts) if (part.type !== "literal") out[part.type] = part.value
  return {
    year: Number(out.year),
    month: Number(out.month),
    day: Number(out.day),
    hour: Number(out.hour),
    minute: Number(out.minute),
    second: Number(out.second),
  }
}

// 指定时区里「现在之后的下一个本地零点」，转成 UTC 毫秒。两次校正覆盖夏令时。
function nextZonedMidnight(nowMs, timeZone) {
  try {
    const p = tzParts(nowMs, timeZone)
    const target = Date.UTC(p.year, p.month - 1, p.day + 1, 0, 0, 0)
    let guess = target
    for (let i = 0; i < 3; i++) {
      const q = tzParts(guess, timeZone)
      const asUtc = Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute, q.second)
      const diff = target - asUtc
      if (diff === 0) break
      guess += diff
    }
    return guess
  } catch {
    return undefined
  }
}

export function usageToMagpie(u, now = Date.now()) {
  if (!u || typeof u !== "object") {
    return { error: "AMD Cloud 用量响应为空", windows: [] }
  }

  // 防御：响应体若带 status（文档旧样例的形状），非 ok 时按可读错误处理
  if (typeof u.status === "string" && u.status !== "ok") {
    const msg =
      {
        not_configured: "账户尚未签发 API 密钥：先到 AMD Cloud 控制台生成",
        not_available: "AMD Cloud 用量服务暂不可用（未知状态，并非用量为零）",
      }[u.status] ?? `AMD Cloud 用量状态异常：${u.status}`
    return { error: msg, windows: [] }
  }

  const windows = []
  const limit = num(u.daily_cost_limit_usd)
  if (limit != null && limit > 0) {
    const used = num(u.daily_cost_used_usd) ?? 0
    const hours = num(u.window_hours)
    const tz = typeof u.daily_reset_timezone === "string" ? u.daily_reset_timezone.trim() : ""
    const pv = num(u.period_duration_value)
    const pu = typeof u.period_duration_unit === "string" ? u.period_duration_unit.trim().toLowerCase() : ""
    let resetsAt = u.daily_reset_at || (num(u.daily_reset_epoch) ? num(u.daily_reset_epoch) * 1000 : undefined)
    // 零点后新周期尚未计费时接口给 daily_reset_at=null；时区与周期已知时
    // 可如实算出下一个本地零点（不是编造：daily_reset_timezone + 1 day）。
    if (resetsAt == null && tz && pv === 1 && pu === "day") {
      resetsAt = nextZonedMidnight(now, tz)
    }
    windows.push({
      name: hours && hours !== 24 ? `点数（${hours}h 滚动）` : "点数（24h 滚动）",
      used: Math.round((used / limit) * 1000) / 10,
      ...(resetsAt != null ? { resetsAt } : {}),
      span: hours > 0 ? hours * 3600 : 86400,
      display: `${fmtPts(used)} / ${fmtPts(limit)} pts`,
      amount: used,
      limit,
      unit: "pts",
    })
  }

  const out = { plan: "AMD Cloud", windows }
  if (typeof u.organization_id === "string" && u.organization_id) out.user = u.organization_id
  return out
}
