import { useEffect, useState } from 'react'
import AudioPlayer from './components/AudioPlayer'
import { createHabit, deleteHabit, getHabits, setHabitDone } from './services/api'
import { VOICES, speakHabits } from './services/pollyService'
import { base64ToMp3Blob } from './utils/audioUtils'

function App() {
  // Habit list. status: "loading" | "ready" | "error"
  const [habits, setHabits] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [newName, setNewName] = useState('')

  // Read-aloud. speechStatus: "idle" | "loading" | "ready" | "error"
  const [voiceId, setVoiceId] = useState('Joanna')
  const [speechStatus, setSpeechStatus] = useState('idle')
  const [speechError, setSpeechError] = useState('')
  const [summary, setSummary] = useState('')
  // The MP3 and an object URL pointing at it (for the <audio> element).
  const [audio, setAudio] = useState({ blob: null, url: '' })

  // Load habits from Flask once when the page opens.
  useEffect(() => {
    loadHabits()
  }, [])

  async function loadHabits() {
    try {
      setHabits(await getHabits())
      setStatus('ready')
      setError('')
    } catch (e) {
      setStatus('error')
      setError(`Could not load habits: ${e.message}`)
    }
  }

  // Run an action against the API, then reload the list.
  async function run(action) {
    try {
      setError('')
      await action()
    } catch (e) {
      setError(e.message)
    }
    loadHabits()
  }

  function handleAdd(event) {
    event.preventDefault()
    run(async () => {
      await createHabit(newName)
      setNewName('')
    })
  }

  async function handleSpeak() {
    setSpeechStatus('loading')
    setSpeechError('')
    try {
      const { text, audioData } = await speakHabits(voiceId)
      const blob = base64ToMp3Blob(audioData)
      // Object URLs hold memory: release the previous clip's URL.
      if (audio.url) URL.revokeObjectURL(audio.url)
      setAudio({ blob, url: URL.createObjectURL(blob) })
      setSummary(text)
      setSpeechStatus('ready')
    } catch (e) {
      setSpeechStatus('error')
      setSpeechError(e.message)
    }
  }

  const doneCount = habits.filter((h) => h.done).length

  return (
    <main className="app">
      <header>
        <h1>Habit Tracker</h1>
        {status === 'ready' && habits.length > 0 && (
          <p className="muted">
            {doneCount} of {habits.length} done
          </p>
        )}
      </header>

      <section className="card">
        <form className="add-form" onSubmit={handleAdd}>
          <label htmlFor="new-habit" className="visually-hidden">
            New habit
          </label>
          <input
            id="new-habit"
            type="text"
            value={newName}
            maxLength={100}
            placeholder="New habit, e.g. Drink water"
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <button type="submit">Add</button>
        </form>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {status === 'loading' && <p className="muted">Loading habits…</p>}
        {status === 'ready' && habits.length === 0 && (
          <p className="muted">No habits yet. Add one above.</p>
        )}

        <ul className="habit-list">
          {habits.map((habit) => (
            <li key={habit.id} className={habit.done ? 'done' : ''}>
              <input
                type="checkbox"
                checked={habit.done}
                aria-label={`Mark ${habit.name} done`}
                onChange={(e) => run(() => setHabitDone(habit.id, e.target.checked))}
              />
              <span className="name">{habit.name}</span>
              <button
                type="button"
                className="secondary danger"
                onClick={() => run(() => deleteHabit(habit.id))}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Read my habits aloud</h2>
        <div className="row">
          <label htmlFor="voice">Voice</label>
          <select id="voice" value={voiceId} onChange={(e) => setVoiceId(e.target.value)}>
            {VOICES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <button type="button" onClick={handleSpeak} disabled={speechStatus === 'loading'}>
            {speechStatus === 'loading' ? 'Generating…' : 'Read aloud'}
          </button>
        </div>

        {speechStatus === 'error' && (
          <p className="error" role="alert">
            {speechError}
          </p>
        )}
        {speechStatus === 'ready' && (
          <>
            <p className="summary">“{summary}”</p>
            <AudioPlayer blob={audio.blob} url={audio.url} />
          </>
        )}
      </section>
    </main>
  )
}

export default App
