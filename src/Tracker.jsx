import { useState, useEffect } from 'react'
import { supabase } from './supabase'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const PHASES = [
  { label: 'Phase 1 — Introduction & foundations', weeks: [1,2,3,4,5,6,7,8] },
  { label: 'Phase 2 — Building credibility', weeks: [9,10,11,12,13,14,15,16,17,18] },
  { label: 'Phase 3 — Thought leadership', weeks: [19,20,21,22,23,24,25,26] },
]

export default function Tracker() {
  const [tracker, setTracker] = useState({})
  const [filter, setFilter] = useState('all')
  const [modal, setModal] = useState(null)
  const [modalStatus, setModalStatus] = useState('todo')
  const [modalNote, setModalNote] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => { loadTracker() }, [])

  async function loadTracker() {
    const { data } = await supabase.from('post_tracker').select('*')
    if (data) {
      const map = {}
      data.forEach(row => {
        if (!map[row.week_number]) map[row.week_number] = {}
        map[row.week_number][row.day_name] = { status: row.status, note: row.note }
      })
      setTracker(map)
    }
  }

  function getEntry(w, d) {
    return tracker[w]?.[d] || { status: 'todo', note: '' }
  }

  function getStats() {
    let p = 0, s = 0, x = 0, t = 0
    for (let w = 1; w <= 26; w++) {
      DAYS.forEach(d => {
        const st = getEntry(w, d).status
        if (st === 'posted') p++
        else if (st === 'scheduled') s++
        else if (st === 'skipped') x++
        else t++
      })
    }
    return { p, s, x, t }
  }

  function weekStatus(w) {
    const posted = DAYS.filter(d => getEntry(w, d).status === 'posted').length
    const sched = DAYS.filter(d => getEntry(w, d).status === 'scheduled').length
    const skipped = DAYS.filter(d => getEntry(w, d).status === 'skipped').length
    if (posted + skipped === 6) return 'done'
    if (posted > 0 || sched > 0 || skipped > 0) return 'partial'
    return 'todo'
  }

  function openModal(w, d) {
    const entry = getEntry(w, d)
    setModal({ week: w, day: d })
    setModalStatus(entry.status)
    setModalNote(entry.note || '')
  }

  async function saveModal() {
    if (!modal) return
    setSaving(true)
    const { week, day } = modal
    await supabase.from('post_tracker').upsert(
      { week_number: week, day_name: day, status: modalStatus, note: modalNote, updated_at: new Date().toISOString() },
      { onConflict: 'week_number,day_name' }
    )
    setTracker(prev => ({
      ...prev,
      [week]: { ...prev[week], [day]: { status: modalStatus, note: modalNote } }
    }))
    setSaving(false)
    setModal(null)
  }

  async function resetAll() {
    if (!confirm('Reset all progress? This cannot be undone.')) return
    await supabase.from('post_tracker').delete().neq('id', '00000000-0000-0000-0000-000000000000')
    setTracker({})
  }

  function exportCSV() {
    let csv = 'Week,Day,Day Number,Status,Note\n'
    for (let w = 1; w <= 26; w++) {
      DAYS.forEach((d, i) => {
        const e = getEntry(w, d)
        csv += `${w},${d},${(w - 1) * 6 + (i + 1)},${e.status},"${(e.note || '').replace(/"/g, '""')}"\n`
      })
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = 'brand-tracker.csv'; a.click()
  }

  const stats = getStats()
  const pct = Math.round((stats.p / 156) * 100)

  return (
    <div>
      <div className="stat-row" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
        <div className="stat"><div className="stat-val">{stats.p}</div><div className="stat-lbl">posted</div></div>
        <div className="stat"><div className="stat-val">{stats.s}</div><div className="stat-lbl">scheduled</div></div>
        <div className="stat"><div className="stat-val">{stats.x}</div><div className="stat-lbl">skipped</div></div>
        <div className="stat"><div className="stat-val">{stats.t}</div><div className="stat-lbl">remaining</div></div>
      </div>

      <div className="prog-wrap">
        <div className="prog-top">
          <span className="prog-label">Campaign progress — {stats.p} of 156 posts published</span>
          <span style={{ fontWeight: 600 }}>{pct}%</span>
        </div>
        <div className="prog-track">
          <div className="prog-fill" style={{ width: pct + '%' }}></div>
        </div>
      </div>

      <div className="filter-row">
        {['all', 'active', 'done', 'todo'].map(f => (
          <button key={f} className={`fbtn ${filter === f ? 'active' : ''}`}
            onClick={() => setFilter(f)}>
            {f === 'all' ? 'All weeks' : f === 'active' ? 'In progress' : f === 'done' ? 'Completed' : 'Not started'}
          </button>
        ))}
        <div className="legend">
          <span className="li"><span className="ld l-p"></span>Posted</span>
          <span className="li"><span className="ld l-s"></span>Scheduled</span>
          <span className="li"><span className="ld l-x"></span>Skipped</span>
          <span className="li"><span className="ld l-t"></span>To do</span>
        </div>
      </div>

      {PHASES.map(phase => {
        const visible = phase.weeks.filter(w => {
          const ws = weekStatus(w)
          if (filter === 'all') return true
          if (filter === 'done') return ws === 'done'
          if (filter === 'active') return ws === 'partial'
          if (filter === 'todo') return ws === 'todo'
          return true
        })
        if (!visible.length) return null
        return (
          <div key={phase.label} className="phase-section">
            <div className="phase-label">{phase.label}<span className="phase-line"></span></div>
            <div className="week-grid">
              {visible.map(w => {
                const ws = weekStatus(w)
                const posted = DAYS.filter(d => getEntry(w, d).status === 'posted').length
                const sched = DAYS.filter(d => getEntry(w, d).status === 'scheduled').length
                const skipped = DAYS.filter(d => getEntry(w, d).status === 'skipped').length
                return (
                  <div key={w} className="week-card">
                    <div className="wc-head">
                      <div>
                        <div className="wc-title">Week {w}</div>
                        <div className="wc-sub">Days {(w-1)*6+1}–{w*6}</div>
                      </div>
                      <span className={`wbadge ${ws === 'done' ? 'wb-done' : ws === 'partial' ? 'wb-part' : 'wb-todo'}`}>
                        {ws === 'done' ? 'Complete' : ws === 'partial' ? 'In progress' : 'Not started'}
                      </span>
                    </div>
                    <div className="days-row">
                      {DAYS.map((d, i) => {
                        const entry = getEntry(w, d)
                        return (
                          <div key={d} className={`dot ${entry.status}`}
                            title={`Day ${(w-1)*6+(i+1)} (${d}) — ${entry.status}${entry.note ? ': ' + entry.note : ''}`}
                            onClick={() => openModal(w, d)}>
                            {d[0]}
                          </div>
                        )
                      })}
                    </div>
                    {(posted > 0 || sched > 0 || skipped > 0) && (
                      <div className="wc-mini-stat">
                        {posted > 0 && <span className="ms ms-p">{posted} posted</span>}
                        {sched > 0 && <span className="ms ms-s">{sched} scheduled</span>}
                        {skipped > 0 && <span className="ms ms-x">{skipped} skipped</span>}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}

      <div className="bottom-row">
        <button className="abtn" onClick={exportCSV}>⬇ Export CSV</button>
        <button className="abtn danger" onClick={resetAll}>🗑 Reset all</button>
      </div>

      {modal && (
        <div className="modal-overlay" onClick={e => { if (e.target.classList.contains('modal-overlay')) setModal(null) }}>
          <div className="modal">
            <h3>Week {modal.week} — {modal.day}</h3>
            <div className="modal-meta">Day {(modal.week - 1) * 6 + (DAYS.indexOf(modal.day) + 1)} of 180</div>
            <div className="status-grid">
              {['posted', 'scheduled', 'skipped', 'todo'].map(s => (
                <button key={s} className={`sopt ${modalStatus === s ? 'active-' + s : ''}`}
                  onClick={() => setModalStatus(s)}>
                  {s === 'posted' ? '✓ Posted' : s === 'scheduled' ? '⏰ Scheduled' : s === 'skipped' ? '✕ Skipped' : '— To do'}
                </button>
              ))}
            </div>
            <textarea rows="2" value={modalNote} onChange={e => setModalNote(e.target.value)}
              placeholder="Note: topic, link, engagement numbers..." />
            <div className="modal-btns">
              <button className="btn-cancel" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn-save" onClick={saveModal} disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}