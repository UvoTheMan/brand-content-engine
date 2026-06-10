import { useState } from 'react'
import Generator from './Generator'
import Tracker from './Tracker'
import './App.css'

export default function App() {
  const [tab, setTab] = useState('generator')

  return (
    <div className="app">
      <div className="topbar">
        <div className="topbar-left">
          <span className="logo">⚡ Brand Engine</span>
          <span className="tagline">Ugee · 180-day campaign</span>
        </div>
        <div className="tabs">
          <button
            className={tab === 'generator' ? 'tab active' : 'tab'}
            onClick={() => setTab('generator')}
          >
            Post Generator
          </button>
          <button
            className={tab === 'tracker' ? 'tab active' : 'tab'}
            onClick={() => setTab('tracker')}
          >
            Progress Tracker
          </button>
        </div>
      </div>
      <div className="content">
        {tab === 'generator' ? <Generator /> : <Tracker />}
      </div>
    </div>
  )
}