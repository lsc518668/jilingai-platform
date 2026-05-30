import { useState, useEffect, useCallback, useRef } from 'react'

// 开发环境通过 Vite proxy 代理到后端，生产环境设置 VITE_API_BASE
const API = import.meta.env.VITE_API_BASE || ''
const PAGE_SIZE_OPTIONS = [10, 20, 50]

const COLUMN_LABELS = {
  id: 'ID', user_id: '用户名称', username: '用户名称', password_hash: '密码哈希',
  phone: '手机号', points: '积分', created_at: '创建时间', role: '角色',
  tool: '工具', params: '参数', status: '状态', result_url: '结果链接',
  result_files: '结果文件', points_cost: '积分消耗', points_change: '积分变动',
  package_id: '套餐ID', price: '金额', gift_points: '赠送积分',
  action: '操作', title: '标题', content: '内容', completed_at: '完成时间',
  filename: '文件名', filepath: '文件路径', filetype: '文件类型', filesize: '文件大小',
  source: '来源', folder: '目录',
  src: '图片地址', tag: '创作类型', is_video: '媒体类型', usage_count: '使用次数',
  model_tag: '模型', ref_images: '参考图', bottom_tags: '底部标签', full_prompt: '完整提示词', aspect_ratio: '媒体比例',
}

const ALL_TABLES = [
  { key: 'users', label: '用户管理', icon: 'ri-user-3-line', color: '#f66028', adminOnly: true },
  { key: 'task_history', label: '任务历史', icon: 'ri-history-line', color: '#10b981' },
  { key: 'recharge_orders', label: '充值订单', icon: 'ri-wallet-3-line', color: '#f59e0b' },
  { key: 'points_log', label: '积分流水', icon: 'ri-exchange-line', color: '#3b82f6' },
  { key: 'notifications', label: '系统通知', icon: 'ri-notification-3-line', color: '#ef4444' },
  { key: 'gallery', label: '提示词广场', icon: 'ri-image-line', color: '#8b5cf6' },
]

const API_LIST = [
  {
    group: '🔐 用户认证', color: '#f66028', adminOnly: true,
    apis: [
      { method: 'POST', path: '/api/auth/login', desc: '用户名+密码登录', params: { username: 'string (必填)', password: 'string (必填)' }, returns: '{ code, message, data: { token, user: { id, username, points, role } } }' },
      { method: 'POST', path: '/api/auth/login-by-code', desc: '手机验证码登录', params: { phone: 'string (必填)', code: 'string (必填)' }, returns: '{ code, message, data: { token, user } }' },
      { method: 'POST', path: '/api/auth/send-code', desc: '发送短信验证码', params: { phone: 'string (必填)' }, returns: '{ code, message, data: { code } }' },
      { method: 'POST', path: '/api/auth/logout', desc: '退出登录', params: '—', returns: '{ code, message }' },
    ]
  },
  {
    group: '👤 用户信息', color: '#10b981', adminOnly: true,
    apis: [
      { method: 'GET', path: '/api/user/info', desc: '获取当前用户信息', params: '— (Header: Authorization: Bearer {token})', returns: '{ id, username, phone, points, role }' },
      { method: 'GET', path: '/api/user/points', desc: '获取积分余额', params: '— (需登录)', returns: '{ code, data: { points } }' },
      { method: 'GET', path: '/api/user/points-log', desc: '积分流水明细', params: { page: 'number (可选)', pageSize: 'number (可选)' }, returns: '{ code, data: { list, total } }' },
    ]
  },
  {
    group: '💰 充值管理', color: '#f59e0b', adminOnly: true,
    apis: [
      { method: 'GET', path: '/api/recharge/packages', desc: '获取充值套餐列表', params: '—', returns: '套餐数组: [{ id, name, price, gift_points }]' },
      { method: 'POST', path: '/api/recharge/order', desc: '创建充值订单（扣积分）', params: { packageId: 'number (0=¥10, 1=¥30, 2=¥100, 3=¥300)' }, returns: '{ code, data: { order_id, price, points_added } }' },
    ]
  },
  {
    group: '🔔 系统通知', color: '#ef4444', adminOnly: true,
    apis: [
      { method: 'GET', path: '/api/notifications', desc: '获取通知公告列表', params: { page: 'number (可选)' }, returns: '{ code, data: { list: [{ id, title, content, created_at }], total } }' },
    ]
  },
  {
    group: '🖼️ 提示词广场', color: '#f66028',
    apis: [
      { method: 'GET', path: '/api/gallery/list', desc: '获取广场案例列表', params: { tag: 'string (全部/图片生成/视频生成/创意视频/智能作图)', search: 'string (可选)', page: 'number', pageSize: 'number' }, returns: '{ list: [{ id, title, prompt, tags, category, usage_count, image, ref_images, tool_route }], total }' },
      { method: 'GET', path: '/api/gallery/detail/:id', desc: '获取案例详情', params: '—', returns: '案例完整信息对象' },
    ]
  },
  {
    group: '📋 历史记录', color: '#06b6d4', adminOnly: true,
    apis: [
      { method: 'GET', path: '/api/history/list', desc: '获取历史记录列表', params: { page: 'number', pageSize: 'number', tool: 'string (可选)' }, returns: '{ list: [{ id, tool, params, status, points_cost, created_at }], total }' },
      { method: 'DELETE', path: '/api/history/:id', desc: '删除历史记录', params: '—', returns: '{ code, message }' },
    ]
  },
  {
    group: '🗂️ 资产管理', color: '#f66028', adminOnly: true,
    apis: [
      { method: 'GET', path: '/api/assets/list', desc: '获取素材列表', params: { filter: '"全部"|"用户上传"|"AI生成"', folder: 'string (可选)', page: 'number', pageSize: 'number' }, returns: '{ list, total }' },
      { method: 'POST', path: '/api/assets/upload', desc: '上传素材文件', params: { file: 'File (multipart)', folder: 'string (可选)' }, returns: '{ id, filename, filepath }' },
      { method: 'POST', path: '/api/assets/folder', desc: '创建文件夹', params: { name: 'string' }, returns: '{ id, name }' },
      { method: 'DELETE', path: '/api/assets/:id', desc: '批量删除素材', params: { ids: 'string[]' }, returns: '{ code, message }' },
      { method: 'GET', path: '/api/assets/usage', desc: '获取存储空间使用量', params: '—', returns: '{ used_bytes, total_bytes, usage_percent }' },
    ]
  },
  {
    group: '🎬 可灵视频', color: '#f66028', tool: true,
    apis: [
      { method: 'POST', path: '/api/kling/generate', desc: '提交视频生成任务', params: { prompt: 'string', ratio: '"16:9"|"9:16"|"1:1"', duration: '"5s"|"10s"', sound: 'boolean', count: '1|3|5|10', referenceImage: 'File (可选)' }, returns: '{ taskId } | 消耗 500 积分' },
      { method: 'GET', path: '/api/kling/status/:taskId', desc: '查询任务进度', params: '—', returns: '{ status: "processing"|"done"|"failed", result: { url } }' },
    ]
  },
  {
    group: '🎥 即梦2.0', color: '#14b8a6', tool: true,
    apis: [
      { method: 'POST', path: '/api/jimeng/generate', desc: '提交创意视频生成', params: { prompt: 'string', keyframeMode: 'boolean', firstFrame: 'File (可选)', lastFrame: 'File (可选)', ratio: '"9:16"|"16:9"|"21:9"|"4:3"|"3:4"|"1:1"', quality: '"480P"|"720P"', duration: '"5s"|"10s"|"15s"', count: '1|3|5|10' }, returns: '{ taskId } | 消耗 520 积分' },
      { method: 'GET', path: '/api/jimeng/status/:taskId', desc: '查询任务进度', params: '—', returns: '{ status, result: { url } }' },
    ]
  },
  {
    group: '🎨 Banana作图', color: '#eab308', tool: true,
    apis: [
      { method: 'POST', path: '/api/banana/generate', desc: '提交图片生成', params: { prompt: 'string', model: '"图片增强版"|"经典版"', template: 'string (可选)', ratio: '"1:1"|"4:3"|"3:4"|"16:9"|"9:16"', count: '1|2|4', referenceImage: 'File (可选)' }, returns: '{ taskId } | 消耗 30 积分' },
      { method: 'GET', path: '/api/banana/templates', desc: '获取风格模板列表', params: '—', returns: '模板数组' },
      { method: 'GET', path: '/api/banana/status/:taskId', desc: '查询任务进度', params: '—', returns: '{ status, result }' },
    ]
  },
  {
    group: '🖼️ Image生成', color: '#06b6d4', tool: true,
    apis: [
      { method: 'POST', path: '/api/gpt-image/generate', desc: 'GPT图片生成', params: { prompt: 'string', ratio: '"1:1"|"16:9"|"9:16"', quality: '"标准"|"高清"', count: '1|2|4', referenceImage: 'File (可选)' }, returns: '{ taskId } | 消耗 200 积分' },
      { method: 'GET', path: '/api/gpt-image/status/:taskId', desc: '查询任务进度', params: '—', returns: '{ status, result }' },
    ]
  },
  {
    group: '🔄 视频换人', color: '#d946ef', tool: true,
    apis: [
      { method: 'POST', path: '/api/wanxiang/generate', desc: '提交换脸/换人任务', params: { videoFile: 'File (MP4/MOV ≤500MB)', faceImage: 'File (JPG/PNG)', swapType: '"换脸"|"换人"|"换动作"', quality: '"std"|"pro" (视频质量)', prompt: 'string (≤2500字节，可选)' }, returns: '{ taskId } | 消耗 600 积分' },
      { method: 'GET', path: '/api/wanxiang/status/:taskId', desc: '查询任务进度', params: '—', returns: '{ status, result }' },
    ]
  },
  {
    group: '📱 视频口播带货', color: '#22c55e', tool: true,
    apis: [
      { method: 'POST', path: '/api/video-sales/generate', desc: '提交口播视频生成', params: { productImage: 'File (可选)', script: 'string', voice: '"男声"|"女声"', speed: '"正常"|"稍快"' }, returns: '{ taskId } | 消耗 400 积分' },
      { method: 'GET', path: '/api/video-sales/status/:taskId', desc: '查询任务进度', params: '—', returns: '{ status, result }' },
    ]
  },
  {
    group: '🏠 装修设计', color: '#64748b', tool: true,
    apis: [
      { method: 'POST', path: '/api/design/generate', desc: '提交室内设计方案', params: { roomType: '"客厅"|"卧室"|"厨房"|"卫生间"', style: '"现代"|"北欧"|"日式"|"中式"', prompt: 'string', referenceImage: 'File (可选)' }, returns: '{ taskId } | 消耗 300 积分' },
      { method: 'GET', path: '/api/design/status/:taskId', desc: '查询任务进度', params: '—', returns: '{ status, result }' },
    ]
  },
  {
    group: '📝 电商笔记', color: '#f66028', tool: true,
    apis: [
      { method: 'POST', path: '/api/product-note/generate', desc: '生成种草笔记', params: { productName: 'string', productLink: 'string (可选)', platform: '"淘宝"|"京东"|"拼多多"|"抖音"', style: '"种草"|"测评"|"教程"', prompt: 'string' }, returns: '{ taskId } | 消耗 200 积分' },
      { method: 'GET', path: '/api/product-note/status/:taskId', desc: '查询任务进度', params: '—', returns: '{ status, result }' },
    ]
  },
  {
    group: '✂️ 局部编辑', color: '#f66028', tool: true,
    apis: [
      { method: 'POST', path: '/api/inpaint/generate', desc: '图片局部修改', params: { imageFile: 'File', prompt: 'string' }, returns: '{ taskId } | 消耗 200 积分' },
      { method: 'GET', path: '/api/inpaint/status/:taskId', desc: '查询任务进度', params: '—', returns: '{ status, result }' },
    ]
  },
  {
    group: '🎭 一键仿图', color: '#f66028', tool: true,
    apis: [
      { method: 'POST', path: '/api/imitate/generate', desc: '风格模仿生成', params: { referenceImage: 'File', prompt: 'string (可选)', ratio: '"1:1"|"4:3"|"3:4"|"16:9"|"9:16"', count: '1|2|4' }, returns: '{ taskId } | 消耗 100 积分' },
      { method: 'GET', path: '/api/imitate/status/:taskId', desc: '查询任务进度', params: '—', returns: '{ status, result }' },
    ]
  },
  {
    group: '🤲 手持产品', color: '#0ea5e9', tool: true,
    apis: [
      { method: 'POST', path: '/api/handhold/generate', desc: '产品手持图生成', params: { productImage: 'File', handType: '"左手"|"右手"|"双手"', prompt: 'string (可选)' }, returns: '{ taskId } | 消耗 150 积分' },
      { method: 'GET', path: '/api/handhold/status/:taskId', desc: '查询任务进度', params: '—', returns: '{ status, result }' },
    ]
  },
  {
    group: '👗 一键换装', color: '#d946ef', tool: true,
    apis: [
      { method: 'POST', path: '/api/tryon/generate', desc: '虚拟换装', params: { personImage: 'File', clothImage: 'File' }, returns: '{ taskId } | 消耗 300 积分' },
      { method: 'GET', path: '/api/tryon/status/:taskId', desc: '查询任务进度', params: '—', returns: '{ status, result }' },
    ]
  },
  {
    group: '📊 爆款复刻', color: '#eab308', tool: true,
    apis: [
      { method: 'POST', path: '/api/hotcopy/generate', desc: '视频分析复刻', params: { videoFile: 'File (MP4/MOV ≤50MB)', duration: '"10s"|"15s"|"25s"|"不限"' }, returns: '{ taskId } | 消耗 20 积分' },
      { method: 'GET', path: '/api/hotcopy/status/:taskId', desc: '查询任务进度', params: '—', returns: '{ status, result }' },
    ]
  },
  {
    group: '⚙️ 后台管理', color: '#6b7280', adminOnly: true,
    apis: [
      { method: 'GET', path: '/api/admin/stats', desc: '获取各表统计数据', params: '— (Header: Authorization: Bearer {token})', returns: '{ users, task_history, recharge_orders, points_log, notifications }' },
      { method: 'GET', path: '/api/admin/:table', desc: '分页查询指定表', params: { page: 'number', pageSize: 'number', search: 'string (可选)' }, returns: '{ list, total } | 非管理员仅返回自身数据' },
    ]
  },
]

/* ─── Helpers ─── */
function getAuthHeaders() {
  const token = localStorage.getItem('token')
  return token ? { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' }
}

function getCurrentUser() {
  try {
    const u = localStorage.getItem('admin_user')
    return u ? JSON.parse(u) : null
  } catch { return null }
}

/* ═══════ Reminder Editor ═══════ */
function ReminderEditor() {
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [history, setHistory] = useState([])
  const [historyTotal, setHistoryTotal] = useState(0)
  const [historyPage, setHistoryPage] = useState(1)
  const [historySearch, setHistorySearch] = useState('')
  const historyPageSize = 10

  const loadCurrent = useCallback(() => {
    fetch(`${API}/api/settings/reminder`)
      .then(r => r.json())
      .then(d => { if (d.code === 0) setText(d.data.text); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  const loadHistory = useCallback((p = 1, s = '') => {
    const params = new URLSearchParams({ page: String(p), pageSize: String(historyPageSize) })
    if (s) params.set('search', s)
    fetch(`${API}/api/admin/settings/reminder/history?${params}`, { headers: getAuthHeaders(), credentials: 'include' })
      .then(r => r.json())
      .then(d => {
        if (d.code === 0) { setHistory(d.data.list || []); setHistoryTotal(d.data.total || 0) }
      }).catch(() => {})
  }, [])

  useEffect(() => { loadCurrent(); loadHistory(1, '') }, [loadCurrent, loadHistory])

  const totalHistoryPages = Math.max(1, Math.ceil(historyTotal / historyPageSize))

  const handleSave = async () => {
    if (!text.trim()) { setMsg('内容不能为空'); return }
    setSaving(true); setMsg('')
    try {
      const r = await fetch(`${API}/api/admin/settings/reminder`, {
        method: 'PUT',
        headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: text.trim() }),
      })
      const d = await r.json()
      if (d.code === 0) {
        setMsg('✅ 保存成功')
        setHistoryPage(1); setHistorySearch('')
        loadHistory(1, '')
      } else setMsg('❌ ' + (d.message || '保存失败'))
    } catch { setMsg('❌ 网络错误') }
    setSaving(false)
  }

  const handleHistorySearch = (v) => {
    setHistorySearch(v)
    setHistoryPage(1)
    loadHistory(1, v)
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-[var(--color-text-primary)] mb-2">温馨提醒文案编辑</h2>
        <p className="text-sm text-[var(--color-text-muted)]">此文案将在网站顶部居中轮动展示，每次保存自动记录历史版本。</p>
      </div>

      {loading ? (
        <div className="text-[var(--color-text-muted)]">加载中...</div>
      ) : (
        <>
          <div>
            <label className="block text-sm font-medium text-[var(--color-text-primary)] mb-2">提醒内容</label>
            <textarea
              className="w-full h-24 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] p-4 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="请输入温馨提醒文案..."
            />
            <div className="flex justify-between items-center mt-2">
              <span className="text-xs text-[var(--color-text-muted)]">{text.length} 字</span>
            </div>
          </div>

          <div className="p-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-elevated)]">
            <h3 className="text-sm font-medium text-[var(--color-text-secondary)] mb-1">💡 实时预览</h3>
            <div className="flex items-center gap-2 text-sm" style={{ color: '#fbbf24' }}>
              <span>💡</span>
              <span>{text || '(空)'}</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-[var(--color-accent)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {saving ? '保存中...' : '保存'}
            </button>
            {msg && <span className={`text-sm ${msg.includes('✅') ? 'text-green-500' : 'text-red-500'}`}>{msg}</span>}
          </div>

          {/* 编辑历史 - 分页表格 */}
          <div>
            <h3 className="text-sm font-semibold text-[var(--color-text-primary)] mb-3 flex items-center gap-2">
              <i className="ri-history-line"></i>编辑历史（共 {historyTotal} 条）
            </h3>
            {/* 搜索框 */}
            <div className="flex items-center gap-3 mb-3">
              <div className="relative flex-1 max-w-xs">
                <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[var(--color-text-muted)]"></i>
                <input
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
                  placeholder="搜索内容或编辑人..."
                  value={historySearch}
                  onChange={e => handleHistorySearch(e.target.value)}
                />
              </div>
            </div>
            {/* 数据表格 */}
            <div className="rounded-lg border border-[var(--color-border)] overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[var(--color-bg-elevated)] border-b border-[var(--color-border)]">
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-[var(--color-text-muted)]">ID</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-[var(--color-text-muted)]">时间</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-[var(--color-text-muted)]">内容</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-[var(--color-text-muted)]">编辑人</th>
                  </tr>
                </thead>
                <tbody>
                  {history.length === 0 ? (
                    <tr><td colSpan={4} className="px-4 py-8 text-center text-[var(--color-text-muted)]">暂无记录</td></tr>
                  ) : (
                    history.map((h) => (
                      <tr key={h.id} className="border-b border-[var(--color-border)] hover:bg-[var(--color-bg-elevated)] transition-colors">
                        <td className="px-4 py-2.5 text-[var(--color-text-muted)]">{h.id}</td>
                        <td className="px-4 py-2.5 text-[var(--color-text-secondary)] whitespace-nowrap">{h.created_at?.slice(0, 16)?.replace('T', ' ')}</td>
                        <td className="px-4 py-2.5 text-[var(--color-text-primary)] max-w-md truncate">{h.content}</td>
                        <td className="px-4 py-2.5 text-[var(--color-text-secondary)]">{h.editor}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {/* 分页 */}
            {totalHistoryPages > 1 && (
              <div className="flex items-center justify-between mt-3">
                <span className="text-xs text-[var(--color-text-muted)]">第 {historyPage} / {totalHistoryPages} 页</span>
                <div className="flex gap-1">
                  <button
                    onClick={() => { const p = historyPage - 1; setHistoryPage(p); loadHistory(p, historySearch) }}
                    disabled={historyPage <= 1}
                    className="px-3 py-1.5 text-xs rounded border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-elevated)] disabled:opacity-40 disabled:cursor-not-allowed"
                  >上一页</button>
                  <button
                    onClick={() => { const p = historyPage + 1; setHistoryPage(p); loadHistory(p, historySearch) }}
                    disabled={historyPage >= totalHistoryPages}
                    className="px-3 py-1.5 text-xs rounded border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-elevated)] disabled:opacity-40 disabled:cursor-not-allowed"
                  >下一页</button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

/* ═══════════════════════════ App ═══════════════════════════ */
function App() {
  const [loggedIn, setLoggedIn] = useState(false)
  const [currentUser, setCurrentUser] = useState(null)

  useEffect(() => {
    const token = localStorage.getItem('token')
    const user = getCurrentUser()
    if (token && user) {
      setCurrentUser(user)
      setLoggedIn(true)
      // Verify token is still valid
      fetch(`${API}/api/user/info`, { headers: getAuthHeaders(), credentials: 'include' })
        .then(r => {
          if (r.status === 401) { handleLogout() }
        })
        .catch(() => {})
    }
  }, [])

  function handleLogout() {
    localStorage.removeItem('token')
    localStorage.removeItem('admin_user')
    setLoggedIn(false)
    setCurrentUser(null)
  }

  function handleLoginSuccess(token, user) {
    localStorage.setItem('token', token)
    localStorage.setItem('admin_user', JSON.stringify(user))
    setCurrentUser(user)
    setLoggedIn(true)
  }

  if (!loggedIn) {
    return <LoginPage onSuccess={handleLoginSuccess} />
  }

  return <AdminShell user={currentUser} onLogout={handleLogout} />
}

/* ═══════════════════════════ Login ═══════════════════════════ */
function LoginPage({ onSuccess }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!username || !password) { setError('请输入用户名和密码'); return }
    setLoading(true)
    setError('')
    try {
      const r = await fetch(`${API}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
        credentials: 'include',
      })
      const d = await r.json()
      if (d.code === 0) {
        onSuccess(d.data.token, d.data.user)
      } else {
        setError(d.message || '登录失败')
      }
    } catch (e) {
      setError('网络错误，请检查后端是否运行')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg-primary)]">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-8 animate-fade-in">
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-[var(--color-accent)] flex items-center justify-center mx-auto mb-4">
            <i className="ri-flashlight-fill text-white text-2xl"></i>
          </div>
          <h1 className="text-2xl font-bold text-[var(--color-text-primary)]">极灵AI 后台管理</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-2">请使用您的账号登录</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
              <i className="ri-error-warning-line"></i>
              {error}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">用户名</label>
            <div className="relative">
              <i className="ri-user-3-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"></i>
              <input
                type="text" value={username} onChange={e => setUsername(e.target.value)}
                placeholder="请输入用户名"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[var(--color-border)] text-sm focus:outline-none focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)]"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">密码</label>
            <div className="relative">
              <i className="ri-lock-2-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"></i>
              <input
                type="password" value={password} onChange={e => setPassword(e.target.value)}
                placeholder="请输入密码"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[var(--color-border)] text-sm focus:outline-none focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)]"
              />
            </div>
          </div>
          <button
            type="submit" disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[var(--color-accent)] text-white font-medium text-sm hover:bg-[var(--color-accent-light)] transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {loading ? (
              <><i className="ri-loader-4-line animate-spin"></i>登录中...</>
            ) : (
              <>登录后台</>
            )}
          </button>
        </form>
      </div>
    </div>
  )
}

/* ═══════════════════════════ Admin Shell ═══════════════════════════ */
function AdminShell({ user, onLogout }) {
  const isAdmin = user.role === 'admin'
  const visibleTables = isAdmin ? ALL_TABLES : ALL_TABLES.filter(t => !t.adminOnly)
  const menuItems = [
    { key: 'dashboard', label: '仪表盘', icon: 'ri-dashboard-3-line' },
    ...visibleTables.map(t => ({ key: t.key, label: t.label, icon: t.icon })),
    { key: 'api', label: '接口文档', icon: 'ri-code-box-line' },
    { key: 'octopus', label: '章鱼哥API', icon: 'ri-bear-smile-line' },
    { key: 'wukong', label: '悟空API', icon: 'ri-flight-takeoff-line' },
    { key: 'reminder', label: '温馨提醒', icon: 'ri-notification-2-line' },
  ]

  const [activeMenu, setActiveMenu] = useState('dashboard')
  const [stats, setStats] = useState({})
  const [toolStats, setToolStats] = useState([])
  const [tableData, setTableData] = useState(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [detailRow, setDetailRow] = useState(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [pointsModal, setPointsModal] = useState(null)  // { userId, username, currentPoints }
  const [noticeModal, setNoticeModal] = useState(false)
  const [galleryModal, setGalleryModal] = useState(null)  // null | 'new' | row data for edit
  const [galleryAction, setGalleryAction] = useState({})   // trigger refresh counter

  const activeTable = visibleTables.find(t => t.key === activeMenu)

  // Refs to always capture latest state, avoiding stale closures
  const pageRef = useRef(page)
  const pageSizeRef = useRef(pageSize)
  const searchRef = useRef(search)
  const activeMenuRef = useRef(activeMenu)
  useEffect(() => { pageRef.current = page }, [page])
  useEffect(() => { pageSizeRef.current = pageSize }, [pageSize])
  useEffect(() => { searchRef.current = search }, [search])
  useEffect(() => { activeMenuRef.current = activeMenu }, [activeMenu])

  const loadStats = useCallback(async () => {
    try {
      const r = await fetch(`${API}/api/admin/stats`, { headers: getAuthHeaders(), credentials: 'include' })
      const d = await r.json()
      if (d.code === 0) setStats(d.data)
      if (d.code === 403) onLogout()
    } catch (e) { console.error(e) }
  }, [])

  const loadToolStats = useCallback(async () => {
    try {
      const r = await fetch(`${API}/api/admin/tool-stats`, { headers: getAuthHeaders(), credentials: 'include' })
      const d = await r.json()
      if (d.code === 0) setToolStats(d.data || [])
    } catch (e) { console.error(e) }
  }, [])

  const loadTable = useCallback(async () => {
    const menu = activeMenuRef.current
    if (menu === 'dashboard' || menu === 'api' || menu === 'octopus' || menu === 'wukong' || menu === 'reminder') return
    setLoading(true)
    try {
      let url = `${API}/api/admin/${menu}?page=${pageRef.current}&pageSize=${pageSizeRef.current}`
      if (searchRef.current) url += `&search=${encodeURIComponent(searchRef.current)}`
      const r = await fetch(url, { headers: getAuthHeaders(), credentials: 'include' })
      const d = await r.json()
      if (d.code === 0) setTableData(d.data)
      else if (d.code === 403) onLogout()
      else console.error('API error:', d.message)
    } catch (e) { console.error('Network error:', e) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { loadStats(); loadToolStats() }, [loadStats, loadToolStats])
  useEffect(() => { setPage(1); setSearch(''); loadTable() }, [activeMenu])
  // Auto-reload when page or search changes
  useEffect(() => { loadTable() }, [page, search])

  const handlePageSizeChange = (newSize) => {
    if (newSize === pageSize) return
    setPageSize(newSize)
    setPage(1)
    // Manual trigger since page may already be 1 (no state change → no effect)
    setTimeout(() => loadTable(), 0)
  }

  const totalPages = tableData ? Math.ceil(tableData.total / pageSize) : 1

  const handleGalleryDelete = async (id) => {
    if (!confirm(`确定删除作品 ${id}？`)) return
    try {
      const r = await fetch(`${API}/api/admin/gallery/${id}`, { method: 'DELETE', headers: getAuthHeaders() })
      const d = await r.json()
      if (d.code === 0) { setGalleryAction({}); loadTable(); loadStats() }
    } catch (e) { console.error(e) }
  }

  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <aside className={`${sidebarCollapsed ? 'w-16' : 'w-56'} bg-[var(--color-bg-sidebar)] text-white flex flex-col transition-all duration-300 shrink-0`}>
        <div className="h-14 flex items-center gap-3 px-4 border-b border-white/10">
          <div className="w-8 h-8 rounded-lg bg-[var(--color-accent)] flex items-center justify-center shrink-0">
            <i className="ri-flashlight-fill text-white text-sm"></i>
          </div>
          {!sidebarCollapsed && <span className="font-semibold text-sm">极灵AI 管理</span>}
        </div>
        <nav className="flex-1 py-3 overflow-y-auto">
          {menuItems.map(item => (
            <button
              key={item.key}
              onClick={() => setActiveMenu(item.key)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                activeMenu === item.key
                  ? 'bg-white/10 text-white border-r-2 border-[var(--color-accent)]'
                  : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
              }`}
            >
              <i className={`${item.icon} text-lg`}></i>
              {!sidebarCollapsed && <span>{item.label}</span>}
            </button>
          ))}
        </nav>
        <button
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="h-10 flex items-center justify-center border-t border-white/10 text-gray-500 hover:text-gray-300 transition-colors"
        >
          <i className={`${sidebarCollapsed ? 'ri-menu-unfold-line' : 'ri-menu-fold-line'}`}></i>
        </button>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-14 bg-white border-b border-[var(--color-border)] flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <i className="ri-home-4-line"></i>
            <span>/</span>
            <span className="text-[var(--color-text-primary)] font-medium">
              {activeMenu === 'dashboard' ? '仪表盘' : activeMenu === 'api' ? '接口文档' : activeMenu === 'octopus' ? '章鱼哥API' : activeMenu === 'wukong' ? '悟空API' : activeMenu === 'reminder' ? '温馨提醒' : activeTable?.label}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
              isAdmin ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'
            }`}>
              {isAdmin ? <i className="ri-shield-check-line"></i> : <i className="ri-user-line"></i>}
              {isAdmin ? '管理员' : '用户'}：{user.username}
            </span>
            <button onClick={onLogout} className="text-xs text-[var(--color-text-muted)] hover:text-red-500 transition-colors flex items-center gap-1">
              <i className="ri-logout-box-r-line"></i>退出
            </button>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6">
          {activeMenu === 'dashboard' ? (
            <Dashboard stats={stats} toolStats={toolStats} tables={visibleTables} isAdmin={isAdmin} onTableClick={setActiveMenu} />
          ) : activeMenu === 'api' ? (
            <ApiView isAdmin={isAdmin} />
          ) : activeMenu === 'octopus' ? (
            <OctopusApiView />
          ) : activeMenu === 'wukong' ? (
            <WukongApiView />
          ) : activeMenu === 'reminder' ? (
            <ReminderEditor />
          ) : (
            <DataTableView
              table={activeTable}
              data={tableData}
              loading={loading}
              page={page}
              pageSize={pageSize}
              totalPages={totalPages}
              search={search}
              isAdmin={isAdmin}
              onSearch={v => { setSearch(v); setPage(1) }}
              onPageChange={setPage}
              onPageSizeChange={handlePageSizeChange}
              onRowClick={setDetailRow}
              onAddPoints={setPointsModal}
              onCreateNotice={() => setNoticeModal(true)}
              onRefresh={loadTable}
              onGalleryCreate={() => setGalleryModal('new')}
              onGalleryEdit={setGalleryModal}
              onGalleryDelete={(id) => handleGalleryDelete(id)}
            />
          )}
        </div>
      </main>

      {/* Detail Modal */}
      {detailRow && (
        <DetailModal row={detailRow} onClose={() => setDetailRow(null)} />
      )}

      {/* Points Modal */}
      {pointsModal && (
        <AddPointsModal
          userId={pointsModal.userId}
          username={pointsModal.username}
          currentPoints={pointsModal.currentPoints}
          onClose={() => setPointsModal(null)}
          onSuccess={() => { setPointsModal(null); loadStats(); loadTable() }}
          headers={getAuthHeaders()}
        />
      )}

      {/* Create Notice Modal */}
      {noticeModal && (
        <CreateNoticeModal
          onClose={() => setNoticeModal(false)}
          onSuccess={() => { setNoticeModal(false); loadStats(); loadTable() }}
          headers={getAuthHeaders()}
        />
      )}

      {/* Gallery Form Modal */}
      {galleryModal && (
        <GalleryFormModal
          initial={galleryModal === 'new' ? null : galleryModal}
          onClose={() => setGalleryModal(null)}
          onSuccess={() => { setGalleryModal(null); setGalleryAction({}); loadStats(); loadTable() }}
          headers={getAuthHeaders()}
        />
      )}
    </div>
  )
}

/* ═══════════════════════════ Dashboard ═══════════════════════════ */
function Dashboard({ stats, toolStats, tables, isAdmin, onTableClick }) {
  const TOOL_COLORS = {
    kling: '#f66028', jimeng: '#3b82f6', banana: '#ea580c', 'gpt-image': '#2563eb',
    wanxiang: '#f97316', hotcopy: '#c2410c', 'video-sales': '#e0551a', design: '#60a5fa',
    'product-note': '#fb923c', inpaint: '#1d4ed8', imitate: '#fdba74', handhold: '#2563eb',
    tryon: '#9a3412',
  }
  const TOOL_LABELS = {
    kling: '可灵视频', jimeng: '即梦2.0', banana: 'Banana作图', 'gpt-image': 'Image生成',
    wanxiang: '视频换人', hotcopy: '爆款复刻', 'video-sales': '视频口播', design: '装修设计',
    'product-note': '电商笔记', inpaint: '局部编辑', imitate: '一键仿图', handhold: '手持产品',
    tryon: '一键换装',
  }
  const maxCount = toolStats.length > 0 ? Math.max(...toolStats.map(t => t.count), 1) : 1
  const barHeight = 200

  return (
    <div className="animate-fade-in">
      <h2 className="text-xl font-bold mb-6">数据概览</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
        {tables.map(t => (
          <button
            key={t.key}
            onClick={() => onTableClick(t.key)}
            className="bg-white rounded-xl p-5 border border-[var(--color-border)] hover:border-[var(--color-accent)] hover:shadow-md transition-all text-left group cursor-pointer"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white text-lg" style={{ background: t.color }}>
                <i className={t.icon}></i>
              </div>
              <span className="text-sm text-[var(--color-text-secondary)] group-hover:text-[var(--color-accent)] transition-colors">{t.label}</span>
            </div>
            <div className="text-3xl font-bold text-[var(--color-text-primary)]">{stats[t.key] ?? '-'}</div>
            <div className="text-xs text-[var(--color-text-muted)] mt-1">{isAdmin ? '总计' : '我的'}</div>
          </button>
        ))}
      </div>

      {/* Tool call statistics bar chart */}
      <div className="bg-white rounded-xl border border-[var(--color-border)] p-6 mb-8">
        <h3 className="text-base font-bold text-[var(--color-text-primary)] mb-1">
          <i className="ri-bar-chart-grouped-line mr-2" style={{ color: '#f66028' }}></i>
          接口调用统计
        </h3>
        <p className="text-xs text-[var(--color-text-muted)] mb-4">各工具接口调用次数分布</p>
        {toolStats.length === 0 ? (
          <div className="flex items-center justify-center py-12 text-sm text-[var(--color-text-muted)]">
            <i className="ri-inbox-line mr-2"></i>暂无调用数据
          </div>
        ) : (
          <div className="flex items-end gap-3" style={{ height: barHeight + 40, paddingTop: 10 }}>
            {toolStats.map((t, i) => {
              const h = Math.max((t.count / maxCount) * barHeight, 4)
              const color = TOOL_COLORS[t.tool] || '#f66028'
              const label = TOOL_LABELS[t.tool] || t.tool
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1 min-w-0" style={{ maxWidth: 60 }}>
                  <span className="text-[10px] font-bold text-[var(--color-text-primary)]">{t.count}</span>
                  <div
                    className="w-full rounded-t-md transition-all duration-300"
                    style={{ height: h, background: color, minWidth: 18 }}
                    title={`${label}: ${t.count}次`}
                  ></div>
                  <span className="text-[10px] text-[var(--color-text-muted)] text-center leading-tight mt-1"
                    style={{ wordBreak: 'keep-all', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                    {label}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Quick info */}
      {!isAdmin && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 text-sm text-blue-700">
          <i className="ri-information-line mr-1.5"></i>
          您当前以<b>普通用户</b>身份登录，查看的是您个人的数据。如需完整管理权限，请联系管理员。
        </div>
      )}
    </div>
  )
}

/* ═══════════════════════════ Data Table View ═══════════════════════════ */
function DataTableView({ table, data, loading, page, pageSize, totalPages, search, isAdmin, onSearch, onPageChange, onPageSizeChange, onRowClick, onAddPoints, onCreateNotice, onRefresh, onGalleryCreate, onGalleryEdit, onGalleryDelete }) {
  const isGallery = table?.key === 'gallery'
  const GALLERY_COL_ORDER = ['title','src','tag','is_video','aspect_ratio','usage_count','model_tag','ref_images','bottom_tags','full_prompt','created_at']
  const rawCols = data?.list?.[0] ? Object.keys(data.list[0]) : []
  const cols = isGallery ? GALLERY_COL_ORDER.filter(c => rawCols.includes(c)) : rawCols
  const extraCols = (isAdmin && table?.key === 'users' ? 1 : 0) + (isAdmin && isGallery ? 1 : 0)

  const formatCell = (key, val) => {
    if (val === null || val === undefined) return '-'
    if (key === 'role') {
      return val === 'admin'
        ? <span className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-orange-100 text-orange-700">管理员</span>
        : <span className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">用户</span>
    }
    if (key === 'status') {
      const labels = { done: '已完成', processing: '处理中', failed: '失败', pending: '待处理', paid: '已支付' }
      const colors = { done: 'bg-green-100 text-green-700', processing: 'bg-amber-100 text-amber-700', failed: 'bg-red-100 text-red-700', pending: 'bg-gray-100 text-gray-600', paid: 'bg-green-100 text-green-700' }
      return <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${colors[val] || colors.pending}`}>{labels[val] || val}</span>
    }
    if (key === 'points_cost' || key === 'points_change') {
      const v = Number(val)
      return <span className={v >= 0 ? 'text-green-600' : 'text-red-600'}>{v >= 0 ? `+${v}` : v}</span>
    }
    if (key === 'created_at') return String(val).slice(0, 19)?.replace('T', ' ')
    const s = String(val)
    return s.length > 50 ? s.slice(0, 50) + '...' : s
  }

  return (
    <div className="animate-fade-in">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-xl font-bold">{table?.label}</h2>
          <p className="text-sm text-[var(--color-text-muted)] mt-0.5">共 {data?.total ?? 0} 条记录</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"></i>
            <input
              type="text" placeholder="搜索..." value={search}
              onChange={e => onSearch(e.target.value)}
              className="pl-9 pr-4 py-2 rounded-lg border border-[var(--color-border)] text-sm focus:outline-none focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)] w-56"
            />
          </div>
          <button onClick={onRefresh} className="px-4 py-2 rounded-lg border border-[var(--color-border)] text-sm text-[var(--color-text-secondary)] hover:bg-gray-50 transition-colors flex items-center gap-1.5">
            <i className="ri-refresh-line"></i>刷新
          </button>
          {isAdmin && table?.key === 'notifications' && (
            <button onClick={onCreateNotice} className="px-4 py-2 rounded-lg bg-red-500 text-white text-sm font-medium hover:bg-red-600 transition-colors flex items-center gap-1.5">
              <i className="ri-add-line"></i>发布通知
            </button>
          )}
          {isAdmin && isGallery && (
            <button onClick={onGalleryCreate} className="px-4 py-2 rounded-lg bg-purple-500 text-white text-sm font-medium hover:bg-purple-600 transition-colors flex items-center gap-1.5">
              <i className="ri-add-line"></i>新增作品
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-[var(--color-border)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-[var(--color-border)]">
                <th className="text-left px-4 py-3 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider w-12 sticky left-0 z-10 bg-gray-50">#</th>
                {cols.map(col => (
                  <th key={col} className={`text-left px-4 py-3 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider whitespace-nowrap ${col === 'title' ? 'sticky z-10 bg-gray-50' : ''}`} style={col === 'title' ? { left: '48px' } : undefined}>{COLUMN_LABELS[col] || col}</th>
                ))}
                {isAdmin && table?.key === 'users' && (
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider w-28">操作</th>
                )}
                {isAdmin && isGallery && (
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider w-28">操作</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {loading ? (
                <tr><td colSpan={cols.length + 1 + extraCols} className="text-center py-16 text-[var(--color-text-muted)]">
                  <i className="ri-loader-4-line animate-spin text-2xl block mb-2"></i>加载中...
                </td></tr>
              ) : data?.list?.length === 0 ? (
                <tr><td colSpan={cols.length + 1 + extraCols} className="text-center py-16 text-[var(--color-text-muted)]">
                  <i className="ri-inbox-line text-3xl block mb-2"></i>暂无数据
                </td></tr>
              ) : (
                data?.list?.map((row, i) => (
                  <tr
                    key={i}
                    onClick={() => onRowClick(row)}
                    className="hover:bg-gray-50 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 text-sm text-[var(--color-text-muted)] sticky left-0 z-10 bg-white">{(page - 1) * pageSize + i + 1}</td>
                    {cols.map(col => (
                      <td key={col} className={`px-4 py-3 text-sm text-[var(--color-text-primary)] max-w-xs truncate ${col === 'title' ? 'sticky z-10 bg-white' : ''}`} style={col === 'title' ? { left: '48px' } : undefined} title={String(row[col] ?? '')}>
                        {formatCell(col, row[col])}
                      </td>
                    ))}
                    {isAdmin && table?.key === 'users' && (
                      <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                        <button
                          onClick={() => onAddPoints({ userId: row.id, username: row.username, currentPoints: row.points })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-green-50 text-green-700 border border-green-200 hover:bg-green-100 transition-colors"
                        >
                          <i className="ri-add-circle-line"></i>充值
                        </button>
                      </td>
                    )}
                    {isAdmin && isGallery && (
                      <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => onGalleryEdit(row)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition-colors"
                          >
                            <i className="ri-edit-line"></i>编辑
                          </button>
                          <button
                            onClick={() => onGalleryDelete(row.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition-colors"
                          >
                            <i className="ri-delete-bin-line"></i>删除
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && data.total > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--color-border)] bg-gray-50/50">
            <div className="flex items-center gap-3">
              <span className="text-sm text-[var(--color-text-muted)]">
                显示 {((page - 1) * pageSize) + 1} - {Math.min(page * pageSize, data.total)} 条，共 {data.total} 条
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-[var(--color-text-muted)]">每页</span>
                <select
                  value={pageSize}
                  onChange={e => onPageSizeChange(Number(e.target.value))}
                  className="text-xs border border-[var(--color-border)] rounded px-2 py-1 bg-white text-[var(--color-text-secondary)] focus:outline-none focus:border-[var(--color-accent)]"
                >
                  {PAGE_SIZE_OPTIONS.map(n => (
                    <option key={n} value={n}>{n} 行</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onPageChange(1)}
                disabled={page <= 1}
                className="px-3 py-1.5 rounded text-sm border border-[var(--color-border)] disabled:opacity-40 hover:bg-gray-100 transition-colors"
              >
                <i className="ri-skip-back-line"></i>
              </button>
              <button
                onClick={() => onPageChange(page - 1)}
                disabled={page <= 1}
                className="px-3 py-1.5 rounded text-sm border border-[var(--color-border)] disabled:opacity-40 hover:bg-gray-100 transition-colors"
              >
                <i className="ri-arrow-left-s-line"></i>
              </button>
              <span className="text-sm px-2 text-[var(--color-text-secondary)]">{page} / {totalPages}</span>
              <button
                onClick={() => onPageChange(page + 1)}
                disabled={page >= totalPages}
                className="px-3 py-1.5 rounded text-sm border border-[var(--color-border)] disabled:opacity-40 hover:bg-gray-100 transition-colors"
              >
                <i className="ri-arrow-right-s-line"></i>
              </button>
              <button
                onClick={() => onPageChange(totalPages)}
                disabled={page >= totalPages}
                className="px-3 py-1.5 rounded text-sm border border-[var(--color-border)] disabled:opacity-40 hover:bg-gray-100 transition-colors"
              >
                <i className="ri-skip-forward-line"></i>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ═══════════════════════════ Create Notice Modal ═══════════════════════════ */
function CreateNoticeModal({ onClose, onSuccess, headers }) {
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    if (!title.trim() || !content.trim()) { setError('标题和内容不能为空'); return }
    setLoading(true)
    setError('')
    try {
      const r = await fetch(`${API}/api/admin/notifications/create`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ title: title.trim(), content: content.trim() }),
        credentials: 'include',
      })
      const d = await r.json()
      if (d.code === 0) {
        onSuccess()
      } else {
        setError(d.message || '发布失败')
      }
    } catch (e) {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)] bg-gradient-to-r from-red-50 to-orange-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500 flex items-center justify-center text-white">
              <i className="ri-notification-3-line text-lg"></i>
            </div>
            <div>
              <h3 className="font-semibold text-base">发布系统通知</h3>
              <p className="text-xs text-[var(--color-text-muted)]">通知将推送给所有用户</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/80 transition-colors text-[var(--color-text-muted)]">
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
              <i className="ri-error-warning-line"></i>{error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">通知标题</label>
            <input
              type="text" value={title} required
              onChange={e => { setTitle(e.target.value); setError('') }}
              placeholder="如：系统升级通知、新功能上线、充值优惠活动..."
              className="w-full px-4 py-2.5 rounded-lg border border-[var(--color-border)] text-sm focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">通知内容</label>
            <textarea
              value={content} required rows={5}
              onChange={e => { setContent(e.target.value); setError('') }}
              placeholder="请输入通知正文内容..."
              className="w-full px-4 py-2.5 rounded-lg border border-[var(--color-border)] text-sm focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 resize-none"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-lg border border-[var(--color-border)] text-sm text-[var(--color-text-secondary)] hover:bg-gray-50 transition-colors"
            >取消</button>
            <button
              type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-lg bg-red-500 text-white text-sm font-medium hover:bg-red-600 transition-colors disabled:opacity-60 flex items-center justify-center gap-1.5"
            >
              {loading ? (
                <><i className="ri-loader-4-line animate-spin"></i>发布中...</>
              ) : (
                <><i className="ri-send-plane-line"></i>确认发布</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* ═══════════════════════════ Gallery Form Modal ═══════════════════════════ */
function GalleryFormModal({ initial, onClose, onSuccess, headers }) {
  const isEdit = !!initial
  // Category → tools: each tool has label, tag(=DB tag), model(=DB model_tag)
  const CATEGORY_TOOLS = {
    '图片创作': [
      { label: 'Image生成', tag: '图片生成', model: 'Image-2' },
      { label: 'Banana作图', tag: '智能作图', model: 'Banana' },
      { label: '电商笔记', tag: '电商笔记', model: 'Image-2' },
      { label: '装修设计', tag: '图片生成', model: 'Image-2' },
    ],
    '视频创作': [
      { label: '可灵视频', tag: '视频生成', model: '可灵' },
      { label: '即梦2.0', tag: '创意视频', model: '即梦2.0' },
      { label: '视频换人', tag: '视频生成', model: '可灵' },
      { label: '视频口播带货', tag: '视频口播', model: '可灵' },
      { label: '爆款复刻', tag: '爆款复刻', model: 'Sora-2' },
    ],
    '更多工具': [
      { label: '局部编辑', tag: '局部编辑', model: 'Banana' },
      { label: '一键仿图', tag: '一键仿图', model: 'Banana' },
      { label: '手持产品', tag: '手持产品', model: 'Banana' },
      { label: '一键换装', tag: '一键换装', model: 'Banana' },
    ],
  }

  // Reverse lookup for edit mode: find category+tool from existing tag+model
  function findCategoryTool(tagVal, modelVal) {
    for (const [cat, tools] of Object.entries(CATEGORY_TOOLS)) {
      for (const t of tools) {
        if (t.tag === tagVal && t.model === modelVal) return { category: cat, tool: t }
      }
    }
    return { category: '图片创作', tool: CATEGORY_TOOLS['图片创作'][0] }
  }
  const initCatTool = initial ? findCategoryTool(initial.tag, initial.model_tag) : { category: '图片创作', tool: CATEGORY_TOOLS['图片创作'][0] }

  const [category, setCategory] = useState(initCatTool.category)
  const [selectedTool, setSelectedTool] = useState(initCatTool.tool)
  const [form, setForm] = useState({
    src: initial?.src || '',
    tag: initial?.tag || '图片生成',
    title: initial?.title || '',
    is_video: initial?.is_video || 0,
    usage_count: initial?.usage_count || 0,
    model_tag: initial?.model_tag || 'Image-2',
    ref_images: initial?.ref_images || '[]',
    bottom_tags: initial?.bottom_tags || '[]',
    full_prompt: initial?.full_prompt || '',
    aspect_ratio: initial?.aspect_ratio || '1:1',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState('')  // 'src' or 'ref'

  function update(k, v) { setForm(f => ({ ...f, [k]: v })); setError('') }

  // Upload file and set URL
  async function handleUpload(field, file) {
    if (!file) return
    setUploading(field)
    setError('')
    try {
      const fd = new FormData()
      fd.append('file', file)
      const r = await fetch(`${API}/api/upload`, {
        method: 'POST',
        headers: { 'Authorization': headers['Authorization'] },
        body: fd,
        credentials: 'include',
      })
      const d = await r.json()
      if (d.code === 0 && d.data?.url) {
        if (field === 'src') {
          update('src', d.data.url)
          // Auto-detect video
          if (file.type.startsWith('video/')) update('is_video', 1)
        } else if (field === 'ref') {
          const refs = JSON.parse(form.ref_images || '[]')
          refs.push({ src: d.data.url, label: file.name })
          update('ref_images', JSON.stringify(refs))
        }
      } else {
        setError(d.message || '上传失败')
      }
    } catch (e) { setError('上传网络错误') }
    finally { setUploading('') }
  }

  function removeRefImage(idx) {
    const refs = JSON.parse(form.ref_images || '[]')
    refs.splice(idx, 1)
    update('ref_images', JSON.stringify(refs))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.src || !form.title) { setError('图片地址和标题不能为空'); return }
    setLoading(true)
    setError('')
    try {
      const url = isEdit ? `${API}/api/admin/gallery/${initial.id}` : `${API}/api/admin/gallery`
      const r = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify(form),
      })
      const d = await r.json()
      if (d.code === 0) onSuccess()
      else setError(d.message || '保存失败')
    } catch (e) { setError('网络错误') }
    finally { setLoading(false) }
  }

  const refList = (() => { try { return JSON.parse(form.ref_images || '[]') } catch { return [] } })()
  const isVideo = form.is_video === 1

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-auto animate-fade-in">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)] bg-gradient-to-r from-purple-50 to-pink-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500 flex items-center justify-center text-white">
              <i className="ri-image-line text-lg"></i>
            </div>
            <div>
              <h3 className="font-semibold text-base">{isEdit ? '编辑作品' : '新增作品'}</h3>
              <p className="text-xs text-[var(--color-text-muted)]">{isEdit ? `ID: ${initial.id}` : 'ID 将自动生成'}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/80 transition-colors">
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
              <i className="ri-error-warning-line"></i>{error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">创作类型 <span className="text-red-400">*</span></label>
              <select
                value={category}
                onChange={e => {
                  const cat = e.target.value
                  setCategory(cat)
                  const first = CATEGORY_TOOLS[cat][0]
                  setSelectedTool(first)
                  update('tag', first.tag)
                  update('model_tag', first.model)
                }}
                className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
              >
                {Object.keys(CATEGORY_TOOLS).map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">模型标签</label>
              <select
                value={selectedTool.label}
                onChange={e => {
                  const tool = CATEGORY_TOOLS[category].find(t => t.label === e.target.value)
                  if (tool) {
                    setSelectedTool(tool)
                    update('tag', tool.tag)
                    update('model_tag', tool.model)
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
              >
                {(CATEGORY_TOOLS[category] || []).map(t => (
                  <option key={t.label} value={t.label}>{t.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">标题 <span className="text-red-400">*</span></label>
            <input type="text" value={form.title}
              onChange={e => update('title', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
          </div>

          {/* 图片/视频上传 */}
          <div>
            <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">
              上传图片/视频 <span className="text-red-400">*</span>
            </label>
            {form.src ? (
              <div className="relative inline-block">
                {isVideo ? (
                  <video src={form.src} controls className="max-h-32 rounded-lg border" />
                ) : (
                  <img src={form.src} alt="预览" className="max-h-32 rounded-lg border" />
                )}
                <button type="button" onClick={() => update('src', '')}
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white text-xs flex items-center justify-center hover:bg-red-600">×</button>
              </div>
            ) : (
              <label className={`inline-flex items-center gap-2 px-4 py-6 rounded-lg border-2 border-dashed border-[var(--color-border)] cursor-pointer hover:border-purple-400 hover:bg-purple-50/50 transition-colors ${uploading === 'src' ? 'opacity-50' : ''}`}>
                {uploading === 'src' ? (
                  <><i className="ri-loader-4-line animate-spin text-purple-500"></i><span className="text-sm text-[var(--color-text-muted)]">上传中...</span></>
                ) : (
                  <><i className="ri-upload-cloud-2-line text-2xl text-purple-400"></i><span className="text-sm text-[var(--color-text-muted)]">点击上传图片或视频</span></>
                )}
                <input type="file" accept="image/*,video/*" className="hidden"
                  onChange={e => { if (e.target.files[0]) handleUpload('src', e.target.files[0]) }} />
              </label>
            )}
            {form.src && (
              <input type="text" value={form.src} onChange={e => update('src', e.target.value)}
                className="w-full mt-2 px-3 py-1.5 rounded-lg border border-[var(--color-border)] text-xs font-mono" placeholder="或手动输入URL" />
            )}
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">使用次数</label>
              <input type="number" value={form.usage_count}
                onChange={e => update('usage_count', Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isVideo}
                  onChange={e => {
                    const checked = e.target.checked
                    update('is_video', checked ? 1 : 0)
                    if (checked && !['16:9','9:16'].includes(form.aspect_ratio)) update('aspect_ratio', '16:9')
                  }}
                  className="rounded" />
                <span className="text-sm text-[var(--color-text-secondary)]">视频作品</span>
              </label>
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">媒体比例</label>
              <select value={form.aspect_ratio}
                onChange={e => update('aspect_ratio', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm bg-white">
                {(isVideo ? ['16:9', '9:16'] : ['1:1', '4:3', '3:4', '16:9', '9:16']).map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">完整提示词</label>
            <textarea value={form.full_prompt} rows={3}
              onChange={e => update('full_prompt', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm resize-none" />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">底部标签 (JSON数组)</label>
            <input type="text" value={form.bottom_tags}
              onChange={e => update('bottom_tags', e.target.value)}
              placeholder='如 ["时尚","穿搭","小红书"]'
              className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm font-mono" />
          </div>

          {/* 参考图上传 */}
          <div>
            <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">参考图</label>
            {refList.length > 0 && (
              <div className="flex gap-2 mb-2 flex-wrap">
                {refList.map((ref, i) => (
                  <div key={i} className="relative inline-block">
                    <img src={ref.src} alt={ref.label} className="h-16 rounded-lg border" />
                    <button type="button" onClick={() => removeRefImage(i)}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center hover:bg-red-600">×</button>
                    <div className="text-[10px] text-[var(--color-text-muted)] truncate max-w-[64px]">{ref.label}</div>
                  </div>
                ))}
              </div>
            )}
            <label className={`inline-flex items-center gap-2 px-4 py-3 rounded-lg border-2 border-dashed border-[var(--color-border)] cursor-pointer hover:border-purple-400 hover:bg-purple-50/50 transition-colors ${uploading === 'ref' ? 'opacity-50' : ''}`}>
              {uploading === 'ref' ? (
                <><i className="ri-loader-4-line animate-spin text-purple-500"></i><span className="text-sm text-[var(--color-text-muted)]">上传中...</span></>
              ) : (
                <><i className="ri-add-line text-purple-400"></i><span className="text-sm text-[var(--color-text-muted)]">添加参考图</span></>
              )}
              <input type="file" accept="image/*" className="hidden"
                onChange={e => { if (e.target.files[0]) handleUpload('ref', e.target.files[0]) }} />
            </label>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-lg border border-[var(--color-border)] text-sm text-[var(--color-text-secondary)] hover:bg-gray-50 transition-colors"
            >取消</button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-lg bg-purple-500 text-white text-sm font-medium hover:bg-purple-600 transition-colors disabled:opacity-60 flex items-center justify-center gap-1.5"
            >
              {loading ? <><i className="ri-loader-4-line animate-spin"></i>保存中...</> : <><i className="ri-save-line"></i>{isEdit ? '保存修改' : '确认新增'}</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* ═══════════════════════════ Add Points Modal ═══════════════════════════ */
function AddPointsModal({ userId, username, currentPoints, onClose, onSuccess, headers }) {
  const [points, setPoints] = useState(100)
  const [reason, setReason] = useState('管理员手动充值')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const presets = [50, 100, 200, 500, 1000, 5000]

  async function handleSubmit(e) {
    e.preventDefault()
    if (points <= 0) { setError('积分必须大于 0'); return }
    setLoading(true)
    setError('')
    try {
      const r = await fetch(`${API}/api/admin/add-points`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ user_id: userId, points: Number(points), reason }),
        credentials: 'include',
      })
      const d = await r.json()
      if (d.code === 0) {
        onSuccess()
      } else {
        setError(d.message || '操作失败')
      }
    } catch (e) {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-fade-in" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)] bg-gradient-to-r from-green-50 to-emerald-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-500 flex items-center justify-center text-white">
              <i className="ri-coin-line text-lg"></i>
            </div>
            <div>
              <h3 className="font-semibold text-base">充值积分</h3>
              <p className="text-xs text-[var(--color-text-muted)]">用户：{username}（当前 {currentPoints} 积分）</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/80 transition-colors text-[var(--color-text-muted)]">
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
              <i className="ri-error-warning-line"></i>{error}
            </div>
          )}

          {/* Quick presets */}
          <div>
            <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-2">快捷金额</label>
            <div className="flex flex-wrap gap-2">
              {presets.map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => { setPoints(p); setError('') }}
                  className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${
                    points === p
                      ? 'bg-green-500 text-white border-green-500'
                      : 'bg-white text-[var(--color-text-secondary)] border-[var(--color-border)] hover:border-green-300'
                  }`}
                >+{p}</button>
              ))}
            </div>
          </div>

          {/* Custom amount */}
          <div>
            <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">充值积分数</label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] text-sm">+</span>
              <input
                type="number" value={points} min={1} required
                onChange={e => { setPoints(Number(e.target.value)); setError('') }}
                className="w-full pl-7 pr-4 py-2.5 rounded-lg border border-[var(--color-border)] text-sm focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500"
                placeholder="输入积分数量"
              />
            </div>
            <p className="text-xs text-[var(--color-text-muted)] mt-1">充值后余额：{currentPoints + points} 积分</p>
          </div>

          {/* Reason */}
          <div>
            <label className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1.5">充值原因</label>
            <input
              type="text" value={reason}
              onChange={e => setReason(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-[var(--color-border)] text-sm focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500"
              placeholder="如：活动赠送 / 补偿 / VIP 充值"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-lg border border-[var(--color-border)] text-sm text-[var(--color-text-secondary)] hover:bg-gray-50 transition-colors"
            >取消</button>
            <button
              type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-lg bg-green-500 text-white text-sm font-medium hover:bg-green-600 transition-colors disabled:opacity-60 flex items-center justify-center gap-1.5"
            >
              {loading ? (
                <><i className="ri-loader-4-line animate-spin"></i>处理中...</>
              ) : (
                <><i className="ri-check-line"></i>确认充值</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* ═══════════════════════════ Detail Modal ═══════════════════════════ */
function DetailModal({ row, onClose }) {
  const entries = Object.entries(row)
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[80vh] overflow-hidden animate-fade-in" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)]">
          <h3 className="font-semibold text-lg">记录详情</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 transition-colors text-[var(--color-text-muted)]">
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>
        <div className="overflow-auto max-h-[calc(80vh-65px)] p-6">
          <dl className="grid grid-cols-[140px_1fr] gap-x-4 gap-y-3">
            {entries.map(([key, val]) => (
              <div key={key} className="contents group">
                <dt className="text-sm text-[var(--color-text-muted)] py-1">{COLUMN_LABELS[key] || key}</dt>
                <dd className="text-sm text-[var(--color-text-primary)] py-1 break-all font-mono text-xs bg-gray-50 rounded px-3 py-1.5 group-hover:bg-[var(--color-accent-bg)] transition-colors">
                  {val === null || val === undefined ? <span className="text-[var(--color-text-muted)] italic">null</span> : String(val)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════ API View ═══════════════════════════ */
function ApiView({ isAdmin }) {
  const [activeGroup, setActiveGroup] = useState(0)
  const [searchApi, setSearchApi] = useState('')
  const [expandedApis, setExpandedApis] = useState({})

  const filteredGroups = API_LIST
    .filter(g => !g.adminOnly || isAdmin)
    .map(g => ({
      ...g,
      apis: searchApi
        ? g.apis.filter(a =>
            a.path.toLowerCase().includes(searchApi.toLowerCase()) ||
            a.desc.includes(searchApi) ||
            g.group.includes(searchApi)
          )
        : g.apis
    }))
    .filter(g => g.apis.length > 0)

  const totalApis = API_LIST.filter(g => !g.adminOnly || isAdmin).reduce((sum, g) => sum + g.apis.length, 0)
  const toolApis = API_LIST.filter(g => g.tool).reduce((sum, g) => sum + g.apis.length, 0)

  // Auto-select first visible group
  useEffect(() => {
    if (filteredGroups.length > 0 && activeGroup >= filteredGroups.length) {
      setActiveGroup(0)
    }
  }, [searchApi])

  function toggleExpand(idx) {
    setExpandedApis(prev => ({ ...prev, [idx]: !prev[idx] }))
  }

  function copyAll() {
    let text = '# 极灵AI 平台接口文档\n\n'
    for (const g of API_LIST) {
      if (g.adminOnly && !isAdmin) continue
      text += `## ${g.group}\n\n`
      for (const a of g.apis) {
        text += `### ${a.method} ${a.path}\n`
        text += `**说明**：${a.desc}\n\n`
        text += `**参数**：\n${typeof a.params === 'string' ? a.params : JSON.stringify(a.params, null, 2)}\n\n`
        text += `**返回**：\n${a.returns}\n\n---\n\n`
      }
    }
    navigator.clipboard.writeText(text).then(() => {
      const btn = document.getElementById('copy-all-btn')
      if (btn) { btn.innerHTML = '<i class="ri-check-line"></i> 已复制'; setTimeout(() => { btn.innerHTML = '<i class="ri-file-copy-line"></i> 复制全部' }, 2000) }
    })
  }

  const currentGroup = filteredGroups[activeGroup]

  const METHOD_COLORS = {
    GET: 'bg-green-100 text-green-700 border-green-300',
    POST: 'bg-blue-100 text-blue-700 border-blue-300',
    PUT: 'bg-amber-100 text-amber-700 border-amber-300',
    DELETE: 'bg-red-100 text-red-700 border-red-300',
    PATCH: 'bg-orange-100 text-orange-700 border-orange-300',
  }

  return (
    <div className="flex gap-5 h-full animate-fade-in">
      {/* Left sidebar - API groups */}
      <div className="w-56 shrink-0 bg-white rounded-xl border border-[var(--color-border)] overflow-hidden flex flex-col">
        <div className="p-3 border-b border-[var(--color-border)]">
          <div className="relative">
            <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] text-xs"></i>
            <input
              type="text" placeholder="搜索接口..." value={searchApi}
              onChange={e => setSearchApi(e.target.value)}
              className="w-full pl-7 pr-3 py-1.5 rounded-md border border-[var(--color-border)] text-xs focus:outline-none focus:border-[var(--color-accent)]"
            />
          </div>
        </div>
        <div className="flex-1 overflow-auto py-1">
          {filteredGroups.map((g, i) => (
            <button
              key={i}
              onClick={() => setActiveGroup(i)}
              className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
                activeGroup === i
                  ? 'bg-[var(--color-accent-bg)] text-[var(--color-accent)] border-r-2 border-[var(--color-accent)] font-medium'
                  : 'text-[var(--color-text-secondary)] hover:bg-gray-50'
              }`}
            >
              <span className="w-5 h-5 rounded flex items-center justify-center text-white text-[10px]" style={{ background: g.color }}>
                {g.apis.length}
              </span>
              {g.group.replace(/^[^\s]+\s/, '')}
              {g.adminOnly && <span className="ml-auto text-[10px] px-1 py-0.5 rounded bg-orange-100 text-orange-600">管理</span>}
            </button>
          ))}
        </div>
      </div>

      {/* Right content - API details */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-[var(--color-text-primary)]">接口文档</h2>
            <span className="text-xs text-[var(--color-text-muted)] bg-gray-100 px-2 py-0.5 rounded-full">
              共 {totalApis} 个接口（工具接口 {toolApis} 个）
            </span>
          </div>
          <button
            id="copy-all-btn"
            onClick={copyAll}
            className="px-3 py-1.5 rounded-lg border border-[var(--color-border)] text-xs text-[var(--color-text-secondary)] hover:bg-gray-50 transition-colors flex items-center gap-1.5"
          >
            <i className="ri-file-copy-line"></i> 复制全部
          </button>
        </div>

        {currentGroup ? (
          <div className="space-y-3 overflow-auto flex-1">
            {currentGroup.apis.map((api, idx) => {
              const isExpanded = expandedApis[`${activeGroup}-${idx}`] ?? true
              return (
                <div key={idx} className="bg-white rounded-xl border border-[var(--color-border)] overflow-hidden">
                  <button
                    onClick={() => toggleExpand(`${activeGroup}-${idx}`)}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors text-left"
                  >
                    <span className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-bold border ${METHOD_COLORS[api.method] || 'bg-gray-100 text-gray-600 border-gray-300'}`}>
                      {api.method}
                    </span>
                    <code className="text-sm font-semibold text-[var(--color-text-primary)] flex-1 font-mono">{api.path}</code>
                    <i className={`text-xs text-[var(--color-text-muted)] transition-transform ${isExpanded ? 'ri-arrow-up-s-line' : 'ri-arrow-down-s-line'}`}></i>
                  </button>
                  {isExpanded && (
                    <div className="border-t border-[var(--color-border)] px-4 py-3 space-y-3 bg-gray-50/30">
                      <p className="text-sm text-[var(--color-text-secondary)]">{api.desc}</p>

                      {/* Parameters */}
                      <div>
                        <h4 className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1.5">
                          <i className="ri-settings-3-line mr-1"></i>请求参数
                        </h4>
                        {typeof api.params === 'string' ? (
                          <p className="text-xs text-[var(--color-text-muted)] bg-white border border-[var(--color-border)] rounded-lg p-2.5 font-mono whitespace-pre-wrap">{api.params}</p>
                        ) : (
                          <div className="bg-white border border-[var(--color-border)] rounded-lg overflow-hidden">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="bg-gray-50 border-b border-[var(--color-border)]">
                                  <th className="text-left px-3 py-1.5 font-semibold text-[var(--color-text-muted)]">参数名</th>
                                  <th className="text-left px-3 py-1.5 font-semibold text-[var(--color-text-muted)]">类型</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--color-border)]">
                                {Object.entries(api.params).map(([k, v]) => (
                                  <tr key={k}>
                                    <td className="px-3 py-1.5 font-mono text-[var(--color-accent)]">{k}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{v}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                      {/* Returns */}
                      <div>
                        <h4 className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1.5">
                          <i className="ri-arrow-go-back-line mr-1"></i>返回数据
                        </h4>
                        <pre className="text-xs text-[var(--color-text-secondary)] bg-white border border-[var(--color-border)] rounded-lg p-2.5 font-mono whitespace-pre-wrap break-all">{api.returns}</pre>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-[var(--color-text-muted)]">
            <div className="text-center">
              <i className="ri-search-line text-4xl block mb-3"></i>
              <p>未找到匹配的接口</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ═══════════════════════════ Octopus API View ═══════════════════════════ */
function OctopusApiView() {
  const BASE_URL = import.meta.env.VITE_OCTOPUS_BASE_URL || 'https://otuapi.com'
  const API_KEY = import.meta.env.VITE_OCTOPUS_API_KEY || ''

  const groups = [
    {
      group: '🖼️ 图片生成（Images）',
      color: '#f66028',
      apis: [
        {
          method: 'POST', path: '/v1/videos', name: '香蕉（异步）',
          desc: '支持文生图和图生图，异步返回，需轮询查询结果。模型：nano_banana_2 / nano_banana_pro / pro-1K / pro-2K / pro-4K',
          headers: [
            { name: 'Authorization', type: 'string', required: true, desc: 'Bearer YOUR_API_KEY' },
            { name: 'Content-Type', type: 'string', required: true, desc: 'application/json' },
          ],
          bodyParams: [
            { name: 'model', type: 'string', required: true, desc: 'nano_banana_2 | nano_banana_pro | nano_banana_pro-1K | pro-2K | pro-4K' },
            { name: 'prompt', type: 'string', required: true, desc: '提示词，最大 10000 字符' },
            { name: 'metadata', type: 'object', required: false, desc: '包含 aspectRatio / urls / imageSize' },
          ],
          metadataParams: [
            { name: 'aspectRatio', type: 'string', required: false, desc: 'auto / 1:1 / 16:9 / 9:16 / 4:3 / 3:4 / 3:2 / 2:3 / 5:4 / 4:5 / 21:9' },
            { name: 'urls', type: 'string[]', required: false, desc: '参考图 Base64/URL 数组，最多5张' },
            { name: 'imageSize', type: 'string', required: false, desc: '1K / 2K / 4K' },
          ],
          response: { fields: [
            { name: 'id', type: 'string', desc: '任务ID (task_nano_xxx)' },
            { name: 'object', type: 'string', desc: '"image"' },
            { name: 'model', type: 'string', desc: '模型名称' },
            { name: 'status', type: 'string', desc: 'queued / processing / completed / failed' },
            { name: 'progress', type: 'integer', desc: '0-100' },
            { name: 'created', type: 'integer', desc: '创建时间戳' },
            { name: 'url', type: 'string', desc: '图片URL（仅completed）' },
          ]},
          notes: ['异步轮询：提交→轮询 GET /v1/videos/{task_id}','urls=[]→文生图，urls有值→图生图','支持JPEG/PNG/WEBP，单张≤10MB，最多5张'],
        },
        {
          method: 'POST', path: '/v1/images/generations', name: 'image2（流式）- 文生图',
          desc: 'OpenAI 兼容原生格式，同步返回 Base64 图片。支持 application/json 和 multipart/form-data',
          headers: [
            { name: 'Authorization', type: 'string', required: true, desc: 'Bearer YOUR_API_KEY' },
            { name: 'Content-Type', type: 'string', required: true, desc: 'application/json 或 multipart/form-data' },
          ],
          bodyParams: [
            { name: 'model', type: 'string', required: true, desc: '固定 image2' },
            { name: 'prompt', type: 'string', required: true, desc: '图片描述文本' },
            { name: 'size', type: 'string', required: false, desc: '1024x1792(竖) / 1792x1024(横) / 1024x1024(方)' },
            { name: 'image', type: 'string | string[]', required: false, desc: '参考图URL/Base64，单张字符串，多张数组' },
          ],
          response: { fields: [
            { name: 'created', type: 'integer', desc: '时间戳' },
            { name: 'data[]', type: 'array', desc: '结果数组' },
            { name: 'data[].b64_json', type: 'string', desc: 'Base64 PNG (data:image/png;base64,...)' },
          ]},
          notes: ['同步返回，无需轮询','图片有效期2小时','竖屏1024x1792，横屏1792x1024，方形1024x1024'],
        },
        {
          method: 'POST', path: '/v1/images/edits', name: 'image2（流式）- 图生图',
          desc: 'image2 图生图/图片编辑接口，支持 JSON URL/Base64 和 Multipart 文件上传',
          headers: [
            { name: 'Authorization', type: 'string', required: true, desc: 'Bearer YOUR_API_KEY' },
          ],
          bodyParams: [
            { name: 'model', type: 'string', required: true, desc: '固定 image2' },
            { name: 'prompt', type: 'string', required: true, desc: '编辑描述' },
            { name: 'image', type: 'string | File', required: true, desc: '参考图（URL/Base64或文件）' },
            { name: 'size', type: 'string', required: false, desc: '图片尺寸' },
          ],
          response: { fields: [
            { name: 'created', type: 'integer', desc: '时间戳' },
            { name: 'data[].b64_json', type: 'string', desc: 'Base64图片数据' },
          ]},
          notes: ['支持application/json和multipart/form-data','JSON下image传URL或Base64','多图用数组格式'],
        },
        {
          method: 'POST', path: '/v1/videos', name: 'gpt-image-2（异步）',
          desc: 'GPT图片生成异步接口，通过 /v1/videos 调用。模型：gpt-image-2 / gpt-image-2-2K / gpt-image-2-4K',
          headers: [
            { name: 'Authorization', type: 'string', required: true, desc: 'Bearer YOUR_API_KEY' },
            { name: 'Content-Type', type: 'string', required: true, desc: 'application/json' },
          ],
          bodyParams: [
            { name: 'model', type: 'string', required: true, desc: 'gpt-image-2 | gpt-image-2-2K | gpt-image-2-4K' },
            { name: 'prompt', type: 'string', required: true, desc: '提示词' },
            { name: 'metadata', type: 'object', required: false, desc: '含 aspect_ratio / urls' },
          ],
          metadataParams: [
            { name: 'aspect_ratio', type: 'string', required: false, desc: '1:1/5:4/9:16/21:9/16:9/3:2/4:3/4:5/3:4/2:3' },
            { name: 'urls', type: 'string[]', required: false, desc: '参考图数组，最多5张' },
          ],
          response: { fields: [
            { name: 'id', type: 'string', desc: '任务ID' },
            { name: 'status', type: 'string', desc: 'queued / in_progress / completed / failed' },
            { name: 'progress', type: 'integer', desc: '0-100' },
            { name: 'video_url', type: 'string', desc: '图片URL（复用视频字段，仅completed）' },
            { name: 'error', type: 'object', desc: '错误信息（仅failed）' },
          ]},
          notes: ['as aspect_ratio（注意下划线）','结果在video_url字段（复用视频接口）','图片有效期5小时'],
        },
        {
          method: 'GET', path: '/v1/videos/{task_id}', name: '任务查询',
          desc: '通用任务查询接口，适用于所有通过 /v1/videos 提交的任务（香蕉、gpt-image-2、Sora、Veo、Omni等）',
          headers: [{ name: 'Authorization', type: 'string', required: true, desc: 'Bearer YOUR_API_KEY' }],
          response: { fields: [
            { name: 'id', type: 'string', desc: '任务ID' },
            { name: 'object', type: 'string', desc: 'video 或 image' },
            { name: 'model', type: 'string', desc: '模型名称' },
            { name: 'status', type: 'string', desc: 'queued / processing / completed / failed' },
            { name: 'progress', type: 'number', desc: '0-100' },
            { name: 'url', type: 'string', desc: '结果URL（仅completed）' },
            { name: 'error', type: 'string', desc: '错误信息（仅failed）' },
          ]},
          notes: ['轮询间隔建议3-5秒','状态流转：queued→processing→completed/failed','url仅completed时返回'],
        },
      ],
    },
    {
      group: '🎬 视频生成（Videos）',
      color: '#3b82f6',
      apis: [
        {
          method: 'POST', path: '/v1/videos', name: 'sora创建',
          desc: 'Sora 2 视频生成，支持文生视频和图生视频。模型：sora-2-12s',
          headers: [
            { name: 'Authorization', type: 'string', required: true, desc: 'Bearer YOUR_API_KEY' },
          ],
          bodyParams: [
            { name: 'model', type: 'string', required: true, desc: 'sora-2-12s' },
            { name: 'prompt', type: 'string', required: true, desc: '提示词' },
            { name: 'aspect_ratio', type: 'string', required: true, desc: '16:9（横屏）或 9:16（竖屏）' },
            { name: 'image_url', type: 'string', required: false, desc: '参考图URL（图生视频时与input_reference二选一）' },
            { name: 'input_reference', type: 'File', required: false, desc: '参考图文件（multipart）' },
          ],
          response: { fields: [
            { name: 'id', type: 'string', desc: '任务ID' },
            { name: 'object', type: 'string', desc: '"video"' },
            { name: 'status', type: 'string', desc: 'queued / in_progress / completed / failed' },
            { name: 'progress', type: 'integer', desc: '0-100' },
            { name: 'video_url', type: 'string', desc: '视频地址（仅completed）' },
          ]},
          notes: ['aspect_ratio必传','image_url与input_reference互斥','支持jpg/png/webp'],
        },
        {
          method: 'POST', path: '/v1/videos', name: 'Omni创建',
          desc: 'Omni Flash 视频生成，支持文生视频和最多7张参考图。模型：omni_flash-10s（10秒/720p）',
          headers: [
            { name: 'Authorization', type: 'string', required: true, desc: 'Bearer YOUR_API_KEY' },
          ],
          bodyParams: [
            { name: 'model', type: 'string', required: true, desc: 'omni_flash-10s' },
            { name: 'prompt', type: 'string', required: true, desc: '提示词' },
            { name: 'size', type: 'string', required: false, desc: '1280x720(横) / 720x1280(竖)' },
            { name: 'input_reference[]', type: '可重复', required: false, desc: '参考图（文件/URL/Base64），最多7张' },
          ],
          response: { fields: [
            { name: 'id', type: 'string', desc: '任务ID' },
            { name: 'status', type: 'string', desc: 'queued / processing / completed / failed' },
            { name: 'video_url', type: 'string', desc: '视频地址（仅completed）' },
            { name: 'size', type: 'string', desc: '视频尺寸' },
          ]},
          notes: ['支持multipart/form-data和application/json','JSON下图片用images数组','参考图上限7张'],
        },
        {
          method: 'POST', path: '/v1/videos', name: 'veo创建',
          desc: 'Veo 3.1 视频生成，支持文生视频、首尾帧、参考图三种模式',
          headers: [
            { name: 'Authorization', type: 'string', required: true, desc: 'Bearer YOUR_API_KEY' },
          ],
          bodyParams: [
            { name: 'model', type: 'string', required: true, desc: 'veo_3_1-fast | veo_3_1-fast-fl（首尾帧）' },
            { name: 'prompt', type: 'string', required: true, desc: '提示词' },
            { name: 'size', type: 'string', required: false, desc: '1280x720 / 1920x1080 / 720x1280 / 1080x1920' },
            { name: 'input_reference[]', type: '可重复', required: false, desc: '参考图（首尾帧1-2张，参考图1-3张）' },
          ],
          response: { fields: [
            { name: 'id', type: 'string', desc: '任务ID' },
            { name: 'status', type: 'string', desc: 'queued / processing / completed / failed' },
            { name: 'progress', type: 'integer', desc: '0-100' },
            { name: 'video_url', type: 'string', desc: '视频地址（仅completed）' },
            { name: 'size', type: 'string', desc: '视频尺寸' },
          ]},
          notes: ['veo_3_1-fast=文生/参考图','veo_3_1-fast-fl=首尾帧','首尾帧：第1张=首帧，第2张=尾帧','参考图上限3张'],
        },
        {
          method: 'POST', path: '/v1/videos', name: 'veo（直出15s）',
          desc: 'Veo 直出15秒视频，一次生成前8s+后7s。仅multipart/form-data。需要prompt+prompt_extend两段提示词',
          headers: [
            { name: 'Authorization', type: 'string', required: true, desc: 'Bearer YOUR_API_KEY' },
          ],
          bodyParams: [
            { name: 'model', type: 'string', required: true, desc: 'veo_3_1-fast-remix 等8种模型（见下方）' },
            { name: 'prompt', type: 'string', required: true, desc: '前8秒提示词' },
            { name: 'prompt_extend', type: 'string', required: true, desc: '后7秒延长提示词' },
            { name: 'size', type: 'string', required: false, desc: '1280x720 / 1920x1080等' },
            { name: 'input_reference[]', type: '可重复', required: false, desc: '参考图（首尾帧或参考图）' },
          ],
          metadataParams: [
            { name: '可用模型', type: 'string', required: false, desc: 'veo_3_1-fast-remix | veo_3_1-fast-fl-remix | veo_3_1-fast-hd-remix | veo_3_1-fast-fl-hd-remix | veo_3_1-hd-remix | veo_3_1-hd-fl-remix | veo_3_1-remix | veo_3_1-fl-remix' },
          ],
          response: { fields: [
            { name: 'data.status', type: 'string', desc: 'queued / processing / completed / failed' },
            { name: 'data.video_url', type: 'string', desc: '15s视频地址（completed）或8s（extend_failed）' },
            { name: 'data.first_video_url', type: 'string', desc: '前8秒视频（仅completed）' },
            { name: 'data.remix_id', type: 'string', desc: '第一段视频ID，可用于手动延长' },
            { name: 'data.error.code', type: 'string', desc: 'extend_failed / generate_failed' },
          ]},
          notes: ['仅multipart/form-data','含-fl=首尾帧，含-hd=1080p高清','延长失败时video_url仍返回可用8s视频','耗时约为单段2倍'],
        },
        {
          method: 'POST', path: '/v1/videos', name: 'Veo（延长至15s）',
          desc: 'Veo视频延长，对已有视频进行remix续写至15秒。需传入原视频remix_id',
          headers: [
            { name: 'Authorization', type: 'string', required: true, desc: 'Bearer YOUR_API_KEY' },
          ],
          bodyParams: [
            { name: 'model', type: 'string', required: true, desc: 'veo_3_1-fast-extend' },
            { name: 'remix_id', type: 'string', required: true, desc: '原视频video_id（格式video_xxx），从data.remix_id获取' },
            { name: 'prompt', type: 'string', required: true, desc: '延长提示词' },
          ],
          response: { fields: [
            { name: 'id', type: 'string', desc: '任务ID' },
            { name: 'status', type: 'string', desc: 'queued / processing / completed / failed' },
            { name: 'remixed_from_video_id', type: 'string', desc: '原视频ID' },
            { name: 'data.video_url', type: 'string', desc: '延长后视频地址' },
          ]},
          notes: ['原视频生成后12小时内可延长','提交后立即获取remix_id保存','支持JSON和multipart'],
        },
        {
          method: 'GET', path: '/v1/videos/{task_id}', name: '任务查询',
          desc: '通用任务查询接口，适用于所有视频/图片生成任务',
          headers: [{ name: 'Authorization', type: 'string', required: true, desc: 'Bearer YOUR_API_KEY' }],
          response: { fields: [
            { name: 'id', type: 'string', desc: '任务ID' },
            { name: 'object', type: 'string', desc: 'video 或 image' },
            { name: 'status', type: 'string', desc: 'queued / processing / completed / failed' },
            { name: 'progress', type: 'number', desc: '0-100' },
            { name: 'url', type: 'string', desc: '结果URL（仅completed）' },
            { name: 'error', type: 'string', desc: '错误信息' },
          ]},
          notes: ['轮询间隔3-5秒','404=任务不存在','500=服务器错误'],
        },
      ],
    },
  ]

  const totalApis = groups.reduce((s, g) => s + g.apis.length, 0)
  const [activeGroup, setActiveGroup] = useState(0)
  const [expandedApis, setExpandedApis] = useState({})
  const [searchText, setSearchText] = useState('')

  const filteredGroups = groups.filter(g =>
    !searchText || g.apis.some(a =>
      a.name.includes(searchText) || a.path.includes(searchText) || a.desc.includes(searchText) || g.group.includes(searchText)
    )
  )

  const METHOD_COLORS = {
    GET: 'bg-green-100 text-green-700', POST: 'bg-blue-100 text-blue-700',
    PUT: 'bg-amber-100 text-amber-700', DELETE: 'bg-red-100 text-red-700',
  }

  const GROUP_COLORS = { '🖼️ 图片生成（Images）':'#f66028', '🎬 视频生成（Videos）':'#3b82f6' }

  return (
    <div className="flex gap-5 h-full animate-fade-in">
      {/* Left sidebar */}
      <div className="w-56 shrink-0 bg-white rounded-xl border border-[var(--color-border)] overflow-hidden flex flex-col">
        <div className="p-4 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-orange-500 flex items-center justify-center text-white text-sm">
              <i className="ri-bear-smile-line"></i>
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--color-text-primary)]">章鱼哥API</h3>
              <p className="text-[10px] text-[var(--color-text-muted)]">{totalApis} 个接口 · 2 个分组</p>
            </div>
          </div>
          <div className="relative">
            <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] text-xs"></i>
            <input type="text" placeholder="搜索接口..." value={searchText}
              onChange={e => { setSearchText(e.target.value); if (filteredGroups.length > 0) setActiveGroup(0) }}
              className="w-full pl-7 pr-3 py-1.5 rounded-md border border-[var(--color-border)] text-xs focus:outline-none focus:border-orange-500" />
          </div>
        </div>
        <div className="flex-1 overflow-auto py-1">
          {filteredGroups.map((g, i) => (
            <button key={i} onClick={() => setActiveGroup(groups.indexOf(g))}
              className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors ${
                groups[activeGroup] === g
                  ? 'bg-[var(--color-accent-bg)] text-[var(--color-accent)] border-r-2 border-[var(--color-accent)] font-medium'
                  : 'text-[var(--color-text-secondary)] hover:bg-gray-50'
              }`}>
              <span className="w-5 h-5 rounded flex items-center justify-center text-white text-[10px]" style={{ background: g.color || '#f66028' }}>
                {g.apis.length}
              </span>
              {g.group.replace(/^[^\s]+\s/, '')}
            </button>
          ))}
        </div>
        <div className="p-3 border-t border-[var(--color-border)] text-[10px] text-[var(--color-text-muted)]">基地址：{BASE_URL}</div>
      </div>

      {/* Right content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold">章鱼哥API 文档</h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-orange-100 text-orange-700">
              <i className="ri-link"></i> {BASE_URL}
            </span>
          </div>
        </div>

        {/* Auth notice */}
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800 mb-4">
          <i className="ri-key-2-line mr-1.5"></i>
          <b>鉴权方式：</b>Bearer Token — 请求头 <code className="bg-amber-100 px-1 rounded">Authorization: Bearer {API_KEY}</code>
          &nbsp;|&nbsp; 所有接口通用此鉴权方式
        </div>

        {/* Tool → Model Mapping */}
        <div className="bg-white rounded-xl border border-[var(--color-border)] p-4 mb-4">
          <h3 className="text-sm font-bold mb-3">前端工具 → 章鱼哥模型映射</h3>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {[
              ['Banana作图', 'banana', 'nano_banana_2'],
              ['Image生成', 'gpt-image', 'gpt-image-2'],
              ['一键仿图', 'imitate', 'nano_banana_pro-1K'],
              ['装修设计', 'design', 'nano_banana_pro-2K'],
              ['局部编辑', 'inpaint', 'nano_banana_2'],
              ['手持产品', 'handhold', 'nano_banana_pro-1K'],
              ['一键换装', 'tryon', 'nano_banana_pro-1K'],
              ['可灵视频', 'kling', 'omni_flash-10s'],
              ['即梦2.0', 'jimeng', 'sora-2-12s'],
              ['爆款复刻', 'hotcopy', 'sora-2-12s'],
              ['视频口播', 'video-sales', 'veo_3_1-fast-fl'],
            ].map(([name, tool, model]) => (
              <div key={tool} className="flex items-center justify-between px-3 py-1.5 bg-gray-50 rounded-lg">
                <span className="font-medium">{name}</span>
                <span className="text-[var(--color-text-muted)]">→</span>
                <code className="bg-orange-50 text-orange-700 px-1.5 py-0.5 rounded text-[11px]">{model}</code>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-3 border-t border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
            <span className="text-amber-600 font-medium">未适配（仍需手动确认）：</span>
            电商笔记（product-note）、视频换人（wanxiang-使用悟空API）
          </div>
        </div>

        {filteredGroups.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-muted"><i className="ri-search-line text-3xl block mb-2"></i>未找到匹配接口</div>
        ) : groups[activeGroup] ? (
          <div className="space-y-3">
            {groups[activeGroup].apis.map((api, idx) => {
              if (searchText && !api.name.includes(searchText) && !api.path.includes(searchText) && !api.desc.includes(searchText)) return null
              const isExpanded = expandedApis[`${activeGroup}-${idx}`] ?? true
              return (
                <div key={idx} className="bg-white rounded-xl border border-[var(--color-border)] overflow-hidden">
                  <button onClick={() => setExpandedApis(prev => ({ ...prev, [`${activeGroup}-${idx}`]: !prev[`${activeGroup}-${idx}`] }))}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors text-left">
                    <span className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-bold ${METHOD_COLORS[api.method] || 'bg-gray-100 text-gray-600'}`}>
                      {api.method}
                    </span>
                    <code className="text-sm font-semibold flex-1 font-mono">{api.path}</code>
                    <span className="text-xs text-[var(--color-text-muted)]">{api.name}</span>
                    <i className={`text-xs text-[var(--color-text-muted)] transition-transform ${isExpanded ? 'ri-arrow-up-s-line' : 'ri-arrow-down-s-line'}`}></i>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-[var(--color-border)] px-4 py-3 space-y-4 bg-gray-50/30">
                      <p className="text-sm text-[var(--color-text-secondary)]">{api.desc}</p>

                      {api.headers && (
                        <div>
                          <h4 className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1.5"><i className="ri-key-2-line mr-1"></i>请求头</h4>
                          <div className="bg-white border border-[var(--color-border)] rounded-lg overflow-hidden">
                            <table className="w-full text-xs">
                              <thead><tr className="bg-gray-50 border-b border-[var(--color-border)]">
                                <th className="text-left px-3 py-1.5 font-semibold">参数名</th><th className="text-left px-3 py-1.5 font-semibold">类型</th><th className="text-left px-3 py-1.5 font-semibold">必填</th><th className="text-left px-3 py-1.5 font-semibold">说明</th>
                              </tr></thead>
                              <tbody className="divide-y divide-[var(--color-border)]">
                                {api.headers.map((h, hi) => (
                                  <tr key={hi}>
                                    <td className="px-3 py-1.5 font-mono text-[var(--color-accent)]">{h.name}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{h.type}</td>
                                    <td className="px-3 py-1.5">{h.required ? <span className="text-red-500 font-bold">是</span> : <span className="text-gray-400">否</span>}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{h.desc}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {api.bodyParams && (
                        <div>
                          <h4 className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1.5"><i className="ri-braces-line mr-1"></i>请求体参数</h4>
                          <div className="bg-white border border-[var(--color-border)] rounded-lg overflow-hidden">
                            <table className="w-full text-xs">
                              <thead><tr className="bg-gray-50 border-b border-[var(--color-border)]">
                                <th className="text-left px-3 py-1.5 font-semibold">参数名</th><th className="text-left px-3 py-1.5 font-semibold">类型</th><th className="text-left px-3 py-1.5 font-semibold">必填</th><th className="text-left px-3 py-1.5 font-semibold">说明</th>
                              </tr></thead>
                              <tbody className="divide-y divide-[var(--color-border)]">
                                {api.bodyParams.map((p, pi) => (
                                  <tr key={pi}>
                                    <td className="px-3 py-1.5 font-mono text-[var(--color-accent)]">{p.name}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{p.type}</td>
                                    <td className="px-3 py-1.5">{p.required ? <span className="text-red-500 font-bold">是</span> : <span className="text-gray-400">否</span>}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{p.desc}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {api.metadataParams && (
                        <div>
                          <h4 className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1.5"><i className="ri-braces-line mr-1"></i>扩展参数</h4>
                          <div className="bg-white border border-[var(--color-border)] rounded-lg overflow-hidden">
                            <table className="w-full text-xs">
                              <thead><tr className="bg-gray-50 border-b border-[var(--color-border)]">
                                <th className="text-left px-3 py-1.5 font-semibold">参数名</th><th className="text-left px-3 py-1.5 font-semibold">类型</th><th className="text-left px-3 py-1.5 font-semibold">必填</th><th className="text-left px-3 py-1.5 font-semibold">说明</th>
                              </tr></thead>
                              <tbody className="divide-y divide-[var(--color-border)]">
                                {api.metadataParams.map((p, pi) => (
                                  <tr key={pi}>
                                    <td className="px-3 py-1.5 font-mono text-[var(--color-accent)]">{p.name}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{p.type}</td>
                                    <td className="px-3 py-1.5">{p.required ? <span className="text-red-500 font-bold">是</span> : <span className="text-gray-400">否</span>}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{p.desc}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {api.response && (
                        <div>
                          <h4 className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1.5"><i className="ri-arrow-go-back-line mr-1"></i>返回字段</h4>
                          <div className="bg-white border border-[var(--color-border)] rounded-lg overflow-hidden">
                            <table className="w-full text-xs">
                              <thead><tr className="bg-gray-50 border-b border-[var(--color-border)]">
                                <th className="text-left px-3 py-1.5 font-semibold">字段名</th><th className="text-left px-3 py-1.5 font-semibold">类型</th><th className="text-left px-3 py-1.5 font-semibold">说明</th>
                              </tr></thead>
                              <tbody className="divide-y divide-[var(--color-border)]">
                                {api.response.fields.map((f, fi) => (
                                  <tr key={fi}>
                                    <td className="px-3 py-1.5 font-mono text-[var(--color-accent)]">{f.name}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{f.type}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{f.desc}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {api.notes && (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-800 space-y-1">
                          <div className="font-semibold mb-1"><i className="ri-information-line mr-1"></i>注意事项</div>
                          {api.notes.map((note, ni) => (
                            <div key={ni} className="flex gap-2"><span className="text-blue-400 mt-0.5">•</span><span>{note}</span></div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/* ═══════════════════════════ Wukong API View ═══════════════════════════ */
function WukongApiView() {
  const BASE_URL = import.meta.env.VITE_WUKONG_API_BASE || 'https://api.opclab.vip'

  const groups = [
    {
      group: '🎬 动作控制',
      color: '#f66028',
      apis: [
        {
          method: 'POST', path: '/kling/v1/videos/motion-control', name: '生成动作控制视频',
          desc: '上传参考图和参考视频，通过动作控制生成指定人物外观和运动的视频。支持标准(std)和专家(pro)两种模式。',
          headers: [
            { name: 'Content-Type', type: 'string', required: false, desc: 'application/json' },
            { name: 'Authorization', type: 'string', required: true, desc: 'Bearer sk-OlGqhsWRTl8P4ytjwAaAc2PkdgrrQstvWxqzISjQmLh45JyU' },
          ],
          bodyParams: [
            { name: 'model_name', type: 'string', required: false, desc: '默认 kling-v2-6；也支持 kling-v3' },
            { name: 'prompt', type: 'string', required: false, desc: '文本提示词（正向/负向描述），用于添加元素和镜头效果。最大 2500 字符' },
            { name: 'image_url', type: 'string', required: true, desc: '参考图 URL 或 Base64。jpg/png，≤10MB，≥300px，人物占画面>5%。写实/动漫均可，写实更佳。无遮挡' },
            { name: 'video_url', type: 'string', required: true, desc: '参考视频。须含唯一写实人物（全身/半身），头部可见。无遮挡、无转场、无镜头运动、无复杂动作。mp4/mov，≤100MB，≥3秒' },
            { name: 'element_list', type: 'array', required: false, desc: '引用主体列表。当前仅支持 1 个主体，每项含 element_id' },
            { name: 'keep_original_sound', type: 'string', required: false, desc: 'yes（保留原声）或 no（不保留）' },
            { name: 'character_orientation', type: 'string', required: true, desc: 'image（匹配图片朝向，视频≤10s）或 video（匹配视频朝向，视频≤30s）' },
            { name: 'mode', type: 'string', required: true, desc: 'std（标准，高性价比）或 pro（专家，更高质量）' },
            { name: 'callback_url', type: 'string', required: false, desc: '回调地址' },
            { name: 'external_task_id', type: 'string', required: false, desc: '外部任务标识' },
            { name: 'watermark_info', type: 'object[]', required: false, desc: '水印配置。含 watermark_info(bool): true=生成水印。暂不支持自定义水印' },
          ],
          response: { fields: [
            { name: '（动态响应）', type: 'object', desc: '请求成功返回 200，响应体结构见实际返回' },
          ]},
          notes: [
            'image 模式下参考视频最长 10 秒；video 模式下最长 30 秒',
            '参考图人物须占画面 >5%，写实风格效果更佳',
            '参考视频要求单人、写实风格、无镜头切换、无复杂翻转动作',
            'element_list 暂仅支持 1 个主体，且引用主体时强制使用视频朝向',
          ],
        },
        {
          method: 'GET', path: '/kling/v1/videos/motion-control/{id}', name: '查询任务（单个）',
          desc: '根据任务 ID 查询动作控制任务的执行状态和结果。',
          headers: [
            { name: 'Content-Type', type: 'string', required: false, desc: 'application/json' },
            { name: 'Authorization', type: 'string', required: true, desc: 'Bearer sk-OlGqhsWRTl8P4ytjwAaAc2PkdgrrQstvWxqzISjQmLh45JyU' },
          ],
          pathParams: [
            { name: 'id', type: 'string', required: true, desc: '任务标识符（由生成接口返回）' },
          ],
          response: { fields: [
            { name: '（动态响应）', type: 'object', desc: '请求成功返回 200，常见字段含 status、video_url、error 等' },
          ]},
          notes: [
            '轮询间隔建议 3-5 秒',
            '任务状态：queued → processing → completed / failed',
          ],
        },
      ],
    },
  ]

  const totalApis = groups.reduce((s, g) => s + g.apis.length, 0)
  const [expandedApis, setExpandedApis] = useState({})

  const METHOD_COLORS = {
    GET: 'bg-green-100 text-green-700', POST: 'bg-blue-100 text-blue-700',
    PUT: 'bg-amber-100 text-amber-700', DELETE: 'bg-red-100 text-red-700',
  }

  return (
    <div className="flex gap-5 h-full animate-fade-in">
      {/* Left sidebar */}
      <div className="w-56 shrink-0 bg-white rounded-xl border border-[var(--color-border)] overflow-hidden flex flex-col">
        <div className="p-4 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-orange-500 flex items-center justify-center text-white text-sm">
              <i className="ri-flight-takeoff-line"></i>
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--color-text-primary)]">悟空API</h3>
              <p className="text-[10px] text-[var(--color-text-muted)]">{totalApis} 个接口 · 1 个分组</p>
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-auto py-1">
          {groups.map((g, i) => (
            <div key={i} className="px-3 py-2 text-xs flex items-center gap-2 bg-[var(--color-accent-bg)] text-[var(--color-accent)] border-r-2 border-[var(--color-accent)] font-medium">
              <span className="w-5 h-5 rounded flex items-center justify-center text-white text-[10px]" style={{ background: g.color || '#f66028' }}>
                {g.apis.length}
              </span>
              动作控制
            </div>
          ))}
        </div>
        <div className="p-3 border-t border-[var(--color-border)] text-[10px] text-[var(--color-text-muted)]">基地址：{BASE_URL}</div>
      </div>

      {/* Right content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold">悟空API 文档</h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-orange-100 text-orange-700">
              <i className="ri-link"></i> {BASE_URL}
            </span>
          </div>
        </div>

        {/* Auth notice */}
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800 mb-4">
          <i className="ri-key-2-line mr-1.5"></i>
          <b>鉴权方式：</b>Bearer Token — 请求头 <code className="bg-amber-100 px-1 rounded">Authorization: Bearer sk-OlGqhsWRTl8P4ytjwAaAc2PkdgrrQstvWxqzISjQmLh45JyU</code>
          &nbsp;|&nbsp; 所有接口通用此鉴权方式
        </div>

        {/* Display all groups (currently just one) */}
        {groups.map((group, gi) => (
          <div key={gi} className="space-y-3">
            {group.apis.map((api, idx) => {
              const isExpanded = expandedApis[`${gi}-${idx}`] ?? true
              return (
                <div key={idx} className="bg-white rounded-xl border border-[var(--color-border)] overflow-hidden">
                  <button
                    onClick={() => setExpandedApis(prev => ({ ...prev, [`${gi}-${idx}`]: !prev[`${gi}-${idx}`] }))}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors text-left"
                  >
                    <span className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-bold ${METHOD_COLORS[api.method] || 'bg-gray-100 text-gray-600'}`}>
                      {api.method}
                    </span>
                    <code className="text-sm font-semibold flex-1 font-mono">{api.path}</code>
                    <span className="text-xs text-[var(--color-text-muted)]">{api.name}</span>
                    <i className={`text-xs text-[var(--color-text-muted)] transition-transform ${isExpanded ? 'ri-arrow-up-s-line' : 'ri-arrow-down-s-line'}`}></i>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-[var(--color-border)] px-4 py-3 space-y-4 bg-gray-50/30">
                      <p className="text-sm text-[var(--color-text-secondary)]">{api.desc}</p>

                      {api.headers && (
                        <div>
                          <h4 className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1.5">
                            <i className="ri-key-2-line mr-1"></i>请求头
                          </h4>
                          <div className="bg-white border border-[var(--color-border)] rounded-lg overflow-hidden">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="bg-gray-50 border-b border-[var(--color-border)]">
                                  <th className="text-left px-3 py-1.5 font-semibold">参数名</th>
                                  <th className="text-left px-3 py-1.5 font-semibold">类型</th>
                                  <th className="text-left px-3 py-1.5 font-semibold">必填</th>
                                  <th className="text-left px-3 py-1.5 font-semibold">说明</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--color-border)]">
                                {api.headers.map((h, hi) => (
                                  <tr key={hi}>
                                    <td className="px-3 py-1.5 font-mono text-[var(--color-accent)]">{h.name}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{h.type}</td>
                                    <td className="px-3 py-1.5">{h.required ? <span className="text-red-500 font-bold">是</span> : <span className="text-gray-400">否</span>}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{h.desc}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {api.pathParams && (
                        <div>
                          <h4 className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1.5">
                            <i className="ri-link-m mr-1"></i>路径参数
                          </h4>
                          <div className="bg-white border border-[var(--color-border)] rounded-lg overflow-hidden">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="bg-gray-50 border-b border-[var(--color-border)]">
                                  <th className="text-left px-3 py-1.5 font-semibold">参数名</th>
                                  <th className="text-left px-3 py-1.5 font-semibold">类型</th>
                                  <th className="text-left px-3 py-1.5 font-semibold">必填</th>
                                  <th className="text-left px-3 py-1.5 font-semibold">说明</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--color-border)]">
                                {api.pathParams.map((p, pi) => (
                                  <tr key={pi}>
                                    <td className="px-3 py-1.5 font-mono text-[var(--color-accent)]">{p.name}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{p.type}</td>
                                    <td className="px-3 py-1.5">{p.required ? <span className="text-red-500 font-bold">是</span> : <span className="text-gray-400">否</span>}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{p.desc}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {api.bodyParams && (
                        <div>
                          <h4 className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1.5">
                            <i className="ri-braces-line mr-1"></i>请求体参数
                          </h4>
                          <div className="bg-white border border-[var(--color-border)] rounded-lg overflow-hidden">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="bg-gray-50 border-b border-[var(--color-border)]">
                                  <th className="text-left px-3 py-1.5 font-semibold">参数名</th>
                                  <th className="text-left px-3 py-1.5 font-semibold">类型</th>
                                  <th className="text-left px-3 py-1.5 font-semibold">必填</th>
                                  <th className="text-left px-3 py-1.5 font-semibold">说明</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--color-border)]">
                                {api.bodyParams.map((p, pi) => (
                                  <tr key={pi}>
                                    <td className="px-3 py-1.5 font-mono text-[var(--color-accent)]">{p.name}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{p.type}</td>
                                    <td className="px-3 py-1.5">{p.required ? <span className="text-red-500 font-bold">是</span> : <span className="text-gray-400">否</span>}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{p.desc}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {api.response && (
                        <div>
                          <h4 className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1.5">
                            <i className="ri-arrow-go-back-line mr-1"></i>返回字段
                          </h4>
                          <div className="bg-white border border-[var(--color-border)] rounded-lg overflow-hidden">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="bg-gray-50 border-b border-[var(--color-border)]">
                                  <th className="text-left px-3 py-1.5 font-semibold">字段名</th>
                                  <th className="text-left px-3 py-1.5 font-semibold">类型</th>
                                  <th className="text-left px-3 py-1.5 font-semibold">说明</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--color-border)]">
                                {api.response.fields.map((f, fi) => (
                                  <tr key={fi}>
                                    <td className="px-3 py-1.5 font-mono text-[var(--color-accent)]">{f.name}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{f.type}</td>
                                    <td className="px-3 py-1.5 text-[var(--color-text-secondary)]">{f.desc}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {api.notes && (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-800 space-y-1">
                          <div className="font-semibold mb-1"><i className="ri-information-line mr-1"></i>注意事项</div>
                          {api.notes.map((note, ni) => (
                            <div key={ni} className="flex gap-2"><span className="text-blue-400 mt-0.5">•</span><span>{note}</span></div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

export default App
