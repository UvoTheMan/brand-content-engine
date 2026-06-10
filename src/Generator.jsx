import { useState, useEffect } from 'react'
import { supabase } from './supabase'

const PILLARS = [
  'SQL & data wrangling',
  'Python & pandas/matplotlib',
  'ML & AI concepts',
  'Pharmacy × data science',
  'African tech & career journey',
  'Web3 & blockchain data',
  'Data career & job hunting',
]

const DEFAULT_ACTIVE = [0, 1, 2, 3, 4]

export default function Generator() {
  const [apiKey, setApiKey] = useState('')
  const [weekNum, setWeekNum] = useState(1)
  const [tone, setTone] = useState('educational and clear')
  const [activePillars, setActivePillars] = useState(DEFAULT_ACTIVE)
  const [allWeeks, setAllWeeks] = useState({})
  const [activeTab, setActiveTab] = useState({})
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [currentWeek, setCurrentWeek] = useState(null)

  useEffect(() => {
    const saved = localStorage.getItem('ugee_apikey')
    if (saved) setApiKey(saved)
    loadAllWeeks()
  }, [])

  async function loadAllWeeks() {
    const { data } = await supabase
      .from('generated_weeks')
      .select('*')
      .order('week_number')
    if (data) {
      const map = {}
      const tabs = {}
      data.forEach(row => {
        map[row.week_number] = row.days
        tabs[row.week_number] = {}
        row.days.forEach(d => { tabs[row.week_number][d.day] = 'twitter' })
      })
      setAllWeeks(map)
      setActiveTab(tabs)
      if (data.length > 0) setCurrentWeek(data[0].week_number)
    }
  }

  function saveKey() {
    localStorage.setItem('ugee_apikey', apiKey)
    alert('API key saved!')
  }

  function togglePillar(i) {
    setActivePillars(prev =>
      prev.includes(i) ? prev.filter(p => p !== i) : [...prev, i]
    )
  }

  async function generateWeek() {
    if (!apiKey) { setError('Please enter your Anthropic API key.'); return }
    if (activePillars.length === 0) { setError('Select at least one content pillar.'); return }
    setError('')
    setLoading(true)
    setProgress(10)

    const pillars = activePillars.map(i => PILLARS[i])
    const interval = setInterval(() => setProgress(p => Math.min(p + 3, 85)), 400)

    const prompt = `You are a personal brand content strategist for a data science professional. Generate 6 days of social media posts (Mon–Sat) for week ${weekNum} of a 180-day brand-building campaign.

ABOUT THE PERSON:
- Doctor of Pharmacy (Pharm.D) graduate, pivoting to data science
- Advanced SQL, intermediate Python, currently learning pandas and matplotlib (learning in public)
- Based in Nigeria, multilingual (English, Yoruba, Igbo)
- GitHub: UvoTheMan | Building Web3 + health data projects
- Unique angle: combines clinical pharmacy knowledge with data science

SKILL PROGRESSION — Week ${weekNum} of 26:
- Weeks 1-8: Introduce the transition. SQL confidence, Python basics, just starting pandas/matplotlib. Humble, curious tone.
- Weeks 9-18: Show progress. Share pandas wins, first matplotlib charts, ML fundamentals. More confident.
- Weeks 19-26: Thought leadership. Complete projects, opinionated takes on AI in healthcare, mentor others.
Current week feel: ${weekNum <= 8 ? 'early learner, establishing identity' : weekNum <= 18 ? 'growing practitioner, sharing real progress' : 'established voice, giving back and leading'}.

ACTIVE PILLARS: ${pillars.join(', ')}
TONE: ${tone}

For EACH of 6 days produce:
- DAY: Monday through Saturday
- PILLAR: which active pillar
- POST TYPE: Mon=concept explainer | Tue=quick tip | Wed=opinion/hot take | Thu=personal story | Fri=resource/project | Sat=question/poll
- TWITTER: max 280 chars, hook-first, max 2 hashtags. Use 🧵 if thread opener.
- LINKEDIN: 150-250 words, narrative, personal angle, end with question, 3-5 hashtags.

Make posts feel genuinely human. Use specific numbers, real tools, real examples. Reference actual pandas/matplotlib functions when relevant. Reference Nigerian/African context where natural.

Respond ONLY with valid JSON, no markdown, no backticks:
{"days":[{"day":"Monday","pillar":"pillar name","postType":"post type","twitter":"tweet","linkedin":"linkedin post"}]}`

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 4000,
          messages: [{ role: 'user', content: prompt }]
        })
      })

      clearInterval(interval)
      setProgress(100)
      if (!res.ok) {
        const e = await res.json()
        throw new Error(e.error?.message || 'API error ' + res.status)
      }
      const data = await res.json()
      const raw = data.content.map(b => b.text || '').join('')
      const parsed = JSON.parse(raw.replace(/```json|```/g, '').trim())

      await supabase.from('generated_weeks').upsert(
        { week_number: weekNum, days: parsed.days, updated_at: new Date().toISOString() },
        { onConflict: 'week_number' }
      )

      setAllWeeks(prev => ({ ...prev, [weekNum]: parsed.days }))
      setActiveTab(prev => {
        const tabs = { ...prev, [weekNum]: {} }
        parsed.days.forEach(d => { tabs[weekNum][d.day] = 'twitter' })
        return tabs
      })
      setCurrentWeek(weekNum)
    } catch (e) {
      setError('Error: ' + e.message)
    }
    clearInterval(interval)
    setLoading(false)
    setProgress(0)
  }

  function switchPlatform(wk, day, platform) {
    setActiveTab(prev => ({ ...prev, [wk]: { ...prev[wk], [day]: platform } }))
  }

  function copyPost(wk, day) {
    const platform = activeTab[wk]?.[day] || 'twitter'
    const dayData = allWeeks[wk]?.find(d => d.day === day)
    if (!dayData) return
    const text = platform === 'twitter' ? dayData.twitter : dayData.linkedin
    navigator.clipboard.writeText(text)
  }

  function exportWeek(wk) {
    const days = allWeeks[wk]
    if (!days) return
    let txt = `WEEK ${wk} — BRAND POSTS\n${'='.repeat(40)}\n\n`
    days.forEach(d => {
      txt += `${d.day.toUpperCase()} | ${d.pillar}\n${'-'.repeat(30)}\nTWITTER/X:\n${d.twitter}\n\nLINKEDIN:\n${d.linkedin}\n\n${'='.repeat(40)}\n\n`
    })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' }))
    a.download = `brand-posts-week-${wk}.txt`
    a.click()
  }

  const weeks = Object.keys(allWeeks).map(Number).sort((a, b) => a - b)

  return (
    <div>
      <div className="card">
        <div style={{ marginBottom: '1rem' }}>
          <label>Anthropic API Key</label>
          <div className="api-row">
            <input className="api-input" type="password" value={apiKey}
              onChange={e => setApiKey(e.target.value)} placeholder="sk-ant-..." />
            <button className="action-btn" onClick={saveKey}>Save</button>
          </div>
          <p className="api-note">Get your key at <a href="https://console.anthropic.com" target="_blank">console.anthropic.com</a></p>
        </div>

        <div className="controls">
          <div>
            <label>Week number</label>
            <select value={weekNum} onChange={e => setWeekNum(Number(e.target.value))}>
              {Array.from({ length: 26 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  Week {i + 1} (Days {i * 6 + 1}–{(i + 1) * 6})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label>Tone</label>
            <select value={tone} onChange={e => setTone(e.target.value)}>
              <option value="educational and clear">Educational & clear</option>
              <option value="bold and opinionated">Bold & opinionated</option>
              <option value="personal and story-driven">Personal & story-driven</option>
              <option value="casual and conversational">Casual & conversational</option>
            </select>
          </div>
          <div className="full">
            <label>Content pillars</label>
            <div className="pillars">
              {PILLARS.map((p, i) => (
                <span key={i}
                  className={`pillar-tag ${activePillars.includes(i) ? 'active' : ''}`}
                  onClick={() => togglePillar(i)}>
                  {p}
                </span>
              ))}
            </div>
          </div>
        </div>

        <button className="gen-btn" onClick={generateWeek} disabled={loading}>
          {loading ? '⏳ Generating...' : `✨ Generate week ${weekNum}`}
        </button>

        {error && <div className="error">{error}</div>}

        {loading && (
          <div className="loading-card">
            <div className="spinner"></div>
            <div>Crafting 6 days of posts for week {weekNum}...</div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: progress + '%' }}></div>
            </div>
          </div>
        )}
      </div>

      {weeks.length > 0 && (
        <div className="stat-row">
          <div className="stat">
            <div className="stat-val">{weeks.length}</div>
            <div className="stat-lbl">weeks generated</div>
          </div>
          <div className="stat">
            <div className="stat-val">{weeks.length * 12}</div>
            <div className="stat-lbl">total posts</div>
          </div>
          <div className="stat">
            <div className="stat-val">180</div>
            <div className="stat-lbl">day campaign</div>
          </div>
        </div>
      )}

      {weeks.length > 0 && (
        <>
          <div className="week-tabs">
            {weeks.map(w => (
              <button key={w}
                className={`wtab ${currentWeek === w ? 'active' : ''}`}
                onClick={() => setCurrentWeek(w)}>
                W{w}
              </button>
            ))}
          </div>
          <div className="actions-row">
            <button className="action-btn" onClick={() => exportWeek(currentWeek)}>
              ⬇ Export week {currentWeek}
            </button>
          </div>
          {currentWeek && allWeeks[currentWeek]?.map(day => {
            const platform = activeTab[currentWeek]?.[day.day] || 'twitter'
            const content = platform === 'twitter' ? day.twitter : day.linkedin
            return (
              <div key={day.day} className="day-card">
                <div className="day-header">
                  <span className="day-label">
                    {day.day} <span className="pillar-badge">{day.pillar}</span>
                  </span>
                  <span style={{ fontSize: '11px', color: '#9b9b97' }}>{day.postType}</span>
                </div>
                <div className="ptabs">
                  <button
                    className={`ptab ${platform === 'twitter' ? 'active' : ''}`}
                    onClick={() => switchPlatform(currentWeek, day.day, 'twitter')}>
                    Twitter/X
                  </button>
                  <button
                    className={`ptab ${platform === 'linkedin' ? 'active' : ''}`}
                    onClick={() => switchPlatform(currentWeek, day.day, 'linkedin')}>
                    LinkedIn
                  </button>
                </div>
                <div className="post-content">
                  <p className="post-text">{content}</p>
                </div>
                <div className="post-actions">
                  <button className="copy-btn" onClick={() => copyPost(currentWeek, day.day)}>
                    Copy
                  </button>
                  <span className="char-count">
                    {platform === 'twitter'
                      ? content?.length + ' chars'
                      : content?.split(' ').length + ' words'}
                  </span>
                </div>
              </div>
            )
          })}
        </>
      )}

      {weeks.length === 0 && !loading && (
        <div className="empty">Select a week and click generate to create your posts</div>
      )}
    </div>
  )
}