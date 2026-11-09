import { useEffect, useRef, useState } from "react";
import { Volume2, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { englishSpeechParts, selectEnglishVoice } from "@/lib/english-speech";

/** Speaker button that reads English text aloud with the device's own voice (free, offline-capable). */
export function Speak({ text }: { text: string }) {
  const [on, setOn] = useState(false);
  const [slow, setSlow] = useState(false);
  const [ok, setOk] = useState(false);
  const run = useRef(0);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(() => {
    setOk("speechSynthesis" in window);
    const stop = () => { run.current++; utterance.current = null; setOn(false); };
    window.addEventListener("english-reading-start", stop);
    return () => {
      window.removeEventListener("english-reading-start", stop);
      if (utterance.current && "speechSynthesis" in window) window.speechSynthesis.cancel();
      run.current++;
    };
  }, []);
  useEffect(() => {
    run.current++;
    if (utterance.current) window.speechSynthesis.cancel();
    utterance.current = null;
    setOn(false);
  }, [text]);
  if (!ok) return null;
  const stop = () => {
    run.current++;
    utterance.current = null;
    window.speechSynthesis.cancel();
    setOn(false);
  };
  const play = async (rate: number) => {
    const s = window.speechSynthesis;
    window.dispatchEvent(new Event("english-reading-start"));
    s.cancel();
    const token = ++run.current;
    setOn(true);
    // Browsers commonly return no voices until voiceschanged fires.
    if (!s.getVoices().length) await new Promise<void>((resolve) => {
      const done = () => { clearTimeout(timer); s.removeEventListener("voiceschanged", done); resolve(); };
      const timer = setTimeout(done, 1200);
      s.addEventListener("voiceschanged", done);
    });
    if (token !== run.current) return;
    const voice = selectEnglishVoice(s.getVoices());
    if (!voice) { setOn(false); toast.error("อุปกรณ์นี้ยังไม่มีเสียงภาษาอังกฤษ กรุณาเปิดใช้เสียงภาษาอังกฤษในอุปกรณ์"); return; }
    const parts = englishSpeechParts(text);
    const read = (index: number) => {
      if (token !== run.current) return;
      const part = parts[index];
      if (!part) { utterance.current = null; setOn(false); return; }
      const u = new SpeechSynthesisUtterance(part);
      utterance.current = u;
      u.voice = voice; u.lang = voice.lang; u.rate = rate; u.pitch = 1;
      u.onend = () => { setTimeout(() => read(index + 1), 180); };
      u.onerror = (event) => {
        if (token !== run.current) return;
        utterance.current = null; setOn(false);
        if (event.error !== "canceled" && event.error !== "interrupted") toast.error("อ่านเสียงไม่ได้ กรุณาลองอีกครั้ง");
      };
      s.speak(u);
    };
    read(0);
  };
  return (
    <span className="float-right ml-2 inline-flex items-center gap-1">
      <Button type="button" size="icon" variant="outline" title={on ? "หยุดเสียงอ่าน" : "ฟังเสียงอ่าน"} aria-label={on ? "หยุดเสียงอ่าน" : "ฟังเสียงอ่าน"} onClick={() => on ? stop() : void play(slow ? 0.8 : 0.95)}
        className={cn("h-8 w-8 rounded-full text-primary", on && "bg-primary text-primary-foreground")}>
        {on ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-4 w-4" />}
      </Button>
      <Button type="button" variant="outline" size="sm" aria-label="อ่านช้าลง" aria-pressed={slow} onClick={() => { if (on) stop(); setSlow(!slow); }} className={cn("h-6 rounded-full px-2 text-[11px]", slow ? "bg-secondary font-semibold" : "bg-card text-muted-foreground")}>
        {slow ? "ช้า" : "ปกติ"}
      </Button>
    </span>
  );
}
