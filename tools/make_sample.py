"""Writes the sample segments.json and reads it aloud into mp3/ with the macOS `say` command.

python3 tools/make_sample.py
"""
import json
import subprocess
import tempfile
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RATE = 22050
LESSONS = {
    "1강": [("ticket", "표"), ("queue", "줄, 대기열"), ("receipt", "영수증"), ("refund", "환불"), ("booth", "부스"),
           ("crowd", "인파"), ("cashier", "계산원"), ("entrance", "입구"), ("wristband", "손목띠"), ("souvenir", "기념품")],
    "2강": [("deploy", "배포하다"), ("rollback", "되돌리기"), ("coffee", "커피"), ("deadline", "마감"), ("bug", "벌레, 결함"),
           ("keyboard", "키보드"), ("weekend", "주말"), ("meeting", "회의"), ("lunch", "점심"), ("nap", "낮잠")],
}


def speak(text, voice):
    with tempfile.TemporaryDirectory() as tmp:
        out = f"{tmp}/a.wav"
        subprocess.run(["say", "-v", voice, "-o", out, f"--data-format=LEI16@{RATE}", text], check=True)
        with wave.open(out) as w:
            return w.readframes(w.getnframes())


def silence(seconds):
    return b"\0\0" * int(RATE * seconds)


(ROOT / "mp3").mkdir(exist_ok=True)
segments = []
for lesson, words in LESSONS.items():
    name = f"sample-{lesson[:-1]}.wav"
    audio = b""
    for word, meaning in words:
        start = len(audio) / 2 / RATE
        audio += speak(word, "Samantha")
        word_end = len(audio) / 2 / RATE
        audio += silence(0.4) + speak(meaning, "Yuna")
        end = len(audio) / 2 / RATE
        audio += silence(1)
        segments.append(dict(seq=len(segments) + 1, lesson=lesson, word=word, meaning=meaning, file=name,
                             start=round(start, 2), end=round(end, 2), wordEnd=round(word_end, 2)))
    with wave.open(str(ROOT / "mp3" / name), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(audio)
(ROOT / "segments.json").write_text(json.dumps(segments, ensure_ascii=False, indent=1) + "\n")
print(len(segments), "words")
