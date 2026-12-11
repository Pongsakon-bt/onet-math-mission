import { useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import video from "@/assets/intro-video.mp4.asset.json";
import poster from "@/assets/intro-poster.jpg.asset.json";

// Browsers only allow autoplay while muted, so it starts silent with an unmute button.
export function IntroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    v.muted = !muted;
    if (muted) void v.play();
    setMuted(!muted);
  };
  return (
    <div className="relative mt-6 aspect-video overflow-hidden rounded-2xl border-2 border-border bg-card shadow-paper">
      <video
        ref={ref}
        src={video.url}
        poster={poster.url}
        autoPlay
        muted
        loop
        playsInline
        controls
        preload="metadata"
        className="h-full w-full object-cover"
        aria-label="วิดีโอแนะนำการใช้งาน COOL QUIZ : O-NET"
      />
      <button
        type="button"
        onClick={toggle}
        className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-sm font-semibold text-white"
      >
        {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        {muted ? "เปิดเสียง" : "ปิดเสียง"}
      </button>
    </div>
  );
}
