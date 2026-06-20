import { usePlayerStore } from '../store/auth';
import AudioPlayer from 'react-h5-audio-player';
import 'react-h5-audio-player/lib/styles.css';
import { formatDuration } from '../lib/utils';

export default function Player() {
  const {
    currentEpisode,
    currentShow,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    playRate,
    play,
    pause,
    togglePlay,
    seek,
    setVolume,
    toggleMute,
    setPlayRate,
    playNext
  } = usePlayerStore();

  if (!currentEpisode) {
    return (
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 py-3 px-4">
        <div className="max-w-7xl mx-auto text-center text-gray-500 text-sm">
          选择一个节目开始收听
        </div>
      </div>
    );
  }

  const audioUrl = currentEpisode.media?.cdnUrl ||
    (currentEpisode.media?.processedUrl
      ? `${process.env.NEXT_PUBLIC_MEDIA_URL}${currentEpisode.media.processedUrl}`
      : `${process.env.NEXT_PUBLIC_MEDIA_URL}/api/v1/media/stream/${currentEpisode.id}`);

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center px-4 py-2">
          <div className="flex items-center space-x-4 w-64 flex-shrink-0">
            <div className="w-12 h-12 bg-gray-200 rounded overflow-hidden flex-shrink-0">
              {currentEpisode.coverImageUrl || currentShow?.coverImageUrl ? (
                <img
                  src={currentEpisode.coverImageUrl || currentShow?.coverImageUrl}
                  alt={currentEpisode.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                  <span className="text-white text-lg">🎧</span>
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-medium text-gray-900 truncate">
                {currentEpisode.title}
              </h4>
              <p className="text-xs text-gray-500 truncate">{currentShow?.title}</p>
            </div>
          </div>

          <div className="flex-1 px-4">
            <AudioPlayer
              src={audioUrl}
              autoPlay={isPlaying}
              onPlay={() => usePlayerStore.getState().togglePlay()}
              onPause={() => usePlayerStore.getState().togglePlay()}
              onSeeked={(e) => seek(e.currentTarget.currentTime)}
              onEnded={playNext}
              volume={isMuted ? 0 : volume}
              showSkipControls
              showJumpControls={false}
              customAdditionalControls={[
                <div key="playback-rate" className="flex items-center space-x-2">
                  <select
                    value={playRate}
                    onChange={(e) => setPlayRate(parseFloat(e.target.value))}
                    className="text-xs bg-gray-100 border border-gray-200 rounded px-2 py-1 text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="0.5">0.5x</option>
                    <option value="0.75">0.75x</option>
                    <option value="1">1x</option>
                    <option value="1.25">1.25x</option>
                    <option value="1.5">1.5x</option>
                    <option value="2">2x</option>
                  </select>
                </div>
              ]}
            />
          </div>

          <div className="w-64 flex justify-end space-x-2 flex-shrink-0">
            <a
              href={`${process.env.NEXT_PUBLIC_MEDIA_URL}/api/v1/media/download/${currentEpisode.id}`}
              className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              下载
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
