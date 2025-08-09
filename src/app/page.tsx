import SpotifyAlarmClock from '@/components/spotify-alarm-clock';

export default function Home() {
  return (
    <main className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-background p-4">
      <div className="absolute top-10 left-10 text-5xl opacity-50 rotate-[-15deg]">🎀</div>
      <div className="absolute top-20 right-20 text-3xl opacity-60">✨</div>
      <div className="absolute bottom-10 right-10 text-5xl opacity-50 rotate-[15deg]">🌸</div>
      <div className="absolute bottom-20 left-20 text-3xl opacity-60">💖</div>
      <div className="absolute top-1/2 left-1/4 text-2xl opacity-40">✨</div>
      <div className="absolute top-1/3 right-1/4 text-4xl opacity-50 rotate-[-5deg]">💖</div>
      <div className="absolute bottom-1/4 left-1/3 text-2xl opacity-40 rotate-[10deg]">🌸</div>
      <div className="absolute bottom-1/3 right-1/3 text-5xl opacity-50">🎀</div>
      <SpotifyAlarmClock />
    </main>
  );
}
