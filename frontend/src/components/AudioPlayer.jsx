import { downloadAudio } from '../utils/audioUtils'

// Plays an MP3 and offers a download button.
// `url` is an object URL for `blob`, created and cleaned up by the parent.
export default function AudioPlayer({ blob, url }) {
  if (!blob || !url) return null

  return (
    <div className="player">
      <audio controls autoPlay src={url} />
      <button type="button" className="secondary" onClick={() => downloadAudio(blob)}>
        Download MP3
      </button>
    </div>
  )
}
