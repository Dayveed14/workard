import { useParams } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { useApi } from '../hooks/useApi.js';
import './DemoWatch.css';

// The address of a video player for a YouTube / Vimeo link (or null for a plain video file)
function embedUrl(url) {
  const yt = /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(url);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0&modestbranding=1`;
  const vimeo = /vimeo\.com\/(?:video\/)?(\d+)/.exec(url);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

// /demo/watch/:token   the private demo video a super admin emailed (no login; 14 days)
export default function DemoWatch() {
  const { token } = useParams();
  const { data, error, loading } = useApi(`/api/public/demo-video/${token}`);
  const player = data && embedUrl(data.url);

  return (
    <div className="demo-watch">
      <header className="demo-watch__top"><Logo variant="light" /></header>
      <main className="demo-watch__main">
        {loading && <div className="page-loader"><span className="page-loader__spinner" /></div>}
        {error && (
          <div className="demo-watch__gone">
            <h1>This link isn’t available</h1>
            <p>{error}</p>
          </div>
        )}
        {data && (
          <>
            <h1>Hi {data.name}, here’s {data.title}</h1>
            <div className="demo-watch__video">
              {player ? (
                <iframe src={player} title={data.title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
              ) : (
                <video src={data.url} controls playsInline preload="metadata" />
              )}
            </div>
            <p className="demo-watch__next">Questions, or ready to get started? Just reply to the email this link came in.</p>
          </>
        )}
      </main>
    </div>
  );
}
